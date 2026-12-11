import { useEffect, useState } from 'react';
import { type KeyboardOctaves, MIDDLE_C, keyboardWindow } from '../music/items';
import { type Clef, LETTERS, type Letter, type Pitch, fromDiatonic, pitchName } from '../music/notes';
import type { AnswerMode } from '../storage/profiles';

export type KeyState = 'correct' | 'wrong' | 'reveal' | undefined;

/**
 * An answer: a letter ("F") with the letter buttons or the one-octave piano,
 * or an exact key ("F3", "F#3") on the full piano, where the octave counts too.
 */
export type Answer = string;

export function expectedAnswer(mode: AnswerMode, pitch: { letter: Letter; octave: number }, fullKeyboard = true): Answer {
  return mode === 'piano' && fullKeyboard ? pitchName(pitch) : pitch.letter;
}

interface Props {
  mode: AnswerMode;
  clef: Clef;
  octaves?: KeyboardOctaves;
  onAnswer: (answer: Answer) => void;
  keyStates?: Record<Answer, KeyState>;
  disabled?: boolean;
  keyLabels?: boolean;
  /** Full stretch of keyboard (octave counts) or one big octave (letter only). */
  fullKeyboard?: boolean;
}

export function AnswerPad({ mode, clef, octaves, onAnswer, keyStates = {}, disabled, keyLabels = true, fullKeyboard = true }: Props) {
  // Laptop: type the letter (letter mode only, since a letter can't say which octave).
  useEffect(() => {
    if (mode !== 'letters') return;
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const letter = e.key.toUpperCase();
      if ((LETTERS as readonly string[]).includes(letter)) {
        e.preventDefault();
        onAnswer(letter);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onAnswer, disabled]);

  if (mode === 'piano') {
    return (
      <Piano clef={clef} octaves={octaves} onKey={disabled ? undefined : onAnswer} keyStates={keyStates} labels={keyLabels} singleOctave={!fullKeyboard} />
    );
  }

  // Letters always sit in the same order, C to B like the keyboard, so finger
  // positions become automatic too. All seven are always offered: no guessing
  // by elimination.
  return (
    <div className="letters">
      {LETTERS.map((l) => (
        <button
          key={l}
          className={`letter-key ${keyStates[l] ?? ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            if (!disabled) onAnswer(l);
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

const HAS_SHARP: Letter[] = ['C', 'D', 'F', 'G', 'A'];

/** How long the keyboard takes to slide between the bass and treble windows. */
export const PAN_MS = 220;

/** The window the last full keyboard showed, so the next one can slide on from there. */
let lastView: { clef: Clef; octaves: KeyboardOctaves } | undefined;

/** Time this clef's keyboard will spend sliding into place (0 if it's already there). */
export function keyboardPanMs(clef: Clef, octaves: KeyboardOctaves): number {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  return lastView && lastView.octaves === octaves && lastView.clef !== clef ? PAN_MS : 0;
}

interface PianoProps {
  clef: Clef;
  /** Size of the window: the same for both clefs all session. */
  octaves?: KeyboardOctaves;
  /** Omit to show the keyboard without accepting taps. */
  onKey?: (key: Answer) => void;
  keyStates?: Record<Answer, KeyState>;
  labels?: boolean;
  className?: string;
  /** One octave, C to B, keyed by letter only (for narrow screens). */
  singleOctave?: boolean;
}

/**
 * A window onto one real keyboard. Middle C is where the clefs meet: treble
 * notes sit from C4 up, bass notes from C4 down, so the treble window starts at
 * middle C and the bass window ends there. The keyboard is drawn as one strip
 * and slides between the two, like a hand moving along the piano, so keys never
 * change size or jump about mid-session. Black keys can be tapped too: every
 * note in this stage is a white key, so tapping one counts as a miss.
 */
export function Piano({ clef, octaves = 1, onKey, keyStates = {}, labels = true, className = '', singleOctave }: PianoProps) {
  const span = 7 * octaves;
  const [lo, hi] = singleOctave ? [MIDDLE_C, MIDDLE_C + 6] : [MIDDLE_C - span, MIDDLE_C + span];
  const whites = Array.from({ length: hi - lo + 1 }, (_, i) => fromDiatonic(lo + i));
  const n = whites.length;
  const [viewLo, viewHi] = singleOctave ? [lo, hi] : keyboardWindow(clef, octaves);
  const viewN = viewHi - viewLo + 1;
  const offset = viewLo - lo;

  // Start where the last keyboard was looking, then slide to this clef's window.
  const [shown, setShown] = useState(() =>
    singleOctave || lastView?.octaves !== octaves ? offset : keyboardWindow(lastView.clef, octaves)[0] - lo,
  );
  useEffect(() => {
    if (singleOctave) return;
    lastView = { clef, octaves };
    if (shown === offset) return;
    // Two frames: let the starting position paint before moving.
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => setShown(offset));
    });
    return () => cancelAnimationFrame(raf);
  }, [clef, octaves, offset, shown, singleOctave]);

  // Single octave: keys are named by letter alone, since any octave counts.
  const keyName = (p: Pitch, sharp = '') => (singleOctave ? `${p.letter}${sharp}` : `${p.letter}${sharp}${p.octave}`);
  const inView = (i: number) => lo + i >= viewLo && lo + i <= viewHi;
  const press = (key: Answer) => (e: React.PointerEvent) => {
    e.preventDefault();
    onKey?.(key);
  };

  return (
    <div className={`piano ${singleOctave ? 'single-octave ' : ''}${className}`} aria-label="Piano keyboard: tap the key for this note">
      <div
        className="piano-strip"
        style={{
          width: `${(n / viewN) * 100}%`,
          gridTemplateColumns: `repeat(${n}, 1fr)`,
          transform: `translateX(${(-shown / n) * 100}%)`,
          transition: shown === offset ? `transform ${PAN_MS}ms ease-out` : 'none',
        }}
      >
        {whites.map((p, i) => {
          const name = keyName(p);
          const isMiddleC = !singleOctave && name === 'C4';
          const label = p.letter === 'C' ? name : labels ? p.letter : '';
          return (
            <button
              key={name}
              className={`white-key ${keyStates[name] ?? ''}`}
              onPointerDown={press(name)}
              aria-label={isMiddleC ? 'Middle C' : name}
              aria-hidden={!inView(i) || undefined}
              tabIndex={-1}
            >
              {isMiddleC && <i className="middle-c-dot" aria-hidden />}
              <span className={p.letter === 'C' && !singleOctave ? 'c-label' : undefined}>{label}</span>
            </button>
          );
        })}
        {whites.slice(0, -1).map((p, i) =>
          // A black key straddling the window's edge would be half a key: leave it out.
          HAS_SHARP.includes(p.letter) && inView(i) && inView(i + 1) ? (
            <button
              key={keyName(p, '#')}
              className={`black-key ${keyStates[keyName(p, '#')] ?? ''}`}
              style={{ left: `${((i + 1) / n) * 100}%`, width: `${(0.62 / n) * 100}%` }}
              onPointerDown={press(keyName(p, '#'))}
              aria-label={`${p.letter} sharp ${p.octave}`}
              tabIndex={-1}
            />
          ) : null,
        )}
      </div>
    </div>
  );
}
