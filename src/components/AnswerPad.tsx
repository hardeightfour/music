import { useEffect } from 'react';
import { LETTERS, type Letter } from '../music/notes';
import type { AnswerMode } from '../storage/profiles';

export type KeyState = 'correct' | 'wrong' | 'reveal' | undefined;

interface Props {
  mode: AnswerMode;
  onAnswer: (letter: Letter) => void;
  keyStates?: Partial<Record<Letter, KeyState>>;
  disabled?: boolean;
}

/**
 * Letters always sit in the same order (C to B, like the keyboard) so finger
 * positions become automatic too. All seven are always offered: no guessing
 * by elimination.
 */
export function AnswerPad({ mode, onAnswer, keyStates = {}, disabled }: Props) {
  // Laptop: type the letter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const letter = e.key.toUpperCase();
      if ((LETTERS as readonly string[]).includes(letter)) {
        e.preventDefault();
        onAnswer(letter as Letter);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAnswer, disabled]);

  const press = (letter: Letter) => (e: React.PointerEvent) => {
    e.preventDefault();
    if (!disabled) onAnswer(letter);
  };

  if (mode === 'piano') {
    // Black keys sit after C, D, F, G and A. They're shown for keyboard geography
    // but every note in this stage is a white key.
    const blackAfter: Letter[] = ['C', 'D', 'F', 'G', 'A'];
    return (
      <div className="piano" aria-label="Piano keyboard: tap the key for this note">
        {LETTERS.map((l) => (
          <button key={l} className={`white-key ${keyStates[l] ?? ''}`} onPointerDown={press(l)} aria-label={l}>
            <span>{l}</span>
          </button>
        ))}
        {LETTERS.map((l, i) =>
          blackAfter.includes(l) ? <i key={l} className="black-key" style={{ left: `${((i + 1) / 7) * 100}%` }} aria-hidden /> : null,
        )}
      </div>
    );
  }

  return (
    <div className="letters">
      {LETTERS.map((l) => (
        <button key={l} className={`letter-key ${keyStates[l] ?? ''}`} onPointerDown={press(l)}>
          {l}
        </button>
      ))}
    </div>
  );
}
