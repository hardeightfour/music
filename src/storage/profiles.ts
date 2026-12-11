// Profiles and persistence. Everything lives in this device's localStorage;
// a profile can be exported to a file and imported on another device.
import { type ItemState, reviveCard } from '../learning/progress';

export type AnswerMode = 'letters' | 'piano';

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  answerMode: AnswerMode;
  sound: boolean;
  /** Light, dark, or follow the device (missing = follow the device). */
  theme?: Theme;
  /** Letter names on the piano keys (missing on older profiles = on). */
  keyLabels?: boolean;
}

export interface SessionRecord {
  at: string;
  kind: 'session' | 'sprint';
  trials: number;
  correct: number;
  medianRt?: number;
  sprintScore?: number;
  newItems?: string[];
}

export interface Profile {
  id: string;
  name: string;
  colour: string;
  createdAt: string;
  settings: Settings;
  items: Record<string, ItemState>;
  history: SessionRecord[];
  sprintBest: number;
  /** Local dates (YYYY-MM-DD) on which a session or sprint was done. */
  practiceDays: string[];
  /** Badge id → when it was earned (missing on older profiles). */
  badges?: Record<string, string>;
}

interface AppData {
  version: 1;
  profiles: Profile[];
  activeProfileId?: string;
}

const KEY = 'sight-reading-trainer.v1';
const HISTORY_LIMIT = 300;

export const PROFILE_COLOURS = ['#3b6fd8', '#d8573b', '#2f9e6b', '#9b4fd1', '#d19b2b', '#2b9fbf'];

function revive(profile: Profile): Profile {
  const items: Record<string, ItemState> = {};
  for (const [id, s] of Object.entries(profile.items)) items[id] = { ...s, card: reviveCard(s.card) };
  return { ...profile, items };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw) as AppData;
      return { ...data, profiles: data.profiles.map(revive) };
    }
  } catch {
    // Corrupt or unavailable storage: start fresh rather than crash.
  }
  return { version: 1, profiles: [] };
}

export function saveData(data: AppData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

/** Ask the browser not to evict our data (matters most on iOS). */
export function requestPersistentStorage(): void {
  navigator.storage?.persist?.().catch(() => undefined);
}

export function createProfile(name: string, colour: string): Profile {
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    colour,
    createdAt: new Date().toISOString(),
    settings: { answerMode: 'letters', sound: true, keyLabels: true },
    items: {},
    history: [],
    sprintBest: 0,
    practiceDays: [],
  };
}

export function localDateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addHistory(profile: Profile, record: SessionRecord, now: Date): Profile {
  const day = localDateKey(now);
  return {
    ...profile,
    history: [...profile.history, record].slice(-HISTORY_LIMIT),
    practiceDays: profile.practiceDays.includes(day) ? profile.practiceDays : [...profile.practiceDays, day],
  };
}

/** Consecutive days practised, counting back from today (or yesterday, if today isn't done yet). */
export function streak(profile: Profile, now: Date): number {
  const days = new Set(profile.practiceDays);
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (days.has(localDateKey(cursor))) {
    n++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

export function practisedToday(profile: Profile, now: Date): boolean {
  return profile.practiceDays.includes(localDateKey(now));
}

export function exportProfile(profile: Profile): string {
  return JSON.stringify({ format: 'sight-reading-trainer-profile', version: 1, profile }, null, 2);
}

export function parseImportedProfile(text: string): Profile {
  const parsed = JSON.parse(text);
  if (parsed?.format !== 'sight-reading-trainer-profile' || !parsed.profile?.id) {
    throw new Error("That file isn't a profile exported from this app.");
  }
  return revive(parsed.profile as Profile);
}
