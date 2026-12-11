import { useRef, useState } from 'react';
import { Intro } from '../components/Intro';
import { Staff } from '../components/Staff';
import { Trial } from '../components/Trial';
import { type Tier, TIERS, TIER_LABEL, isDue, startOfDay, tierOf } from '../learning/progress';
import { BADGES_BY_ID, awardBadges } from '../learning/badges';
import { overallScore, rankFor } from '../learning/proficiency';
import { SessionRunner, SPRINT_MIN_ITEMS, introducedIds, planSession } from '../learning/session';
import { ITEMS_BY_ID, keyboardFor } from '../music/items';
import { type Profile, type SessionRecord, addHistory, streak } from '../storage/profiles';
import { Sprint, type SprintResult } from './Sprint';

interface Props {
  profile: Profile;
  /** Persist progress (history included); called after the practice part and again after the sprint. */
  onSave: (profile: Profile) => void;
  onExit: () => void;
  /** Just the 60-second sprint, then the summary. */
  sprintOnly?: boolean;
}

type Stage = 'learn' | 'sprint' | 'summary';

export function Session({ profile: startProfile, onSave, onExit, sprintOnly }: Props) {
  // Created once: later saves must not rebuild the session mid-way.
  const [runner] = useState(() => new SessionRunner(startProfile, planSession(startProfile, new Date()), new Date()));
  // Same keyboard all session: wide enough for every note in it, middle C central.
  const [keyboard] = useState(() => keyboardFor(introducedIds(runner.profile)));
  const [, rerender] = useState(0);
  const [stage, setStage] = useState<Stage>(sprintOnly || !runner.steps.length ? 'sprint' : 'learn');
  const [learnRecord, setLearnRecord] = useState<SessionRecord>();
  const [sprintRecord, setSprintRecord] = useState<SessionRecord>();
  const [latest, setLatest] = useState<Profile>(startProfile);
  const saved = useRef(false);

  const finishLearning = () => {
    if (saved.current) return;
    saved.current = true;
    const now = new Date();
    const finished = runner.finish(now);
    const record = finished.record;
    const profile = record.trials > 0 ? awardBadges(addHistory(finished.profile, record, now), now).profile : finished.profile;
    if (record.trials > 0) onSave(profile);
    setLatest(profile);
    setLearnRecord(record);
    const canSprint = introducedIds(profile).length >= SPRINT_MIN_ITEMS;
    setStage(canSprint ? 'sprint' : 'summary');
  };

  const advance = () => {
    runner.next();
    if (runner.done) finishLearning();
    else rerender((n) => n + 1);
  };

  if (stage === 'sprint') {
    return (
      <Sprint
        profile={latest}
        onQuit={() => (sprintOnly ? onExit() : setStage('summary'))}
        onFinish={({ profile: sprinted, record }: SprintResult) => {
          const now = new Date();
          const profile = record.trials > 0 ? awardBadges(addHistory(sprinted, record, now), now).profile : sprinted;
          if (record.trials > 0) onSave(profile);
          setLatest(profile);
          setSprintRecord(record);
          setStage('summary');
        }}
      />
    );
  }

  if (stage === 'summary') {
    return <Summary before={startProfile} after={latest} learn={learnRecord} sprint={sprintRecord} onDone={onExit} />;
  }

  const step = runner.current!;
  const item = ITEMS_BY_ID[step.itemId];
  return (
    <div className="screen session">
      <div className="topbar">
        <button
          className="icon-btn"
          aria-label="End session"
          onClick={() => {
            if (runner.trials === 0) onExit();
            else finishLearning();
          }}
        >
          ✕
        </button>
        <div className="progress">
          <div className="progress-fill" style={{ width: `${runner.progress * 100}%` }} />
        </div>
      </div>
      {step.kind === 'intro' ? (
        <Intro key={`i${runner.index}`} item={item} settings={startProfile.settings} keyboard={keyboard} onContinue={advance} />
      ) : (
        <Trial
          key={`t${runner.index}`}
          item={item}
          settings={startProfile.settings}
          keyboard={keyboard}
          onResult={(correct, rt) => {
            runner.answer(correct, rt);
            advance();
          }}
        />
      )}
    </div>
  );
}

