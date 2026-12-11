// Badges: small, collectable rewards for effort and progress. Each one is a
// rule over the profile, so they can be re-checked at any time; once earned,
// the date is kept even if the condition later stops being true (a broken streak).
import { ITEMS, LANDMARKS, itemId } from '../music/items';
import { type Profile, localDateKey } from '../storage/profiles';
import { tierOf } from './progress';
import { RANKS, overallScore, proficiency, rankFor } from './proficiency';

export interface Badge {
  id: string;
  icon: string;
  name: string;
  how: string;
  earned: (p: Profile) => boolean;
}

const sessions = (p: Profile) => p.history.filter((h) => h.kind === 'session');
const answers = (p: Profile) => Object.values(p.items).reduce((n, s) => n + s.attempts, 0);
const automatic = (p: Profile) => ITEMS.filter((i) => tierOf(p.items[i.id]) === 'automatic').length;
const metAll = (p: Profile, ids: string[]) => ids.every((id) => p.items[id]);
const clefIds = (clef: string) => ITEMS.filter((i) => i.clef === clef).map((i) => i.id);
const allAtLeast = (p: Profile, ids: string[], score: number) => ids.every((id) => (proficiency(p.items[id]) ?? 0) >= score);
const practisedAt = (p: Profile, test: (hour: number) => boolean) => p.history.some((h) => h.at && test(new Date(h.at).getHours()));

export function longestStreak(p: Profile): number {
  const days = [...new Set(p.practiceDays)].sort();
  let best = 0;
  let run = 0;
  let prev: Date | undefined;
  for (const key of days) {
    const [y, m, d] = key.split('-').map(Number);
    const day = new Date(y, m - 1, d);
    run = prev && localDateKey(new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1)) === key ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/** Came back after at least three days away. */
function cameBack(p: Profile): boolean {
  const days = [...new Set(p.practiceDays)].sort().map((k) => {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
  });
  return days.some((t, i) => i > 0 && (t - days[i - 1]) / 86_400_000 >= 4);
}

export const BADGES: Badge[] = [
  { id: 'first-session', icon: '🎵', name: 'First Notes', how: 'Finish your first session.', earned: (p) => sessions(p).length >= 1 },
  {
    id: 'landmarks',
    icon: '🧭',
    name: 'Landmark Explorer',
    how: 'Meet all six landmark notes.',
    earned: (p) => metAll(p, LANDMARKS.map((l) => itemId(l.clef, l.pitch))),
  },
  { id: 'treble-all', icon: '🎼', name: 'Treble Explorer', how: 'Meet every treble clef note.', earned: (p) => metAll(p, clefIds('treble')) },
  { id: 'bass-all', icon: '🎸', name: 'Bass Explorer', how: 'Meet every bass clef note.', earned: (p) => metAll(p, clefIds('bass')) },
  { id: 'streak-3', icon: '🔥', name: 'On a Roll', how: 'Practise 3 days in a row.', earned: (p) => longestStreak(p) >= 3 },
  { id: 'streak-7', icon: '🌟', name: 'Week of Wonders', how: 'Practise 7 days in a row.', earned: (p) => longestStreak(p) >= 7 },
  { id: 'streak-30', icon: '🏆', name: 'Unstoppable', how: 'Practise 30 days in a row.', earned: (p) => longestStreak(p) >= 30 },
  {
    id: 'flawless',
    icon: '💯',
    name: 'Flawless',
    how: 'Finish a session of 10+ answers with no slips.',
    earned: (p) => sessions(p).some((h) => h.trials >= 10 && h.correct === h.trials),
  },
  { id: 'first-auto', icon: '⚡', name: 'Lightning Fingers', how: 'Get a note to Automatic.', earned: (p) => automatic(p) >= 1 },
  { id: 'auto-10', icon: '🌩️', name: 'Thunderstorm', how: 'Get 10 notes to Automatic.', earned: (p) => automatic(p) >= 10 },
  {
    id: 'middle-c',
    icon: '🎯',
    name: 'Middle C Master',
    how: 'Get middle C to Automatic in both clefs.',
    earned: (p) => tierOf(p.items['treble:C4']) === 'automatic' && tierOf(p.items['bass:C4']) === 'automatic',
  },
  { id: 'treble-green', icon: '💚', name: 'Treble Green', how: 'Turn every treble note green (80+).', earned: (p) => allAtLeast(p, clefIds('treble'), 80) },
  { id: 'bass-green', icon: '🟩', name: 'Bass Green', how: 'Turn every bass note green (80+).', earned: (p) => allAtLeast(p, clefIds('bass'), 80) },
  { id: 'sprint-20', icon: '🏃', name: 'Quick Starter', how: 'Score 20 in a sprint.', earned: (p) => p.sprintBest >= 20 },
  { id: 'sprint-40', icon: '🚀', name: 'Rocket Reader', how: 'Score 40 in a sprint.', earned: (p) => p.sprintBest >= 40 },
  { id: 'sprint-60', icon: '🌠', name: 'Shooting Star', how: 'Score 60 in a sprint.', earned: (p) => p.sprintBest >= 60 },
  { id: 'answers-100', icon: '📖', name: 'Century', how: 'Read 100 notes.', earned: (p) => answers(p) >= 100 },
  { id: 'answers-1000', icon: '📚', name: 'Thousand Notes', how: 'Read 1,000 notes.', earned: (p) => answers(p) >= 1000 },
  { id: 'comeback', icon: '💪', name: 'Welcome Back', how: 'Come back after a few days away.', earned: cameBack },
  { id: 'early-bird', icon: '🐦', name: 'Early Bird', how: 'Practise before 8am.', earned: (p) => practisedAt(p, (h) => h < 8) },
  { id: 'night-owl', icon: '🦉', name: 'Night Owl', how: 'Practise after 8pm.', earned: (p) => practisedAt(p, (h) => h >= 20) },
  {
    id: 'maestro',
    icon: '👑',
    name: 'Top of the Bill',
    how: `Reach the top rank, ${RANKS[RANKS.length - 1].name}.`,
    earned: (p) => rankFor(overallScore(p)).rank.level === RANKS.length,
  },
];

/** Record any badges newly earned; returns the updated profile and the new badge ids. */
export function awardBadges(profile: Profile, now: Date): { profile: Profile; newBadges: string[] } {
  const have = profile.badges ?? {};
  const newBadges = BADGES.filter((b) => !have[b.id] && b.earned(profile)).map((b) => b.id);
  if (!newBadges.length) return { profile, newBadges };
  const badges = { ...have };
  for (const id of newBadges) badges[id] = now.toISOString();
  return { profile: { ...profile, badges }, newBadges };
}

export const BADGES_BY_ID: Record<string, Badge> = Object.fromEntries(BADGES.map((b) => [b.id, b]));
