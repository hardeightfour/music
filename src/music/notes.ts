// Pitch and staff geometry. Phase 1 deals with natural notes only.

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Letter = (typeof LETTERS)[number];
export type Clef = 'treble' | 'bass';

export interface Pitch {
  letter: Letter;
  octave: number;
}

const SEMITONES: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Number of diatonic steps from C0. Moving one line/space on the staff = 1 step. */
export function diatonicIndex(p: Pitch): number {
  return p.octave * 7 + LETTERS.indexOf(p.letter);
}

export function fromDiatonic(index: number): Pitch {
  const octave = Math.floor(index / 7);
  return { letter: LETTERS[index - octave * 7], octave };
}

export function pitchName(p: Pitch): string {
  return `${p.letter}${p.octave}`;
}

export function parsePitch(name: string): Pitch {
  const m = /^([A-G])(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad pitch: ${name}`);
  return { letter: m[1] as Letter, octave: Number(m[2]) };
}

export function midiNumber(p: Pitch): number {
  return 12 * (p.octave + 1) + SEMITONES[p.letter];
}

export function frequency(p: Pitch): number {
  return 440 * Math.pow(2, (midiNumber(p) - 69) / 12);
}

/** The pitch on the bottom line of each clef's staff. */
const BOTTOM_LINE: Record<Clef, Pitch> = {
  treble: { letter: 'E', octave: 4 },
  bass: { letter: 'G', octave: 2 },
};

/**
 * Staff position counted in steps from the bottom line: 0 = bottom line,
 * 1 = first space, 2 = second line … 8 = top line. Negative = below the staff.
 */
export function staffPosition(p: Pitch, clef: Clef): number {
  return diatonicIndex(p) - diatonicIndex(BOTTOM_LINE[clef]);
}

export function pitchAtPosition(position: number, clef: Clef): Pitch {
  return fromDiatonic(diatonicIndex(BOTTOM_LINE[clef]) + position);
}

/** Ledger-line positions needed to draw a note at this staff position. */
export function ledgerLines(position: number): number[] {
  const lines: number[] = [];
  for (let pos = -2; pos >= position; pos -= 2) lines.push(pos);
  for (let pos = 10; pos <= position; pos += 2) lines.push(pos);
  return lines;
}

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];

/** Plain-English description of where a note sits, e.g. "2nd line" or "space below the staff". */
export function describePosition(position: number): string {
  if (position >= 0 && position <= 8) {
    return position % 2 === 0 ? `${ORDINALS[position / 2]} line` : `${ORDINALS[(position - 1) / 2]} space`;
  }
  if (position === -1) return 'space just below the staff';
  if (position === 9) return 'space just above the staff';
  const below = position < 0;
  const ledgers = ledgerLines(position).length;
  const onLine = position % 2 === 0;
  const lines = `${ledgers} ledger line${ledgers > 1 ? 's' : ''}`;
  if (onLine) return `on ${lines === '1 ledger line' ? 'a ledger line' : `the ${ORDINALS[ledgers - 1]} ledger line`} ${below ? 'below' : 'above'}`;
  return `${below ? 'below' : 'above'} ${lines}`;
}

const ORDINAL_WORDS = ['', '', '2nd ', '3rd ', '4th '];

/** Where a note sits relative to middle C, e.g. "the F below middle C" or "the 2nd G above middle C". */
export function middleCRelation(p: Pitch): string {
  const diff = diatonicIndex(p) - diatonicIndex({ letter: 'C', octave: 4 });
  if (diff === 0) return 'middle C';
  const k = Math.ceil(Math.abs(diff) / 7);
  return `the ${ORDINAL_WORDS[k] ?? `${k}th `}${p.letter} ${diff > 0 ? 'above' : 'below'} middle C`;
}
