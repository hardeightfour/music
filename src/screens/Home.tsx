import { HeatMap, RankCard } from '../components/HeatMap';
import { BADGES } from '../learning/badges';
import { TIERS, tierOf } from '../learning/progress';
import { SPRINT_MIN_ITEMS, dueIds, introducedIds, newItemCount } from '../learning/session';
import { ITEMS } from '../music/items';
import { type Profile, practisedToday, streak } from '../storage/profiles';
import { Avatar } from './ProfilePicker';

interface Props {
  profile: Profile;
  onStart: () => void;
  onSprint: () => void;
  onProgress: () => void;
  onBadges: () => void;
  onSettings: () => void;
  onSwitch: () => void;
}

export function Home({ profile, onStart, onSprint, onProgress, onBadges, onSettings, onSwitch }: Props) {
  const now = new Date();
  const due = dueIds(profile, now).length;
  const fresh = Math.min(newItemCount(profile, due, now), ITEMS.length - introducedIds(profile).length);
  const done = practisedToday(profile, now);
  const days = streak(profile, now);
  const counts = Object.fromEntries(TIERS.map((t) => [t, 0])) as Record<string, number>;
  for (const item of ITEMS) counts[tierOf(profile.items[item.id])]++;
  const canSprint = introducedIds(profile).length >= SPRINT_MIN_ITEMS;
  const have = profile.badges ?? {};
  const earned = BADGES.filter((b) => have[b.id]).sort((a, b) => have[b.id].localeCompare(have[a.id]));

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
        <RankCard profile={profile} small />
        <HeatMap profile={profile} compact />
        <div className="muted small home-tiers">
          {counts.automatic} automatic · {counts.fluent} fluent · {ITEMS.length - counts.new} of {ITEMS.length} notes started
        </div>
        <div className="link">See your heat map →</div>
      </section>

      <button className="card badges-link" onClick={onBadges}>
        <span className="badges-link-icon">🏅</span>
        <span className="badges-link-body">
          <b>Badges</b> <span className="muted small">{earned.length} of {BADGES.length}</span>
          <span className="badge-strip" aria-hidden>
            {earned.slice(0, 8).map((b) => (
              <span key={b.id}>{b.icon}</span>
            ))}
          </span>
        </span>
        <span className="link">→</span>
      </button>

      <button className="btn ghost" onClick={onSettings}>
        Settings
      </button>
    </div>
  );
}
