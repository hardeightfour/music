// Builds and runs a daily session:
//   1. warm-up: about half of today's due reviews
//   2. new notes: each introduced, recalled straight away, then revisited a few
//      trials later (expanding retrieval)
//   3. mixed practice: the rest of the reviews plus weak notes, interleaved
// Wrong answers come back a few trials later. Only the first attempt at a due
// note updates its long-term schedule; repeats within a session build speed and
// confidence but don't count as spaced reviews.
import { ITEMS_BY_ID, INTRO_ORDER } from '../music/items';
import { type Profile, type SessionRecord, localDateKey } from '../storage/profiles';
import {
  type ItemState,
  accuracy,
  gradeFor,
  introGrade,
  isDue,
  median,
  newItemState,
  recordAttempt,
  review,
  tierOf,
  typicalRt,
} from './progress';
import type { Grade } from 'ts-fsrs';

export type Rng = () => number;

export type Step =
  | { kind: 'intro'; itemId: string }
  | { kind: 'trial'; itemId: string; graded: boolean; isNew?: boolean };

export interface SessionPlan {
  steps: Step[];
  dueItems: string[];
  newItems: string[];
}

export const MAX_REVIEWS = 24;
export const BASE_TRIALS = 14;
const MAX_REPEATS_PER_ITEM = 3;

export function shuffle<T>(xs: T[], rng: Rng): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Weighted sampling without replacement. */
function weightedSample<T>(xs: T[], weight: (x: T) => number, n: number, rng: Rng): T[] {
  const pool = xs.map((x) => ({ x, w: Math.max(weight(x), 0.01) }));
  const out: T[] = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, p) => s + p.w, 0);
    let r = rng() * total;
    let i = 0;
    while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++;
    out.push(pool.splice(i, 1)[0].x);
  }
  return out;
}

/** How much a note needs practice: slow, inaccurate and still-learning notes weigh more. */
export function weakness(state: ItemState): number {
  const rt = typicalRt(state) ?? 2500;
  const tier = tierOf(state);
  return 1 + rt / 1000 + (1 - accuracy(state)) * 4 + (tier === 'learning' ? 3 : 0) - (tier === 'automatic' ? 1.5 : 0);
}

export function introducedIds(profile: Profile): string[] {
  return INTRO_ORDER.filter((id) => profile.items[id]);
}

export function dueIds(profile: Profile, now: Date): string[] {
  return introducedIds(profile)
    .filter((id) => isDue(profile.items[id], now))
    .sort((a, b) => +new Date(profile.items[a].card.due) - +new Date(profile.items[b].card.due));
}

/**
 * How many new notes to introduce today: gated by how much is still shaky, and
 * only in the first session of the day. Extra sessions consolidate; new notes
 * wait until after a night's sleep.
 */
export function newItemCount(profile: Profile, dueCount: number, now: Date): number {
  const introduced = introducedIds(profile);
  if (introduced.length === 0) return 4;
  const today = localDateKey(now);
  if (introduced.some((id) => localDateKey(new Date(profile.items[id].introducedAt)) === today)) return 0;
  const learning = introduced.filter((id) => tierOf(profile.items[id]) === 'learning').length;
  if (dueCount > 15) return 0;
  return Math.max(0, Math.min(3, 6 - learning));
}

export function planSession(profile: Profile, now: Date, rng: Rng = Math.random): SessionPlan {
  const due = dueIds(profile, now).slice(0, MAX_REVIEWS);
  const newItems = INTRO_ORDER.filter((id) => !profile.items[id]).slice(0, newItemCount(profile, due.length, now));

  const shuffledDue = shuffle(due, rng);
  const warmCount = Math.ceil(shuffledDue.length / 2);
  const warm: Step[] = shuffledDue.slice(0, warmCount).map((itemId) => ({ kind: 'trial', itemId, graded: true }));
  const pool: Step[] = shuffledDue.slice(warmCount).map((itemId) => ({ kind: 'trial', itemId, graded: true }));

  // Pad with extra practice on the weakest notes that aren't due.
  const fillCount = Math.max(0, BASE_TRIALS - due.length - newItems.length);
  const notDue = introducedIds(profile).filter((id) => !due.includes(id));
  for (const itemId of weightedSample(notDue, (id) => weakness(profile.items[id]), fillCount, rng)) {
    pool.push({ kind: 'trial', itemId, graded: false });
  }
  const mixed = shuffle(pool, rng);

  const steps: Step[] = [...warm];
  for (const itemId of newItems) {
    steps.push({ kind: 'intro', itemId }, { kind: 'trial', itemId, graded: true, isNew: true });
    steps.push(...mixed.splice(0, 2));
  }
  steps.push(...mixed);
  return { steps: separateRepeats(steps), dueItems: due, newItems };
}

