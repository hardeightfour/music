import { heatHue, overallScore, proficiency, rankFor } from '../learning/proficiency';
import { typicalRt } from '../learning/progress';
import { ITEMS } from '../music/items';
import type { Clef } from '../music/notes';
import type { Profile } from '../storage/profiles';

interface HeatMapProps {
  profile: Profile;
  selected?: string;
  onSelect?: (itemId: string) => void;
  /** Compact: small squares only, no letters or times (for the home screen). */
  compact?: boolean;
}

/**
 * Every note in both clefs, low to high, coloured by proficiency: red for slow
 * or shaky, through amber, to green for fast and accurate. Grey = not started.
 */
export function HeatMap({ profile, selected, onSelect, compact }: HeatMapProps) {
  const row = (clef: Clef) => (
    <div className="heat-row">
      <div className="heat-row-label">{clef === 'treble' ? 'Treble' : 'Bass'}</div>
      <div className="heat-cells">
        {ITEMS.filter((i) => i.clef === clef).map((i) => {
          const state = profile.items[i.id];
          const score = proficiency(state);
          const rt = state ? typicalRt(state) : undefined;
          const style = score === undefined ? undefined : ({ '--h': heatHue(score) } as React.CSSProperties);
          const label = `${i.pitch.letter}${i.pitch.octave} ${clef}: ${score === undefined ? 'not started' : `${score} out of 100`}`;
          return (
            <button
              key={i.id}
              className={`heat-cell${score === undefined ? ' empty' : ''}${selected === i.id ? ' selected' : ''}`}
              style={style}
              onClick={onSelect ? () => onSelect(i.id) : undefined}
              disabled={!onSelect}
              aria-label={label}
              title={label}
            >
              {!compact && (
                <>
                  <span className="heat-letter">
                    {i.pitch.letter}
                    <sub>{i.pitch.octave}</sub>
                  </span>
                  <span className="heat-time">{rt ? (rt / 1000).toFixed(1) : '–'}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={`heatmap${compact ? ' compact' : ''}`}>
      {row('treble')}
      {row('bass')}
      {!compact && (
        <div className="heat-legend" aria-hidden>
          <span>Slow or shaky</span>
          <i className="heat-gradient" />
          <span>Fast &amp; accurate</span>
        </div>
      )}
    </div>
  );
}

/** Current rank, overall score and the bar to the next rank. */
export function RankCard({ profile, small }: { profile: Profile; small?: boolean }) {
  const score = overallScore(profile);
  const { rank, next, progress } = rankFor(score);
  return (
    <div className={`rank${small ? ' small' : ''}`}>
      <div className="rank-icon" aria-hidden>
        {rank.icon}
      </div>
      <div className="rank-body">
        <div className="rank-name">
          {rank.name} <span className="rank-level">Level {rank.level}</span>
        </div>
        <div className="rank-bar">
          <div className="rank-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <div className="rank-next">
          {next ? `Overall ${Math.round(score)} · ${next.name} at ${next.min}` : `Overall ${Math.round(score)} · top rank!`}
        </div>
      </div>
    </div>
  );
}