function Summary({
  before,
  after,
  learn,
  sprint,
  onDone,
}: {
  before: Profile;
  after: Profile;
  learn?: SessionRecord;
  sprint?: SessionRecord;
  onDone: () => void;
}) {
  const now = new Date();
  const ups = Object.keys(after.items)
    .map((id) => ({ id, from: tierOf(before.items[id]), to: tierOf(after.items[id]) }))
    .filter((c) => c.from !== 'new' && TIERS.indexOf(c.to) > TIERS.indexOf(c.from));
  const tomorrow = startOfDay(now, 1);
  const dueTomorrow = Object.values(after.items).filter((s) => isDue(s, tomorrow)).length;
  const newIds = learn?.newItems ?? [];
  // Accuracy covers the whole session: practice and sprint together.
  const trials = (learn?.trials ?? 0) + (sprint?.trials ?? 0);
  const correct = (learn?.correct ?? 0) + (sprint?.correct ?? 0);
  const mistakes = trials - correct;
  const acc = trials ? Math.floor((correct / trials) * 100) : undefined;
  const newBest = sprint?.sprintScore !== undefined && sprint.sprintScore > before.sprintBest;
  const newBadges = Object.keys(after.badges ?? {})
    .filter((id) => !before.badges?.[id] && BADGES_BY_ID[id])
    .map((id) => BADGES_BY_ID[id]);
  const rankBefore = rankFor(overallScore(before)).rank;
  const rankAfter = rankFor(overallScore(after)).rank;
  const rankedUp = rankAfter.level > rankBefore.level;

  return (
    <div className="screen summary">
      <h2>Nice work</h2>

      {rankedUp && (
        <section className="celebrate rank-up">
          <div className="celebrate-icon">{rankAfter.icon}</div>
          <div>
            <div className="celebrate-title">Rank up!</div>
            <div>
              You're now <b>{rankAfter.name}</b> (level {rankAfter.level}).
            </div>
          </div>
        </section>
      )}

      {newBadges.length > 0 && (
        <section className="celebrate">
          <div className="celebrate-title">{newBadges.length > 1 ? `${newBadges.length} new badges!` : 'New badge!'}</div>
          <div className="new-badges">
            {newBadges.map((b, i) => (
              <div key={b.id} className="new-badge" style={{ animationDelay: `${i * 0.15}s` }}>
                <div className="badge-icon">{b.icon}</div>
                <div className="badge-name">{b.name}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="stats">
        {acc !== undefined && (
          <Stat label={mistakes ? `Accuracy · ${mistakes} slip${mistakes > 1 ? 's' : ''}` : 'Accuracy · no slips'} value={`${acc}%`} />
        )}
        {learn?.medianRt !== undefined && <Stat label="Typical speed" value={`${(learn.medianRt / 1000).toFixed(1)}s`} />}
        {sprint?.sprintScore !== undefined && <Stat label={newBest ? 'Sprint: new best!' : 'Sprint'} value={String(sprint.sprintScore)} />}
        <Stat label="Day streak" value={String(streak(after, now))} />
      </div>

      {newIds.length > 0 && (
        <section>
          <h3>New today</h3>
          <div className="chips">
            {newIds.map((id) => (
              <span key={id} className="chip">
                {ITEMS_BY_ID[id].pitch.letter} · {ITEMS_BY_ID[id].clef}
              </span>
            ))}
          </div>
        </section>
      )}

      {ups.length > 0 && (
        <section>
          <h3>Moved up</h3>
          <ul className="ups">
            {ups.map((u) => (
              <li key={u.id}>
                <MiniNote id={u.id} tier={u.to} />
                <span>
                  {ITEMS_BY_ID[u.id].pitch.letter} ({ITEMS_BY_ID[u.id].clef}) → <b className={`tier-text ${u.to}`}>{TIER_LABEL[u.to]}</b>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="muted">
        {dueTomorrow > 0 ? `${dueTomorrow} note${dueTomorrow > 1 ? 's' : ''} to review tomorrow.` : 'Nothing due tomorrow.'} Little
        and often beats long sessions, and sleep does the rest.
      </p>
      <button className="btn primary wide" onClick={onDone} autoFocus>
        Done
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function MiniNote({ id, tier }: { id: string; tier: Tier }) {
  const item = ITEMS_BY_ID[id];
  return <Staff clef={item.clef} notes={[{ position: item.position, colour: `var(--tier-${tier})` }]} className="mini-staff" noteSpacing={22} />;
}
