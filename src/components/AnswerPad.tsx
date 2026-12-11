import { useEffect } from 'react';
import { keyboardRange } from '../music/items';
import { type Clef, LETTERS, type Letter, diatonicIndex, fromDiatonic, pitchName } from '../music/notes';
import type { AnswerMode } from '../storage/profiles';

export type KeyState = 'correct' | 'wrong' | 'reveal' | undefined;

/**
 * An answer: a letter ("F") with the letter buttons, or an exact key ("F3",
 * "F#3") on the piano, where the octave has to be right as well.
 */
export type Answer = string;

export function expectedAnswer(mode: AnswerMode, pitch: { letter: Letter; octave: number }): Answer {
  return mode === 'piano' ? pitchName(pitch) : pitch.letter;
}

interface Props {
  mode: AnswerMode;
  clef: Clef;
  onAnswer: (answer: Answer) => void;
  keyStates?: Record<Answer, KeyState>;
  disabled?: boolean;
  keyLabels?: boolean;
}

export function AnswerPad({ mode, clef, onAnswer, keyStates = {}, disabled, keyLabels = true }: Props) {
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
    return <Piano clef={clef} onKey={disabled ? undefined : onAnswer} keyStates={keyStates} labels={keyLabels} />;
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
  clef: Clef;
  /** Omit to show the keyboard without accepting taps. */
  onKey?: (key: Answer) => void;
  keyStates?: Record<Answer, KeyState>;
  labels?: boolean;
  className?: string;
}

/**
 * The real stretch of keyboard for this clef (treble C4–C6, bass C2–C4), so the
 * octave is part of the answer. Black keys can be tapped too: every note in this
 * stage is a white key, so tapping one counts as a miss, as it would at a piano.
 */
export function Piano({ clef, onKey, keyStates = {}, labels = true, className = '' }: PianoProps) {
  const [lo, hi] = keyboardRange(clef).map(diatonicIndex);
  const whites = Array.from({ length: hi - lo + 1 }, (_, i) => fromDiatonic(lo + i));
  const n = whites.length;
  const press = (key: Answer) => (e: React.PointerEvent) => {
    e.preventDefault();
    onKey?.(key);
  };

  return (
    <div className={`piano ${className}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-label="Piano keyboard: tap the key for this note">
      {whites.map((p) => {
        const name = pitchName(p);
        const isMiddleC = name === 'C4';
        const label = p.letter === 'C' ? name : labels ? p.letter : '';
        return (
          <button key={name} className={`white-key ${keyStates[name] ?? ''}`} onPointerDown={press(name)} aria-label={isMiddleC ? 'Middle C' : name} tabIndex={-1}>
            {isMiddleC && <i className="middle-c-dot" aria-hidden />}
            <span className={p.letter === 'C' ? 'c-label' : undefined}>{label}</span>
          </button>
        );
      })}
      {whites.slice(0, -1).map((p, i) =>
        HAS_SHARP.includes(p.letter) ? (
          <button
            key={`${p.letter}#${p.octave}`}
            className={`black-key ${keyStates[`${p.letter}#${p.octave}`] ?? ''}`}
            style={{ left: `${((i + 1) / n) * 100}%`, width: `${(0.62 / n) * 100}%` }}
            onPointerDown={press(`${p.letter}#${p.octave}`)}
            aria-label={`${p.letter} sharp ${p.octave}`}
            tabIndex={-1}
          />
        ) : null,
      )}
    </div>
  );
}
