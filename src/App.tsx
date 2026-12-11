import { useEffect, useState } from 'react';
import { unlockAudio } from './audio/piano';
import { Home } from './screens/Home';
import { Progress } from './screens/Progress';
import { ProfilePicker } from './screens/ProfilePicker';
import { Session } from './screens/Session';
import { Settings } from './screens/Settings';
import { Sprint } from './screens/Sprint';
import { type Profile, addHistory, loadData, requestPersistentStorage, saveData } from './storage/profiles';

type Screen = 'profiles' | 'home' | 'session' | 'sprint' | 'progress' | 'settings';

export function App() {
  const [data, setData] = useState(loadData);
  const [screen, setScreen] = useState<Screen>(() => (data.activeProfileId ? 'home' : 'profiles'));
  // Snapshot handed to a session/sprint when it starts, so saves don't restart it.
  const [snapshot, setSnapshot] = useState<Profile>();

  const profile = data.profiles.find((p) => p.id === data.activeProfileId);

  useEffect(() => saveData(data), [data]);
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const updateProfile = (p: Profile) => setData((d) => ({ ...d, profiles: d.profiles.map((x) => (x.id === p.id ? p : x)) }));

  const select = (id: string) => {
    requestPersistentStorage();
    setData((d) => ({ ...d, activeProfileId: id }));
    setScreen('home');
  };

  if (!profile || screen === 'profiles') {
    return (
      <ProfilePicker
        profiles={data.profiles}
        onSelect={select}
        onCreate={(p) => {
          setData((d) => ({ ...d, profiles: [...d.profiles, p] }));
          select(p.id);
        }}
        onImport={(p) => {
          setData((d) => ({ ...d, profiles: [...d.profiles.filter((x) => x.id !== p.id), p] }));
          select(p.id);
        }}
      />
    );
  }

  switch (screen) {
    case 'session':
      return <Session profile={snapshot ?? profile} onSave={updateProfile} onExit={() => setScreen('home')} />;
    case 'sprint':
      return (
        <Sprint
          profile={snapshot ?? profile}
          onQuit={() => setScreen('home')}
          onFinish={({ profile: p, record }) => {
            if (record.trials > 0) updateProfile(addHistory(p, record, new Date()));
            setScreen('home');
          }}
        />
      );
    case 'progress':
      return <Progress profile={profile} onBack={() => setScreen('home')} />;
    case 'settings':
      return (
        <Settings
          profile={profile}
          onChange={updateProfile}
          onBack={() => setScreen('home')}
          onDelete={() => {
            setData((d) => ({ ...d, profiles: d.profiles.filter((x) => x.id !== profile.id), activeProfileId: undefined }));
            setScreen('profiles');
          }}
        />
      );
    default:
      return (
        <Home
          profile={profile}
          onStart={() => {
            setSnapshot(profile);
            setScreen('session');
          }}
          onSprint={() => {
            setSnapshot(profile);
            setScreen('sprint');
          }}
          onProgress={() => setScreen('progress')}
          onSettings={() => setScreen('settings')}
          onSwitch={() => setScreen('profiles')}
        />
      );
  }
}
