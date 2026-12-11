import { TIERS, TIER_LABEL, tierOf } from '../learning/progress';
import { SPRINT_MIN_ITEMS, dueIds, introducedIds, newItemCount } from '../learning/session';
import { ITEMS } from '../music/items';
import { type Profile, practisedToday, streak } from '../storage/profiles';
import { Avatar } from './ProfilePicker';

interface Props {
  profile: Profile;
  onStart: () => void;
  onSprint: () => void;
  onProgress: () => void;
  onSettings: () => void;
  onSwitch: () => void;
}

export function Home({ profile, onStart, onSprint, onProgress, onSettings, onSwitch }: Props) {
  const now = new Date();
  const due = dueIds(profile, now).length;
  const fresh = Math.min(newItemCount(profile, due, now), ITEMS.length - introducedIds(profile).length);
  const done = practisedToday(profile, now);
  const days = streak(profile, now);
  const counts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<string, number>;
  for (const item of ITEMS) counts[tierOf(profile.items[item.id])]++;
  const canSprint = introducedIds(profile).length >= SPRINT_MIN_ITEMS;

  return (
    <div className="screen home">
      <header className="home-header">
        <button className="profile-chip" onClick={onSwitch} aria-label="Switch profile">
          <Avatar profile={profile} />
          <span>{profile.name}</span>
        </button>
        <div className="streak" title="Days in a row">
          🔥 {days}
        </div>
      </header>

      <section className="card today">
        <h2>{done ? 'Done for today ✓' : "Today's session"}</h2>
        <p className="muted">
          {introducedIds(profile).length === 0
            ? 'Start with the landmark notes everything else is read from.'
            : [
                due ? `${due} to review` : 'nothing due for review',
                fresh ? `${fresh} new note${fresh > 1 ? 's' : ''}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
        </p>
        <button className={`btn ${done ? 'secondary' : 'primary'} wide`} onClick={onStart}>
          {done ? 'Practise a bit more' : 'Start (about 5 minutes)'}
        </button>
        <button className="btn secondary wide" onClick={onSprint} disabled={!canSprint}>
          60-second sprint{profile.sprintBest ? ` · best ${profile.sprintBest}` : ''}
        </button>
      </section>

      <section className="card" onClick={onProgress} role="button" tabIndex={0}>
        <h3>Your notes</h3>
        <div className="tier-bar" aria-hidden>
          {TIERS.map((t) => (counts[t] ? <div key={t} className={`tier-seg ${t}`} style={{ flex: counts[t] }} /> : null))}
        </div>
        <div className="tier-legend">
          {TIERS.map((t) => (
            <span key={t}>
              <i className={`dot ${t}`} /> {TIER_LABEL[t]} {counts[t]}
            </span>
          ))}
        </div>
        <div className="link">See the note map →</div>
      </section>

      <button className="btn ghost" onClick={onSettings}>
        Settings
      </button>
    </div>
  );
}
