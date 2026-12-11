import { useState } from 'react';
import { type AnswerMode, type Profile, exportProfile, localDateKey } from '../storage/profiles';

interface Props {
  profile: Profile;
  onChange: (profile: Profile) => void;
  onDelete: () => void;
  onBack: () => void;
}

export function Settings({ profile, onChange, onDelete, onBack }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<Profile['settings']>) => onChange({ ...profile, settings: { ...profile.settings, ...patch } });

  const download = () => {
    const blob = new Blob([exportProfile(profile)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.name.replace(/[^\w-]+/g, '_')}-sight-reading-${localDateKey(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const modes: { mode: AnswerMode; label: string; note: string }[] = [
    { mode: 'letters', label: 'Letter buttons', note: 'C D E F G A B. On a laptop you can type the letter.' },
    {
      mode: 'piano',
      label: 'Piano keys',
      note: 'Tap the exact key, in the right octave (treble C4–C6, bass C2–C4). Best with the phone sideways.',
    },
  ];

  return (
    <div className="screen settings">
      <div className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          ←
        </button>
        <h2>Settings · {profile.name}</h2>
      </div>

      <section className="card">
        <h3>Answer with</h3>
        {modes.map((m) => (
          <label key={m.mode} className="option">
            <input type="radio" name="mode" checked={profile.settings.answerMode === m.mode} onChange={() => set({ answerMode: m.mode })} />
            <span>
              <b>{m.label}</b>
              <br />
              <span className="muted small">{m.note}</span>
            </span>
          </label>
        ))}
      </section>

      {profile.settings.answerMode === 'piano' && (
        <section className="card">
          <label className="option">
            <input type="checkbox" checked={profile.settings.keyLabels !== false} onChange={(e) => set({ keyLabels: e.target.checked })} />
            <span>
              <b>Letter names on the keys</b>
              <br />
              <span className="muted small">Turn off once you know the keyboard. The Cs stay labelled, and middle C keeps its dot.</span>
            </span>
          </label>
        </section>
      )}

      <section className="card">
        <label className="option">
          <input type="checkbox" checked={profile.settings.sound} onChange={(e) => set({ sound: e.target.checked })} />
          <span>
            <b>Play the note</b>
            <br />
            <span className="muted small">Hearing each note links sight and sound.</span>
          </span>
        </label>
      </section>

      <section className="card">
        <h3>Move to another device</h3>
        <p className="muted small">
          Progress is saved on this device only. To carry on elsewhere (say, phone to laptop), export here, then use "Import a
          profile" on the other device's profile screen. Importing replaces that device's copy of this profile.
        </p>
        <button className="btn secondary" onClick={download}>
          Export {profile.name}'s progress
        </button>
      </section>

      <section className="card danger">
        {confirmDelete ? (
          <>
            <p>Delete {profile.name} and all their progress on this device? This can't be undone.</p>
            <div className="row">
              <button className="btn secondary" onClick={() => setConfirmDelete(false)}>
                Keep
              </button>
              <button className="btn danger" onClick={onDelete}>
                Delete
              </button>
            </div>
          </>
        ) : (
          <button className="btn ghost danger-text" onClick={() => setConfirmDelete(true)}>
            Delete this profile
          </button>
        )}
      </section>
    </div>
  );
}