/** Nudge the order so the same note never comes up twice in a row. */
function separateRepeats(steps: Step[]): Step[] {
  const out = [...steps];
  for (let i = 1; i < out.length; i++) {
    if (out[i].itemId === out[i - 1].itemId && out[i].kind === 'trial' && out[i - 1].kind === 'trial') {
      const j = out.findIndex((s, k) => k > i && s.itemId !== out[i].itemId && s.kind === 'trial');
      if (j > 0) [out[i], out[j]] = [out[j], out[i]];
    }
  }
  return out;
}

export interface AnswerResult {
  correct: boolean;
}

/** Runs a planned session one step at a time. */
export class SessionRunner {
  readonly steps: Step[];
  index = 0;
  private repeats = new Map<string, number>();
  /** Every in-session outcome per note, in order. */
  readonly outcomes = new Map<string, boolean[]>();
  /** First-attempt grades for due reviews. */
  readonly grades = new Map<string, Grade>();
  readonly rts: number[] = [];
  trials = 0;
  correctCount = 0;

  constructor(
    public profile: Profile,
    public readonly plan: SessionPlan,
    startedAt: Date,
  ) {
    this.steps = [...plan.steps];
    // Introduced notes get a fresh state now so they show up in tiers and stats.
    const items = { ...profile.items };
    for (const id of plan.newItems) items[id] = items[id] ?? newItemState(startedAt);
    this.profile = { ...profile, items };
  }

  get current(): Step | undefined {
    return this.steps[this.index];
  }

  get done(): boolean {
    return this.index >= this.steps.length;
  }

  get progress(): number {
    return this.steps.length ? this.index / this.steps.length : 1;
  }

  next(): void {
    this.index++;
  }

  answer(correct: boolean, rtMs: number): AnswerResult {
    const step = this.current;
    if (!step || step.kind !== 'trial') throw new Error('Not on a trial');
    const id = step.itemId;
    const state = this.profile.items[id];

    this.trials++;
    if (correct) {
      this.correctCount++;
      this.rts.push(rtMs);
    }
    this.outcomes.set(id, [...(this.outcomes.get(id) ?? []), correct]);
    if (step.graded && !step.isNew && !this.grades.has(id)) this.grades.set(id, gradeFor(correct, rtMs, state));
    this.profile = { ...this.profile, items: { ...this.profile.items, [id]: recordAttempt(state, correct, rtMs) } };

    if (step.isNew) {
      this.insertRepeat(id, 3);
      this.insertRepeat(id, 8);
    } else if (!correct) {
      this.insertRepeat(id, 3);
    }
    return { correct };
  }

  private insertRepeat(itemId: string, gap: number): void {
    const n = this.repeats.get(itemId) ?? 0;
    if (n >= MAX_REPEATS_PER_ITEM) return;
    this.repeats.set(itemId, n + 1);
    let at = Math.min(this.index + gap, this.steps.length);
    // Don't land next to another appearance of the same note.
    while (at < this.steps.length && (this.steps[at]?.itemId === itemId || this.steps[at - 1]?.itemId === itemId)) at++;
    this.steps.splice(at, 0, { kind: 'trial', itemId, graded: false });
  }

  /** Apply long-term scheduling and return the updated profile plus a history record. */
  finish(now: Date): { profile: Profile; record: SessionRecord } {
    const items = { ...this.profile.items };
    for (const [id, grade] of this.grades) items[id] = review(items[id], grade, now);
    for (const id of this.plan.newItems) {
      const outcomes = this.outcomes.get(id);
      if (outcomes?.length) items[id] = review(items[id], introGrade(outcomes), now, true);
      else delete items[id]; // Introduced but never practised (session abandoned): try again next time.
    }
    const record: SessionRecord = {
      at: now.toISOString(),
      kind: 'session',
      trials: this.trials,
      correct: this.correctCount,
      medianRt: median(this.rts),
      newItems: this.plan.newItems.filter((id) => items[id]),
    };
    return { profile: { ...this.profile, items }, record };
  }
}

/** Sprint: pick the next note, favouring slow and shaky ones, never repeating the last. */
export function pickSprintItem(profile: Profile, lastId: string | undefined, rng: Rng = Math.random): string {
  const ids = introducedIds(profile).filter((id) => id !== lastId);
  return weightedSample(ids, (id) => weakness(profile.items[id]), 1, rng)[0] ?? lastId!;
}

export const SPRINT_SECONDS = 60;
export const SPRINT_MIN_ITEMS = 3;

export function itemLabel(itemId: string): string {
  const item = ITEMS_BY_ID[itemId];
  return `${item.pitch.letter} (${item.clef})`;
}
