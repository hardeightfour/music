import type { Theme } from './storage/profiles';

const KEY = 'sight-reading-trainer.theme';

/**
 * Light or dark. 'system' follows the device setting. The last choice is kept
 * on the device too, so the app opens in it before any profile is loaded.
 */
export function applyTheme(theme: Theme = 'system'): void {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage full or blocked: the theme still applies for this visit.
  }
}

export function applySavedTheme(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Ignore: fall back to the device setting.
  }
  applyTheme(saved === 'light' || saved === 'dark' ? saved : 'system');
}
