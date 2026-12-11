import { playPitch } from '../audio/piano';
import { type KeyboardOctaves, type NoteItem, hintFor, landmarkFor, nearestLandmark } from '../music/items';
import { middleCRelation, pitchName, staffPosition } from '../music/notes';
import type { Settings } from '../storage/profiles';
import { Piano } from './AnswerPad';
import { Staff } from './Staff';

interface Props {
  item: NoteItem;
  settings: Settings;
  octaves?: KeyboardOctaves;
  onContinue: () => void;
}

/** Introduces a new note, shown next to the landmark it's read from. */
export function Intro({ item, settings, octaves = 1, onContinue }: Props) {
  const lm = landmarkFor(item);
  const { landmark } = nearestLandmark(item);
  const notes = lm
    ? [{ position: item.position, colour: 'var(--accent)' }]
    : [
        { position: staffPosition(landmark.pitch, item.clef), ghost: true, label: landmark.pitch.letter },
        { position: item.position, colour: 'var(--accent)', label: item.pitch.letter },
      ];
  const play = () => playPitch(item.pitch);

  // Two columns in landscape (visuals left, words right). In portrait the
  // columns dissolve (display: contents) and CSS order stacks everything.
  return (
    <div className="intro">
      <div className="intro-col intro-visual">
        <Staff clef={item.clef} notes={notes} noteSpacing={44} className="staff staff-trial o-staff" />
        {settings.answerMode === 'piano' && (
          <Piano clef={item.clef} octaves={octaves} keyStates={{ [pitchName(item.pitch)]: 'reveal' }} labels={settings.keyLabels !== false} className="piano-mini o-piano" />
        )}
      </div>
      <div className="intro-col intro-words">
        <div className="intro-badge o-badge">{lm ? 'New landmark' : 'New note'}</div>
        <h2 className="o-title">
          {item.pitch.letter} <span className="muted">in the {item.clef} clef</span>
        </h2>
        <p className="intro-hint o-hint">{hintFor(item)}</p>
        {!lm && <p className="muted small o-hint">Grey: {landmark.name}, the landmark this note is read from.</p>}
        {settings.answerMode === 'piano' && (
          <p className="small o-keys">
            On the keyboard: {pitchName(item.pitch)}, {middleCRelation(item.pitch)}.
          </p>
        )}
        <div className="row o-buttons">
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
    </div>
  );
}
