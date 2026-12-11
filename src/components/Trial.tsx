import { useCallback, useEffect, useRef, useState } from 'react';
import { playPitch } from '../audio/piano';
import { type KeyboardOctaves, type NoteItem, hintFor } from '../music/items';
import { middleCRelation, pitchName } from '../music/notes';
import type { Settings } from '../storage/profiles';
import { type Answer, AnswerPad, type KeyState, expectedAnswer, keyboardPanMs } from './AnswerPad';
import { Staff } from './Staff';
import { WIDE_SCREEN, useMediaQuery } from '../hooks/useMediaQuery';

interface Props {
  item: NoteItem;
  settings: Settings;
  /** Piano keyboard size, kept the same for a whole session. */
  octaves?: KeyboardOctaves;
  /** Called once the trial is over (after any correction). */
  onResult: (correct: boolean, rtMs: number) => void;
  /** Sprint mode keeps the correct-answer flash shorter. */
  fast?: boolean;
}

/**
 * One retrieval attempt. The clock starts when the note is on screen.
 * A wrong answer shows the right key and a landmark hint, and you tap the
 * right answer to continue: the correction is produced, not just read.
 */
export function Trial({ item, settings, octaves = 1, onResult, fast }: Props) {
  const [phase, setPhase] = useState<'answer' | 'correct' | 'wrong'>('answer');
  const [picked, setPicked] = useState<Answer>();
  const shownAt = useRef(0);
  const firstRt = useRef(0);

  const piano = settings.answerMode === 'piano';
  // Full keyboard (octave counts) when there's room; one big octave otherwise.
  const wide = useMediaQuery(WIDE_SCREEN);
  // If the keyboard has to slide to the other clef, the clock waits for it.
  const [panMs] = useState(() => (piano && wide ? keyboardPanMs(item.clef, octaves) : 0));

  useEffect(() => {
    // Start timing on the frame after the note is painted (and the keyboard is in place).
    const raf = requestAnimationFrame(() => {
      shownAt.current = performance.now() + panMs;
    });
    return () => cancelAnimationFrame(raf);
  }, [panMs]);
  const exactKey = piano && wide;
  const answer = expectedAnswer(settings.answerMode, item.pitch, wide);

  const onAnswer = useCallback(
    (letter: Answer) => {
      if (phase === 'answer') {
        const rt = Math.max(0, performance.now() - (shownAt.current || performance.now()));
        firstRt.current = rt;
        if (letter === answer) {
          setPhase('correct');
          if (settings.sound) playPitch(item.pitch, fast ? 0.7 : 1.2);
          setTimeout(() => onResult(true, rt), fast ? 150 : 280);
        } else {
          setPicked(letter);
          setPhase('wrong');
        }
      } else if (phase === 'wrong' && letter === answer) {
        if (settings.sound) playPitch(item.pitch);
        setPhase('correct');
        setTimeout(() => onResult(false, firstRt.current), 200);
      }
    },
    [phase, answer, item.pitch, settings.sound, onResult, fast],
  );

  const keyStates: Record<Answer, KeyState> = {};
  if (phase === 'correct') keyStates[answer] = 'correct';
  if (phase === 'wrong') {
    if (picked) keyStates[picked] = 'wrong';
    keyStates[answer] = 'reveal';
  }

  return (
    <div className={`trial phase-${phase} mode-${settings.answerMode}`}>
      <div className="clef-name">{item.clef === 'treble' ? 'Treble clef' : 'Bass clef'}</div>
      <Staff
        clef={item.clef}
        notes={[{ position: item.position, colour: phase === 'wrong' ? 'var(--wrong)' : phase === 'correct' ? 'var(--right)' : undefined }]}
        noteSpacing={44}
        className="staff staff-trial"
        title={`${item.clef} clef with one note`}
      />
      <div className="feedback" aria-live="polite">
        {phase === 'wrong' && (
          <>
            {exactKey && picked?.[0] === item.pitch.letter && picked.length === 2 && <div className="feedback-sub">Right letter, wrong octave.</div>}
            <strong>
              It's {piano ? `${pitchName(item.pitch)}, ${middleCRelation(item.pitch)}` : answer}.
            </strong>{' '}
            {hintFor(item)}
            <div className="feedback-sub">Tap the {piano ? 'highlighted key' : answer} to carry on.</div>
          </>
        )}
      </div>
      {piano && !wide && phase === 'answer' && (
        <div className="rotate-tip">Upright, any octave counts. Turn sideways to play the exact key.</div>
      )}
      <AnswerPad
        mode={settings.answerMode}
        clef={item.clef}
        octaves={octaves}
        onAnswer={onAnswer}
        keyStates={keyStates}
        disabled={phase === 'correct'}
        keyLabels={settings.keyLabels !== false}
        fullKeyboard={wide}
      />
    </div>
  );
}
