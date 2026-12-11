// One proficiency score per note (0–100) that blends accuracy and speed, an
// overall score across every note, and the rank titles it unlocks.
import { ITEMS } from '../music/items';
import type { Profile } from '../storage/profiles';
import { type ItemState, SLOW_MS, accuracy, typicalRt } from './progress';

/** At or under this typical response time a note gets full marks for speed. */
export const TOP_SPEED_MS = 800;

/**
 * 100 = always right and typically under 0.8s. Accuracy multiplies everything:
 * a fast guess that's often wrong scores low. Speed counts for 70% of the rest,
 * so an accurate but slow note (4s or more) sits at 30.
 */
export function proficiency(state: ItemState | undefined): number | undefined {
  if (!state || state.attempts === 0) return undefined;
  const rt = typicalRt(state);
  const speed = rt === undefined ? 0 : Math.min(1, Math.max(0, (SLOW_MS - rt) / (SLOW_MS - TOP_SPEED_MS)));
  return Math.round(100 * accuracy(state) * (0.3 + 0.7 * speed));
}

/** Heat colour: red (shaky or slow) → amber → green (fast and accurate). */
export function heatHue(score: number): number {
  return Math.round(Math.min(100, Math.max(0, score)) * 1.25);
}

/** Average over every note in the course; notes not started count as 0. */
export function overallScore(profile: Profile): number {
  const total = ITEMS.reduce((sum, i) => sum + (proficiency(profile.items[i.id]) ?? 0), 0);
  return total / ITEMS.length;
}

export interface Rank {
  level: number;
  name: string;
  icon: string;
  min: number;
}

export const RANKS: Rank[] = [
  { level: 1, name: 'Tuning Up', icon: '🎚️', min: 0 },
  { level: 2, name: 'Open Mic', icon: '🎤', min: 6 },
  { level: 3, name: 'Rehearsal Room', icon: '🥁', min: 14 },
  { level: 4, name: 'Pit Band', icon: '🎺', min: 24 },
  { level: 5, name: 'Session Player', icon: '🎸', min: 35 },
  { level: 6, name: 'Section Leader', icon: '🎻', min: 47 },
  { level: 7, name: 'Soloist', icon: '🎹', min: 59 },
  { level: 8, name: 'Concert Star', icon: '🌟', min: 70 },
  { level: 9, name: 'Virtuoso', icon: '🔥', min: 81 },
  { level: 10, name: 'Maestro', icon: '👑', min: 91 },
];

export function rankFor(score: number): { rank: Rank; next?: Rank; progress: number } {
  let i = 0;
  while (i + 1 < RANKS.length && score >= RANKS[i + 1].min) i++;
  const rank = RANKS[i];
  const next = RANKS[i + 1];
  const progress = next ? (score - rank.min) / (next.min - rank.min) : 1;
  return { rank, next, progress };
}
