import { useRef, useState } from 'react';
import { PROFILE_COLOURS, type Profile, createProfile, parseImportedProfile, streak } from '../storage/profiles';

export function Avatar({ profile, size = 32 }: { profile: Profile; size?: number }) {
  return (
    <span className="avatar" style={{ background: profile.colour, width: size, height: size, fontSize: size * 0.45 }} aria-hidden>
      {profile.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

interface Props {
  profiles: Profile[];
  onSelect: (id: string) => void;
  onCreate: (profile: Profile) => void;
  onImport: (profile: Profile) => void;
}

export function ProfilePicker({ profiles, onSelect, onCreate, onImport }: Props) {
  const [adding, setAdding] = useState(profiles.length === 0);
  const [name, setName] = useState('');
  const [colour, setColour] = useState(PROFILE_COLOURS[profiles.length % PROFILE_COLOURS.length]);
  const [error, setError] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(createProfile(name, colour));
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      onImport(parseImportedProfile(await file.text()));
      setError(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    }
  };

  return (
    <div className="screen profiles">
      <h1>Sight-Reading Trainer</h1>
      <p className="muted">Treble and bass clef, little and often.</p>

      {profiles.length > 0 && (
        <>
          <h2>Who's practising?</h2>
          <div className="profile-list">
            {profiles.map((p) => (
              <button key={p.id} className="profile-row" onClick={() => onSelect(p.id)}>
                <Avatar profile={p} size={44} />
                <span className="profile-name">{p.name}</span>
                <span className="muted">🔥 {streak(p, new Date())}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {adding ? (
        <form className="card add-profile" onSubmit={submit}>
          <h3>{profiles.length ? 'Add a profile' : 'Create your profile'}</h3>
          <input
            className="text-input"
            placeholder="Name"
            value={name}
            maxLength={24}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            aria-label="Name"
          />
          <div className="swatches" role="radiogroup" aria-label="Colour">
            {PROFILE_COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === colour}
                aria-label={c}
                className={`swatch${c === colour ? ' on' : ''}`}
                style={{ background: c }}
                onClick={() => setColour(c)}
              />
            ))}
          </div>
          <div className="row">
            {profiles.length > 0 && (
              <button type="button" className="btn secondary" onClick={() => setAdding(false)}>
                Cancel
              </button>
            )}
            <button className="btn primary" type="submit" disabled={!name.trim()}>
              Create
            </button>
          </div>
        </form>
      ) : (
        <button className="btn secondary wide" onClick={() => setAdding(true)}>
          + Add a profile
        </button>
      )}

      <button className="btn ghost" onClick={() => fileInput.current?.click()}>
        Import a profile from another device
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          void importFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <p className="error">{error}</p>}
      <p className="muted small center-text app-version">v{__APP_VERSION__} · {__APP_COMMIT__}</p>
    </div>
  );
}
