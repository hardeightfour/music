import { useEffect } from 'react';
import { MIDDLE_C, keyboardRange } from '../music/items';
import { LETTERS, type Letter, type Pitch, diatonicIndex, fromDiatonic, pitchName } from '../music/notes';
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
  /** Piano keyboard range (lowest and highest white key). */
  range?: [Pitch, Pitch];
  onAnswer: (answer: Answer) => void;
  keyStates?: Record<Answer, KeyState>;
  disabled?: boolean;
  keyLabels?: boolean;
  /** Full stretch of keyboard (octave counts) or one big octave (letter only). */
  fullKeyboard?: boolean;
}

export function AnswerPad({ mode, range, onAnswer, keyStates = {}, disabled, keyLabels = true, fullKeyboard = true }: Props) {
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
      <Piano range={range} onKey={disabled ? undefined : onAnswer} keyStates={keyStates} labels={keyLabels} singleOctave={!fullKeyboard} />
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

interface PianoProps {
  /** Lowest and highest white key; defaults to C3–C5. */
  range?: [Pitch, Pitch];
  /** Omit to show the keyboard without accepting taps. */
  onKey?: (key: Answer) => void;
  keyStates?: Record<Answer, KeyState>;
  labels?: boolean;
  className?: string;
  /** One octave, G to F around middle C, keyed by letter only (for narrow screens). */
  singleOctave?: boolean;
}

/**
 * A keyboard with middle C in the middle, as at a real piano, so the octave is
 * part of the answer. Black keys can be tapped too: every note in this
 * stage is a white key, so tapping one counts as a miss, as it would at a piano.
 */
export function Piano({ range, onKey, keyStates = {}, labels = true, className = '', singleOctave }: PianoProps) {
  const [lo, hi] = singleOctave ? [MIDDLE_C - 3, MIDDLE_C + 3] : (range ?? keyboardRange()).map(diatonicIndex);
  const whites = Array.from({ length: hi - lo + 1 }, (_, i) => fromDiatonic(lo + i));
  const n = whites.length;
  // Single octave: keys are named by letter alone, since any octave counts.
  const keyName = (p: { letter: Letter; octave: number }, sharp = '') => (singleOctave ? `${p.letter}${sharp}` : `${p.letter}${sharp}${p.octave}`);
  const press = (key: Answer) => (e: React.PointerEvent) => {
    e.preventDefault();
    onKey?.(key);
  };

  return (
    <div className={`piano ${singleOctave ? 'single-octave ' : ''}${className}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-label="Piano keyboard: tap the key for this note">
      {whites.map((p) => {
        const name = keyName(p);
        const isMiddleC = p.letter === 'C' && p.octave === 4;
        const label = p.letter === 'C' ? name : labels ? p.letter : '';
        return (
          <button key={name} className={`white-key ${keyStates[name] ?? ''}`} onPointerDown={press(name)} aria-label={isMiddleC ? 'Middle C' : name} tabIndex={-1}>
            {isMiddleC && <i className="middle-c-dot" aria-hidden />}
            <span className={p.letter === 'C' && !singleOctave ? 'c-label' : undefined}>{label}</span>
          </button>
        );
      })}
      {whites.slice(0, -1).map((p, i) =>
        HAS_SHARP.includes(p.letter) ? (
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
  );
}
