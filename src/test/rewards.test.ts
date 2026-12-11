import { describe, expect, it } from 'vitest';
import { BADGES, awardBadges, longestStreak } from '../learning/badges';
import { RANKS, heatHue, overallScore, proficiency, rankFor } from '../learning/proficiency';
import { newItemState, recordAttempt, type ItemState } from '../learning/progress';
import { ITEMS, LANDMARKS, itemId } from '../music/items';
import { addHistory, createProfile, type Profile } from '../storage/profiles';

const NOW = new Date(2026, 11, 11, 18, 0, 0);

function practised(times: number, rt: number, correct = true, reps = 3): ItemState {
  let s: ItemState = { ...newItemState(NOW), card: { ...newItemState(NOW).card, reps } };
  for (let i = 0; i < times; i++) s = recordAttempt(s, correct, rt);
  return s;
}

describe('proficiency', () => {
  it('is undefined until a note has been tried', () => {
    expect(proficiency(undefined)).toBeUndefined();
    expect(proficiency(newItemState(NOW))).toBeUndefined();
  });

  it('rewards accuracy and speed together', () => {
    expect(proficiency(practised(5, 700))).toBe(100);
    expect(proficiency(practised(5, 5000))).toBe(30);
    const mid = proficiency(practised(5, 2400))!;
    expect(mid).toBeGreaterThan(30);
    expect(mid).toBeLessThan(100);
    // Fast but half wrong scores no better than half marks.
    let shaky = practised(5, 700);
    for (let i = 0; i < 5; i++) shaky = recordAttempt(shaky, false, 700);
    expect(proficiency(shaky)).toBe(50);
  });

  it('maps scores from red to green', () => {
    expect(heatHue(0)).toBe(0);
    expect(heatHue(100)).toBe(125);
    expect(heatHue(150)).toBe(125);
  });
});

describe('ranks', () => {
  it('starts at the bottom and tops out at Maestro', () => {
    expect(rankFor(0).rank.level).toBe(1);
    expect(rankFor(0).next?.level).toBe(2);
    expect(rankFor(100).rank.name).toBe(RANKS[RANKS.length - 1].name);
    expect(rankFor(100).next).toBeUndefined();
  });

  it('averages over every note, so unstarted notes hold the rank down', () => {
    const p = createProfile('A', '#000');
    p.items[ITEMS[0].id] = practised(5, 700);
    expect(overallScore(p)).toBeCloseTo(100 / ITEMS.length);
    for (const i of ITEMS) p.items[i.id] = practised(5, 700);
    expect(overallScore(p)).toBe(100);
    expect(rankFor(overallScore(p)).rank.level).toBe(RANKS.length);
  });
});

describe('badges', () => {
  it('have unique ids', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });

  it('awards first-session and landmark badges once, with a date', () => {
    let p: Profile = createProfile('A', '#000');
    for (const l of LANDMARKS) p.items[itemId(l.clef, l.pitch)] = practised(3, 1500, true, 1);
    p = addHistory(p, { at: NOW.toISOString(), kind: 'session', trials: 12, correct: 12 }, NOW);
    const first = awardBadges(p, NOW);
    expect(first.newBadges).toEqual(expect.arrayContaining(['first-session', 'landmarks', 'flawless']));
    expect(first.newBadges).not.toContain('streak-3');
    expect(first.profile.badges?.['first-session']).toBe(NOW.toISOString());
    // Nothing new the second time round.
    expect(awardBadges(first.profile, NOW).newBadges).toEqual([]);
  });

  it('keeps streak badges after the streak breaks', () => {
    let p: Profile = createProfile('A', '#000');
    for (const d of [1, 2, 3]) p = addHistory(p, { at: '', kind: 'session', trials: 1, correct: 0 }, new Date(2026, 11, d, 12));
    expect(longestStreak(p)).toBe(3);
    p = awardBadges(p, NOW).profile;
    expect(p.badges?.['streak-3']).toBeDefined();
    p = addHistory(p, { at: '', kind: 'session', trials: 1, correct: 0 }, new Date(2026, 11, 9, 12));
    expect(longestStreak(p)).toBe(3);
    expect(awardBadges(p, NOW).profile.badges?.['streak-3']).toBeDefined();
    // ...and that return after five days away earns Welcome Back.
    expect(awardBadges(p, NOW).newBadges).toContain('comeback');
  });

  it('awards early bird and night owl from session times', () => {
    let p: Profile = createProfile('A', '#000');
    p = addHistory(p, { at: new Date(2026, 11, 11, 7, 30).toISOString(), kind: 'sprint', trials: 5, correct: 5 }, NOW);
    p = addHistory(p, { at: new Date(2026, 11, 11, 21, 0).toISOString(), kind: 'sprint', trials: 5, correct: 5 }, NOW);
    expect(awardBadges(p, NOW).newBadges).toEqual(expect.arrayContaining(['early-bird', 'night-owl']));
  });
});
