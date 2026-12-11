import { useState } from 'react';
import { rotationStatus } from '../orientation';
import { type AnswerMode, type Profile, type Theme, exportProfile, localDateKey } from '../storage/profiles';

interface Props {
  profile: Profile;
  onChange: (profile: Profile) => void;
  onDelete: () => void;
  onBack: () => void;
}

export function Settings({ profile, onChange, onDelete, onBack }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string>();

  // The app updates itself in the background; this asks for the latest now.
  // If there is a newer version, the page reloads into it automatically.
  const checkForUpdate = async () => {
    setUpdateStatus('Checking…');
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg) {
        setUpdateStatus('Updates are checked each time the app opens.');
        return;
      }
      await reg.update();
      setUpdateStatus(reg.installing || reg.waiting ? 'Update found, reloading…' : "You're on the latest version.");
    } catch {
      setUpdateStatus("Couldn't check right now (are you offline?).");
    }
  };
  const built = new Date(__APP_BUILT__).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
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
      note: 'With the phone sideways (or on a tablet or laptop) you tap the exact key, so the octave counts too. Middle C is where the clefs meet: treble notes use the keys from middle C up, bass notes from middle C down, and the keyboard slides across when the clef changes. One octave each to start, two once you know notes further out. Upright, you get one big octave and just pick the letter.',
    },
  ];

  const themes: { theme: Theme; label: string }[] = [
    { theme: 'system', label: 'Auto' },
    { theme: 'light', label: 'Light' },
    { theme: 'dark', label: 'Dark' },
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
        <h3>Appearance</h3>
        <div className="segmented" role="radiogroup" aria-label="Appearance">
          {themes.map((t) => (
            <label key={t.theme} className={(profile.settings.theme ?? 'system') === t.theme ? 'on' : undefined}>
              <input type="radio" name="theme" checked={(profile.settings.theme ?? 'system') === t.theme} onChange={() => set({ theme: t.theme })} />
              {t.label}
            </label>
          ))}
        </div>
        <p className="muted small">Auto follows your phone's light or dark setting. Each profile keeps its own choice.</p>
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

      <section className="card version">
        <h3>About</h3>
        <p className="small">
          Version <b>{__APP_VERSION__}</b> · build {__APP_COMMIT__} · {built}
        </p>
        <p className="muted small">Screen: {rotationStatus()}</p>
        <button className="btn secondary" onClick={checkForUpdate}>
          Check for updates
        </button>
        {updateStatus && <p className="muted small">{updateStatus}</p>}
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
