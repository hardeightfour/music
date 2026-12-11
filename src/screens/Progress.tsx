import { useState } from 'react';
import { Staff } from '../components/Staff';
import { TIERS, TIER_LABEL, accuracy, tierOf, typicalRt } from '../learning/progress';
import { ITEMS, ITEMS_BY_ID, hintFor } from '../music/items';
import type { Clef } from '../music/notes';
import { type Profile, streak } from '../storage/profiles';

interface Props {
  profile: Profile;
  onBack: () => void;
}

/** Every note in range on its staff, coloured by mastery tier. Tap one for details. */
export function Progress({ profile, onBack }: Props) {
  const [selected, setSelected] = useState<string>();
  const sessions = profile.history.filter((h) => h.kind === 'session').length;

  const staffFor = (clef: Clef) => (
    <Staff
      clef={clef}
      className="staff staff-map"
      noteSpacing={22}
      title={`${clef} clef note map`}
      notes={ITEMS.filter((i) => i.clef === clef).map((i) => {
        const tier = tierOf(profile.items[i.id]);
        return {
          position: i.position,
          colour: `var(--tier-${tier})`,
          label: i.pitch.letter,
          labelColour: selected === i.id ? 'var(--accent)' : undefined,
          onClick: () => setSelected(i.id),
          ariaLabel: `${i.pitch.letter} ${clef}: ${TIER_LABEL[tier]}`,
        };
      })}
    />
  );

  const sel = selected ? ITEMS_BY_ID[selected] : undefined;
  const state = selected ? profile.items[selected] : undefined;
  const rt = state ? typicalRt(state) : undefined;

  return (
    <div className="screen progress-screen">
      <div className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          ←
        </button>
        <h2>Note map</h2>
      </div>
      <div className="tier-legend">
        {TIERS.map((t) => (
          <span key={t}>
            <i className={`dot ${t}`} /> {TIER_LABEL[t]}
          </span>
        ))}
      </div>
      {staffFor('treble')}
      {staffFor('bass')}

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
              Recent accuracy {Math.round(accuracy(state) * 100)}% · typical speed {rt ? `${(rt / 1000).toFixed(2)}s` : '–'} · next
              review {new Date(state.card.due).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
            </p>
          )}
        </section>
      ) : (
        <p className="muted small center-text">Tap a note for details.</p>
      )}

      <section className="card">
        <h3>How tiers work</h3>
        <ul className="small">
          <li>
            <b>Learning</b>: still shaky, or not yet recalled on two separate days.
          </li>
          <li>
            <b>Learned</b>: reliable, but you're still working it out.
          </li>
          <li>
            <b>Fluent</b>: typically under 1.6 seconds.
          </li>
          <li>
            <b>Automatic</b>: typically under 0.9 seconds, 90%+ accurate. This is the goal: no conscious working out.
          </li>
        </ul>
        <p className="muted small">
          {sessions} session{sessions === 1 ? '' : 's'} · {streak(profile, new Date())}-day streak · sprint best {profile.sprintBest}
        </p>
      </section>
    </div>
  );
}
