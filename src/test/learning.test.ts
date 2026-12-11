import { describe, expect, it } from 'vitest';
import { Rating } from 'ts-fsrs';
import { INTRO_ORDER, ITEMS, ITEMS_BY_ID, LANDMARKS, hintFor, itemId, keyboardOctaves, keyboardWindow } from '../music/items';
import { expectedAnswer } from '../components/AnswerPad';
import { describePosition, diatonicIndex, fromDiatonic, frequency, ledgerLines, middleCRelation, parsePitch, pitchName, staffPosition } from '../music/notes';
import { gradeFor, introGrade, isDue, newItemState, recordAttempt, review, startOfDay, tierOf } from '../learning/progress';
import { SessionRunner, planSession } from '../learning/session';
import { createProfile, streak, addHistory, exportProfile, parseImportedProfile, type Profile } from '../storage/profiles';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const NOW = new Date(2026, 11, 11, 18, 0, 0);

describe('staff geometry', () => {
  it('places notes on the right lines and spaces', () => {
    expect(staffPosition(parsePitch('E4'), 'treble')).toBe(0);
    expect(staffPosition(parsePitch('F5'), 'treble')).toBe(8);
    expect(staffPosition(parsePitch('C4'), 'treble')).toBe(-2);
    expect(staffPosition(parsePitch('G2'), 'bass')).toBe(0);
    expect(staffPosition(parsePitch('A3'), 'bass')).toBe(8);
    expect(staffPosition(parsePitch('C4'), 'bass')).toBe(10);
    expect(staffPosition(parsePitch('F3'), 'bass')).toBe(6);
  });

  it('draws ledger lines only outside the staff', () => {
    expect(ledgerLines(-2)).toEqual([-2]);
    expect(ledgerLines(-3)).toEqual([-2]);
    expect(ledgerLines(-4)).toEqual([-2, -4]);
    expect(ledgerLines(10)).toEqual([10]);
    expect(ledgerLines(-1)).toEqual([]);
    expect(ledgerLines(9)).toEqual([]);
    expect(ledgerLines(4)).toEqual([]);
  });

  it('describes positions in plain English', () => {
    expect(describePosition(2)).toBe('2nd line');
    expect(describePosition(5)).toBe('3rd space');
    expect(describePosition(-1)).toBe('space just below the staff');
    expect(describePosition(-2)).toBe('on a ledger line below');
    expect(describePosition(11)).toBe('above 1 ledger line');
  });

  it('tunes A4 to 440Hz and middle C correctly', () => {
    expect(frequency(parsePitch('A4'))).toBeCloseTo(440);
    expect(frequency(parsePitch('C4'))).toBeCloseTo(261.63, 1);
  });
});

describe('piano mode', () => {
  it('meets at middle C: treble window starts there, bass window ends there', () => {
    const names = ([lo, hi]: [number, number]) => [lo, hi].map((d) => pitchName(fromDiatonic(d)));
    expect(names(keyboardWindow('treble', 1))).toEqual(['C4', 'C5']);
    expect(names(keyboardWindow('bass', 1))).toEqual(['C3', 'C4']);
    expect(names(keyboardWindow('treble', 2))).toEqual(['C4', 'C6']);
    expect(names(keyboardWindow('bass', 2))).toEqual(['C2', 'C4']);
  });

  it('uses one octave while every note fits, two once one does not', () => {
    expect(keyboardOctaves(['G4', 'C5', 'F3', 'C3', 'C4'].map(parsePitch))).toBe(1);
    expect(keyboardOctaves(['G4', 'D5'].map(parsePitch))).toBe(2);
    expect(keyboardOctaves(['B2'].map(parsePitch))).toBe(2);
    // Every note in the stage fits its clef's window at two octaves.
    for (const item of ITEMS) {
      const [lo, hi] = keyboardWindow(item.clef, 2);
      expect(diatonicIndex(item.pitch)).toBeGreaterThanOrEqual(lo);
      expect(diatonicIndex(item.pitch)).toBeLessThanOrEqual(hi);
      const [lo1, hi1] = keyboardWindow(item.clef, keyboardOctaves([item.pitch]));
      expect(diatonicIndex(item.pitch)).toBeGreaterThanOrEqual(lo1);
      expect(diatonicIndex(item.pitch)).toBeLessThanOrEqual(hi1);
    }
  });

  it('needs the octave on the piano but only the letter on the buttons', () => {
    const f3 = parsePitch('F3');
    expect(expectedAnswer('piano', f3)).toBe('F3');
    expect(expectedAnswer('letters', f3)).toBe('F');
    // One-octave keyboard on a narrow screen: the letter is enough.
    expect(expectedAnswer('piano', f3, false)).toBe('F');
  });

  it('describes notes relative to middle C', () => {
    expect(middleCRelation(parsePitch('C4'))).toBe('middle C');
    expect(middleCRelation(parsePitch('F3'))).toBe('the F below middle C');
    expect(middleCRelation(parsePitch('F2'))).toBe('the 2nd F below middle C');
    expect(middleCRelation(parsePitch('C5'))).toBe('the C above middle C');
    expect(middleCRelation(parsePitch('G5'))).toBe('the 2nd G above middle C');
    expect(middleCRelation(parsePitch('C3'))).toBe('the C below middle C');
  });
});

