import { useState } from 'react';
import { HeatMap, RankCard } from '../components/HeatMap';
import { Staff } from '../components/Staff';
import { BADGES } from '../learning/badges';
import { RANKS, heatHue, proficiency } from '../learning/proficiency';
import { TIER_LABEL, accuracy, tierOf, typicalRt } from '../learning/progress';
import { ITEMS, ITEMS_BY_ID, hintFor } from '../music/items';
import type { Clef } from '../music/notes';
import { type Profile, streak } from '../storage/profiles';

interface Props {
  profile: Profile;
  onBack: () => void;
  onBadges: () => void;
}

const heatColour = (score: number | undefined) => (score === undefined ? 'var(--tier-new)' : `hsl(${heatHue(score)} 65% 48%)`);

/** Proficiency heat map, rank, and every note on its staff. Tap a note for details. */
export function Progress({ profile, onBack, onBadges }: Props) {
  const [selected, setSelected] = useState<string>();
  const sessions = profile.history.filter((h) => h.kind === 'session').length;

  const staffFor = (clef: Clef) => (
    <Staff
      clef={clef}
      className="staff staff-map"
      noteSpacing={22}
      title={`${clef} clef note map`}
      notes={ITEMS.filter((i) => i.clef === clef).map((i) => ({
        position: i.position,
        colour: heatColour(proficiency(profile.items[i.id])),
        label: i.pitch.letter,
        labelColour: selected === i.id ? 'var(--accent)' : undefined,
        onClick: () => setSelected(i.id),
        ariaLabel: `${i.pitch.letter}${i.pitch.octave} ${clef}`,
      }))}
    />
  );

  const sel = selected ? ITEMS_BY_ID[selected] : undefined;
  const state = selected ? profile.items[selected] : undefined;
  const rt = state ? typicalRt(state) : undefined;
  const score = proficiency(state);
  const earned = Object.keys(profile.badges ?? {}).length;

  return (
    <div className="screen progress-screen">
      <div className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          ←
        </button>
        <h2>Proficiency</h2>
      </div>

      <section className="card">
        <RankCard profile={profile} />
      </section>

      <section className="card">
        <h3>Heat map</h3>
        <p className="muted small">Each square is one note. The number is your typical time in seconds.</p>
        <HeatMap profile={profile} selected={selected} onSelect={setSelected} />
      </section>

      {sel ? (
        <section className="card detail">
          <h3>
            {sel.pitch.letter}
            {sel.pitch.octave} <span className="muted">({sel.clef} clef)</span>{' '}
            <b className={`tier-text ${tierOf(state)}`}>{TIER_LABEL[tierOf(state)]}</b>
          </h3>
          <p>{hintFor(sel)}</p>
          {state && (
            <p className="muted small">
              Score {score ?? '–'}/100 · recent accuracy {Math.round(accuracy(state) * 100)}% · typical speed{' '}
              {rt ? `${(rt / 1000).toFixed(2)}s` : '–'} · next review{' '}
              {new Date(state.card.due).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
            </p>
          )}
        </section>
      ) : (
        <p className="muted small center-text">Tap a note for details.</p>
      )}

      <section className="card">
        <h3>On the staff</h3>
        {staffFor('treble')}
        {staffFor('bass')}
      </section>

      <button className="card badges-link" onClick={onBadges}>
        <span className="badges-link-icon">🏅</span>
        <span>
          <b>Badges</b>
          <br />
          <span className="muted small">
            {earned} of {BADGES.length} collected
          </span>
        </span>
        <span className="link">→</span>
      </button>

      <section className="card">
        <h3>How scoring works</h3>
        <ul className="small">
          <li>
            Each note scores out of 100 from your <b>accuracy</b> and <b>speed</b>. Always right and typically under 0.8s scores 100.
            Right but slow sits around 30. Guessing fast but often wrong scores low.
          </li>
          <li>
            Your <b>rank</b> comes from the average across all {ITEMS.length} notes (ones you haven't started count as 0), so it climbs
            as you learn more notes and get quicker at them. There are {RANKS.length} ranks, up to {RANKS[RANKS.length - 1].name}.
          </li>
          <li>
            <b>Automatic</b> (typically under 0.9s and 90%+ accurate) is the real goal: you read the note without working it out.
          </li>
        </ul>
        <p className="muted small">
          {sessions} session{sessions === 1 ? '' : 's'} · {streak(profile, new Date())}-day streak · sprint best {profile.sprintBest}
        </p>
      </section>
    </div>
  );
}
