// Per-item memory (FSRS) and fluency (speed) tracking.
//
// Two separate questions are tracked for every note:
//  - Memory: will you still recall it in N days? -> FSRS schedules the next review.
//  - Fluency: how fast is the recall? -> response times decide the mastery tier.
import { type Card, type Grade, Rating, createEmptyCard, fsrs, generatorParameters } from 'ts-fsrs';

export const FLUENT_MS = 1600;
export const AUTOMATIC_MS = 900;
export const SLOW_MS = 4000;
const KEEP = 10;

export type Tier = 'new' | 'learning' | 'learned' | 'fluent' | 'automatic';
export const TIERS: Tier[] = ['new', 'learning', 'learned', 'fluent', 'automatic'];

export const TIER_LABEL: Record<Tier, string> = {
  new: 'Not started',
  learning: 'Learning',
  learned: 'Learned',
  fluent: 'Fluent',
  automatic: 'Automatic',
};

export interface ItemState {
  introducedAt: string;
  card: Card;
  /** Response times (ms) of the most recent correct answers. */
  rts: number[];
  /** Outcomes of the most recent attempts (true = correct). */
  recent: boolean[];
  attempts: number;
  correct: number;
}

export const scheduler = fsrs(
  generatorParameters({ request_retention: 0.9, maximum_interval: 365, enable_fuzz: true, enable_short_term: false }),
);

export function newItemState(now: Date): ItemState {
  return { introducedAt: now.toISOString(), card: createEmptyCard(now), rts: [], recent: [], attempts: 0, correct: 0 };
}

/** Cards stored as JSON hold dates as strings; turn them back into Dates. */
export function reviveCard(card: Card): Card {
  return {
    ...card,
    due: new Date(card.due),
    last_review: card.last_review ? new Date(card.last_review) : undefined,
  };
}

export function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Typical recent response time: median of the last five correct answers. */
export function typicalRt(state: ItemState): number | undefined {
  return median(state.rts.slice(-5));
}

export function accuracy(state: ItemState): number {
  return state.recent.length ? state.recent.filter(Boolean).length / state.recent.length : 0;
}

export function tierOf(state: ItemState | undefined): Tier {
  if (!state) return 'new';
  if (state.card.reps < 2 || state.recent.slice(-3).includes(false)) return 'learning';
  const rt = typicalRt(state);
  if (rt !== undefined && state.rts.length >= 5 && rt < AUTOMATIC_MS && accuracy(state) >= 0.9) return 'automatic';
  if (rt !== undefined && state.rts.length >= 3 && rt < FLUENT_MS) return 'fluent';
  return 'learned';
}

export function recordAttempt(state: ItemState, correct: boolean, rtMs: number): ItemState {
  return {
    ...state,
    attempts: state.attempts + 1,
    correct: state.correct + (correct ? 1 : 0),
    recent: [...state.recent, correct].slice(-KEEP),
    rts: correct ? [...state.rts, Math.round(rtMs)].slice(-KEEP) : state.rts,
  };
}

/** Turn a review answer into an FSRS grade: speed counts as well as correctness. */
export function gradeFor(correct: boolean, rtMs: number, state: ItemState): Grade {
  if (!correct) return Rating.Again;
  if (rtMs > SLOW_MS) return Rating.Hard;
  if (rtMs < AUTOMATIC_MS && state.card.reps >= 2) return Rating.Easy;
  return Rating.Good;
}

/** Grade for a note met for the first time this session, from all of today's attempts at it. */
export function introGrade(outcomes: boolean[]): Grade {
  if (outcomes.length && outcomes.every(Boolean)) return Rating.Good;
  if (outcomes[outcomes.length - 1]) return Rating.Hard;
  return Rating.Again;
}

export function startOfDay(d: Date, addDays = 0): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + addDays);
}

export function review(state: ItemState, grade: Grade, now: Date, isIntro = false): ItemState {
  let { card } = scheduler.next(state.card, now, grade);
  // A brand-new note always comes back tomorrow: the first night's sleep is when it consolidates.
  if (isIntro) {
    const tomorrow = startOfDay(now, 1);
    if (card.due > tomorrow) card = { ...card, due: tomorrow };
  }
  return { ...state, card };
}

/** Due if scheduled for any time up to the end of today (local time). */
export function isDue(state: ItemState, now: Date): boolean {
  return new Date(state.card.due) < startOfDay(now, 1);
}
