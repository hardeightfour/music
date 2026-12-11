import { useEffect, useRef, useState } from 'react';
import { Trial } from '../components/Trial';
import { introducedIds, pickSprintItem, SPRINT_SECONDS } from '../learning/session';
import { median, recordAttempt } from '../learning/progress';
import { ITEMS_BY_ID, keyboardOctavesFor } from '../music/items';
import type { Profile, SessionRecord } from '../storage/profiles';

export interface SprintResult {
  profile: Profile;
  record: SessionRecord;
}

interface Props {
  profile: Profile;
  onFinish: (result: SprintResult) => void;
  onQuit: () => void;
}

/** 60 seconds, as many correct as possible. Slow notes come up more often. */
export function Sprint({ profile, onFinish, onQuit }: Props) {
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState(SPRINT_SECONDS);
  const [itemId, setItemId] = useState(() => pickSprintItem(profile, undefined));
  const [count, setCount] = useState(0);
  const [octaves] = useState(() => keyboardOctavesFor(introducedIds(profile)));
  const state = useRef({ profile, correct: 0, trials: 0, rts: [] as number[], endAt: 0, finished: false });

  useEffect(() => {
    if (!started) return;
    state.current.endAt = performance.now() + SPRINT_SECONDS * 1000;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((state.current.endAt - performance.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        clearInterval(timer);
        finish();
      }
    }, 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  function finish() {
    const s = state.current;
    if (s.finished) return;
    s.finished = true;
    onFinish({
      profile: { ...s.profile, sprintBest: Math.max(s.profile.sprintBest, s.correct) },
      record: {
        at: new Date().toISOString(),
        kind: 'sprint',
        trials: s.trials,
        correct: s.correct,
        medianRt: median(s.rts),
        sprintScore: s.correct,
      },
    });
  }

  function onResult(correct: boolean, rt: number) {
    const s = state.current;
    if (s.finished) return;
    s.trials++;
    if (correct) {
      s.correct++;
      s.rts.push(rt);
    }
    s.profile = { ...s.profile, items: { ...s.profile.items, [itemId]: recordAttempt(s.profile.items[itemId], correct, rt) } };
    setCount(s.correct);
    setItemId(pickSprintItem(s.profile, itemId));
  }

  if (!started) {
    return (
      <div className="screen center">
        <h2>Speed sprint</h2>
        <p>
          {SPRINT_SECONDS} seconds. Name as many notes as you can. Notes you're slow on come up more often.
        </p>
        <p className="big-number">{profile.sprintBest ? `Best: ${profile.sprintBest}` : 'Set your first score'}</p>
        <div className="row">
          <button className="btn secondary" onClick={onQuit}>
            Skip
          </button>
          <button className="btn primary" onClick={() => setStarted(true)} autoFocus>
            Go
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen session">
      <div className="topbar">
        <button className="icon-btn" onClick={finish} aria-label="End sprint">
          ✕
        </button>
        <div className="progress">
          <div className="progress-fill sprint" style={{ width: `${(remaining / SPRINT_SECONDS) * 100}%` }} />
        </div>
        <div className="sprint-score" aria-label="Score">
          {count}
        </div>
      </div>
      <Trial key={`${state.current.trials}-${itemId}`} item={ITEMS_BY_ID[itemId]} settings={profile.settings} octaves={octaves} onResult={onResult} fast />
    </div>
  );
}