describe('curriculum', () => {
  it('covers 13 notes per clef and introduces landmarks first', () => {
    expect(ITEMS.filter((i) => i.clef === 'treble')).toHaveLength(13);
    expect(ITEMS.filter((i) => i.clef === 'bass')).toHaveLength(13);
    expect(INTRO_ORDER).toHaveLength(26);
    expect(new Set(INTRO_ORDER).size).toBe(26);
    expect(INTRO_ORDER.slice(0, LANDMARKS.length)).toEqual(LANDMARKS.map((l) => itemId(l.clef, l.pitch)));
  });

  it('explains notes from their nearest landmark', () => {
    expect(hintFor(ITEMS_BY_ID['treble:B4'])).toBe('3rd line. From Treble C, go one step down: C → B.');
    expect(hintFor(ITEMS_BY_ID['treble:A4'])).toBe('2nd space. From Treble G, go one step up: G → A.');
    expect(hintFor(ITEMS_BY_ID['treble:E4'])).toBe('1st line. From Treble G, go 2 steps down: G → F → E.');
    expect(hintFor(ITEMS_BY_ID['bass:D3'])).toBe('3rd line. From Bass C, go one step up: C → D.');
    expect(hintFor(ITEMS_BY_ID['treble:G4'])).toContain('Treble G');
  });
});

describe('grading and tiers', () => {
  const s = newItemState(NOW);

  it('uses speed as well as correctness', () => {
    expect(gradeFor(false, 500, s)).toBe(Rating.Again);
    expect(gradeFor(true, 5000, s)).toBe(Rating.Hard);
    expect(gradeFor(true, 1200, s)).toBe(Rating.Good);
    // Fast answers only count as Easy once a note has some review history.
    expect(gradeFor(true, 600, s)).toBe(Rating.Good);
    expect(gradeFor(true, 600, { ...s, card: { ...s.card, reps: 3 } })).toBe(Rating.Easy);
  });

  it('grades a new note from all of its first-day attempts', () => {
    expect(introGrade([true, true, true])).toBe(Rating.Good);
    expect(introGrade([false, true, true])).toBe(Rating.Hard);
    expect(introGrade([true, false])).toBe(Rating.Again);
  });

  it('brings a new note back tomorrow', () => {
    const after = review(s, Rating.Good, NOW, true);
    expect(new Date(after.card.due).getTime()).toBeLessThanOrEqual(startOfDay(NOW, 1).getTime());
    expect(isDue(after, NOW)).toBe(false);
    expect(isDue(after, startOfDay(NOW, 1))).toBe(true);
  });

  it('moves through tiers as answers get faster', () => {
    let st = { ...s, card: { ...s.card, reps: 3 } };
    expect(tierOf(undefined)).toBe('new');
    expect(tierOf(s)).toBe('learning');
    for (let i = 0; i < 5; i++) st = recordAttempt(st, true, 2500);
    expect(tierOf(st)).toBe('learned');
    for (let i = 0; i < 5; i++) st = recordAttempt(st, true, 1200);
    expect(tierOf(st)).toBe('fluent');
    for (let i = 0; i < 5; i++) st = recordAttempt(st, true, 700);
    expect(tierOf(st)).toBe('automatic');
    st = recordAttempt(st, false, 700);
    expect(tierOf(st)).toBe('learning');
  });
});

function runSession(profile: Profile, now: Date, answer: (id: string) => [boolean, number], seed = 1) {
  const runner = new SessionRunner(profile, planSession(profile, now, seeded(seed)), now);
  let guard = 0;
  while (!runner.done && guard++ < 500) {
    const step = runner.current!;
    if (step.kind === 'trial') runner.answer(...answer(step.itemId));
    runner.next();
  }
  return { runner, ...runner.finish(now) };
}

