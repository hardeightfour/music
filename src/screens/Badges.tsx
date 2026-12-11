import { BADGES } from '../learning/badges';
import type { Profile } from '../storage/profiles';

interface Props {
  profile: Profile;
  onBack: () => void;
}

/** The badge shelf: earned badges in colour with the date, the rest show how to earn them. */
export function Badges({ profile, onBack }: Props) {
  const have = profile.badges ?? {};
  const count = BADGES.filter((b) => have[b.id]).length;
  // Earned first (newest first), then the ones still to collect in their usual order.
  const ordered = [
    ...BADGES.filter((b) => have[b.id]).sort((a, b) => have[b.id].localeCompare(have[a.id])),
    ...BADGES.filter((b) => !have[b.id]),
  ];

  return (
    <div className="screen badges-screen">
      <div className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          ←
        </button>
        <h2>Badges</h2>
        <span className="badge-count">
          {count}/{BADGES.length}
        </span>
      </div>
      <div className="rank-bar badge-progress" aria-hidden>
        <div className="rank-fill" style={{ width: `${(count / BADGES.length) * 100}%` }} />
      </div>
      <div className="badge-grid">
        {ordered.map((b) => {
          const when = have[b.id];
          return (
            <div key={b.id} className={`badge${when ? ' earned' : ' locked'}`}>
              <div className="badge-icon" aria-hidden>
                {b.icon}
              </div>
              <div className="badge-name">{b.name}</div>
              <div className="badge-how">
                {when ? new Date(when).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : b.how}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
