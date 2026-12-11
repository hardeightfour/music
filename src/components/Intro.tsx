import { playPitch } from '../audio/piano';
import { type NoteItem, hintFor, landmarkFor, nearestLandmark } from '../music/items';
import { staffPosition } from '../music/notes';
import type { Settings } from '../storage/profiles';
import { Staff } from './Staff';

interface Props {
  item: NoteItem;
  settings: Settings;
  onContinue: () => void;
}

/** Introduces a new note, shown next to the landmark it's read from. */
export function Intro({ item, settings, onContinue }: Props) {
  const lm = landmarkFor(item);
  const { landmark } = nearestLandmark(item);
  const notes = lm
    ? [{ position: item.position, colour: 'var(--accent)' }]
    : [
        { position: staffPosition(landmark.pitch, item.clef), ghost: true, label: landmark.pitch.letter },
        { position: item.position, colour: 'var(--accent)', label: item.pitch.letter },
      ];
  const play = () => playPitch(item.pitch);

  return (
    <div className="intro">
      <div className="intro-badge">{lm ? 'New landmark' : 'New note'}</div>
      <h2>
        {item.pitch.letter} <span className="muted">in the {item.clef} clef</span>
      </h2>
      <Staff clef={item.clef} notes={notes} noteSpacing={44} className="staff staff-trial" />
      <p className="intro-hint">{hintFor(item)}</p>
      {!lm && <p className="muted small">Grey: {landmark.name}, the landmark this note is read from.</p>}
      <div className="row">
        {settings.sound && (
          <button className="btn secondary" onClick={play}>
            ▶ Hear it
          </button>
        )}
        <button className="btn primary" onClick={onContinue} autoFocus>
          Got it, test me
        </button>
      </div>
    </div>
  );
}
