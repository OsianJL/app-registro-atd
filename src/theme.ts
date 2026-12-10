export type Theme = 'light' | 'dark';

const storageKey = 'atd-theme';

export function resolveTheme(preference: Theme | null, prefersDark: boolean): Theme {
  return preference ?? (prefersDark ? 'dark' : 'light');
}

export function readThemePreference(): Theme | null {
  try {
    const value = window.localStorage.getItem(storageKey);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function saveThemePreference(theme: Theme): void {
  try {
    window.localStorage.setItem(storageKey, theme);
  } catch {
    // The theme can still change while storage is unavailable.
  }
}
