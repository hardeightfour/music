// The things being learned in Phase 1: naming each natural note in the treble
// and bass clefs, introduced outwards from a handful of landmark notes.
import {
  type Clef,
  type Letter,
  type Pitch,
  LETTERS,
  describePosition,
  diatonicIndex,
  fromDiatonic,
  parsePitch,
  pitchName,
  staffPosition,
} from './notes';

export interface NoteItem {
  id: string; // e.g. "treble:G4"
  clef: Clef;
  pitch: Pitch;
  position: number;
}

export interface Landmark {
  clef: Clef;
  pitch: Pitch;
  name: string;
  why: string;
}

/** Guide notes: the anchors everything else is read from. */
export const LANDMARKS: Landmark[] = [
  { clef: 'treble', pitch: parsePitch('G4'), name: 'Treble G', why: 'the treble clef curls around this line (2nd line)' },
  { clef: 'bass', pitch: parsePitch('F3'), name: 'Bass F', why: "the bass clef's two dots sit either side of this line (4th line)" },
  { clef: 'treble', pitch: parsePitch('C4'), name: 'Middle C', why: 'the ledger line just below the treble staff' },
  { clef: 'bass', pitch: parsePitch('C4'), name: 'Middle C', why: 'the ledger line just above the bass staff' },
  { clef: 'treble', pitch: parsePitch('C5'), name: 'Treble C', why: 'the 3rd space, right in the middle of the treble staff' },
  { clef: 'bass', pitch: parsePitch('C3'), name: 'Bass C', why: 'the 2nd space of the bass staff' },
];

/** Phase 1 range per clef: the staff plus one ledger line either side. */
export const RANGES: Record<Clef, [string, string]> = {
  treble: ['C4', 'A5'],
  bass: ['E2', 'C4'],
};

export function itemId(clef: Clef, pitch: Pitch): string {
  return `${clef}:${pitchName(pitch)}`;
}

function buildItems(): NoteItem[] {
  const items: NoteItem[] = [];
  for (const clef of ['treble', 'bass'] as Clef[]) {
    const [lo, hi] = RANGES[clef].map((n) => diatonicIndex(parsePitch(n)));
    for (let d = lo; d <= hi; d++) {
      const pitch = fromDiatonic(d);
      items.push({ id: itemId(clef, pitch), clef, pitch, position: staffPosition(pitch, clef) });
    }
  }
  return items;
}

export const ITEMS: NoteItem[] = buildItems();

export const MIDDLE_C = diatonicIndex(parsePitch('C4'));

/**
 * Piano keyboard windows. Middle C is where the clefs meet, as on the grand
 * staff: the treble window starts at C4 and the bass window ends at C4.
 * Both are the same size, one octave while every note in play fits (C3–C5),
 * two octaves once one doesn't (every note in this stage fits in C2–C6).
 */
export type KeyboardOctaves = 1 | 2;

export function keyboardOctaves(pitches: Pitch[]): KeyboardOctaves {
  return pitches.every((p) => Math.abs(diatonicIndex(p) - MIDDLE_C) <= 7) ? 1 : 2;
}

/** Octaves needed for a set of notes, by id. */
export function keyboardOctavesFor(ids: string[]): KeyboardOctaves {
  return keyboardOctaves(ids.map((id) => ITEMS_BY_ID[id].pitch));
}

/** Lowest and highest white key (diatonic index) shown for a clef. */
export function keyboardWindow(clef: Clef, octaves: KeyboardOctaves): [number, number] {
  return clef === 'treble' ? [MIDDLE_C, MIDDLE_C + 7 * octaves] : [MIDDLE_C - 7 * octaves, MIDDLE_C];
}

export const ITEMS_BY_ID: Record<string, NoteItem> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export function landmarkFor(item: NoteItem): Landmark | undefined {
  return LANDMARKS.find((l) => l.clef === item.clef && pitchName(l.pitch) === pitchName(item.pitch));
}

/** Nearest landmark in the same clef (ties go to the one listed first). */
export function nearestLandmark(item: NoteItem): { landmark: Landmark; steps: number } {
  let best: { landmark: Landmark; steps: number } | undefined;
  for (const l of LANDMARKS) {
    if (l.clef !== item.clef) continue;
    const steps = diatonicIndex(item.pitch) - diatonicIndex(l.pitch);
    if (!best || Math.abs(steps) < Math.abs(best.steps)) best = { landmark: l, steps };
  }
  return best!;
}

/** Letters walked through from the landmark to the target, e.g. G → A → B. */
function letterWalk(from: Pitch, steps: number): Letter[] {
  const start = diatonicIndex(from);
  const dir = steps < 0 ? -1 : 1;
  const walk: Letter[] = [];
  for (let i = 0; Math.abs(i) <= Math.abs(steps); i += dir) walk.push(fromDiatonic(start + i).letter);
  return walk;
}

/** A short explanation tying a note back to its nearest landmark. */
export function hintFor(item: NoteItem): string {
  const where = describePosition(item.position);
  const lm = landmarkFor(item);
  if (lm) return `${lm.name}: ${lm.why}.`;
  const { landmark, steps } = nearestLandmark(item);
  const n = Math.abs(steps);
  const dir = steps > 0 ? 'up' : 'down';
  const amount = n === 1 ? 'one step' : `${n} steps`;
  const walk = letterWalk(landmark.pitch, steps).join(' → ');
  return `${where[0].toUpperCase()}${where.slice(1)}. From ${landmark.name}, go ${amount} ${dir}: ${walk}.`;
}

/**
 * Introduction order: the landmarks first, then notes by distance from their
 * nearest landmark, alternating clefs so both are built up together.
 */
function buildIntroOrder(): string[] {
  const landmarkIds = LANDMARKS.map((l) => itemId(l.clef, l.pitch));
  const rest = (clef: Clef) =>
    ITEMS.filter((i) => i.clef === clef && !landmarkIds.includes(i.id))
      .map((i) => ({ i, d: Math.abs(nearestLandmark(i).steps) }))
      .sort((a, b) => a.d - b.d || a.i.position - b.i.position)
      .map((x) => x.i.id);
  const treble = rest('treble');
  const bass = rest('bass');
  const order = [...landmarkIds];
  while (treble.length || bass.length) {
    if (treble.length) order.push(treble.shift()!);
    if (bass.length) order.push(bass.shift()!);
  }
  return order;
}

export const INTRO_ORDER: string[] = buildIntroOrder();

export { LETTERS };