describe('sessions', () => {
  it('starts a brand-new profile with four landmarks, each revisited after introduction', () => {
    const plan = planSession(createProfile('A', '#000'), NOW, seeded());
    expect(plan.newItems).toEqual(INTRO_ORDER.slice(0, 4));
    expect(plan.steps[0]).toEqual({ kind: 'intro', itemId: INTRO_ORDER[0] });
    const { runner, profile } = runSession(createProfile('A', '#000'), NOW, () => [true, 1000]);
    for (const id of plan.newItems) expect(runner.outcomes.get(id)!.length).toBeGreaterThanOrEqual(3);
    expect(Object.keys(profile.items)).toHaveLength(4);
  });

  it('never shows the same note twice in a row', () => {
    const { runner } = runSession(createProfile('A', '#000'), NOW, (id) => [id.endsWith('C4'), 1500]);
    const trials = runner.steps.filter((s) => s.kind === 'trial');
    for (let i = 1; i < trials.length; i++) {
      const prev = runner.steps.indexOf(trials[i - 1]);
      const cur = runner.steps.indexOf(trials[i]);
      if (cur === prev + 1) expect(trials[i].itemId).not.toBe(trials[i - 1].itemId);
    }
  });

  it('brings wrong answers back later in the session', () => {
    let wrongOnce = true;
    const { runner } = runSession(createProfile('A', '#000'), NOW, (id) => {
      if (id === INTRO_ORDER[1] && wrongOnce) {
        wrongOnce = false;
        return [false, 2000];
      }
      return [true, 1000];
    });
    const outcomes = runner.outcomes.get(INTRO_ORDER[1])!;
    expect(outcomes[0]).toBe(false);
    expect(outcomes[outcomes.length - 1]).toBe(true);
  });

  it('reviews due notes the next day and introduces more as notes settle', () => {
    let { profile } = runSession(createProfile('A', '#000'), NOW, () => [true, 1000]);
    const tomorrow = new Date(NOW.getTime() + 24 * 3600 * 1000);
    const plan = planSession(profile, tomorrow, seeded(2));
    expect(plan.dueItems.sort()).toEqual(INTRO_ORDER.slice(0, 4).sort());
    expect(plan.newItems.length).toBeGreaterThan(0);
    // After many good days everything is introduced.
    let day = tomorrow;
    for (let d = 0; d < 40; d++) {
      ({ profile } = runSession(profile, day, () => [true, 800], d + 3));
      day = new Date(day.getTime() + 24 * 3600 * 1000);
    }
    expect(Object.keys(profile.items)).toHaveLength(26);
  });

  it('introduces nothing new in a second session on the same day', () => {
    const { profile } = runSession(createProfile('A', '#000'), NOW, () => [true, 1000]);
    const later = new Date(NOW.getTime() + 2 * 3600 * 1000);
    const plan = planSession(profile, later, seeded(5));
    expect(plan.newItems).toEqual([]);
    expect(plan.steps.length).toBeGreaterThan(0);
  });

  it('drops notes that were introduced but never practised when a session is abandoned', () => {
    const profile = createProfile('A', '#000');
    const runner = new SessionRunner(profile, planSession(profile, NOW, seeded()), NOW);
    runner.next(); // past the first intro
    runner.answer(true, 900);
    const { profile: after } = runner.finish(NOW);
    expect(Object.keys(after.items)).toEqual([INTRO_ORDER[0]]);
  });
});

describe('profiles', () => {
  it('counts a streak back from today or yesterday', () => {
    let p = createProfile('A', '#000');
    const day = (n: number) => new Date(2026, 11, 11 - n, 12);
    for (const n of [3, 2, 1]) p = addHistory(p, { at: '', kind: 'session', trials: 1, correct: 1 }, day(n));
    expect(streak(p, day(0))).toBe(3);
    p = addHistory(p, { at: '', kind: 'session', trials: 1, correct: 1 }, day(0));
    expect(streak(p, day(0))).toBe(4);
    expect(streak(p, new Date(2026, 11, 13))).toBe(0);
  });

  it('round-trips through export and import with dates restored', () => {
    const { profile } = runSession(createProfile('A', '#000'), NOW, () => [true, 1000]);
    const back = parseImportedProfile(exportProfile(profile));
    const id = INTRO_ORDER[0];
    expect(back.items[id].card.due).toBeInstanceOf(Date);
    expect(back.items[id].card.due.getTime()).toBe(new Date(profile.items[id].card.due).getTime());
    expect(() => parseImportedProfile('{"hello":1}')).toThrow();
  });
});
