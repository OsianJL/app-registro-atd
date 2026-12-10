import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { Icon } from './Icon';
import { readThemePreference, resolveTheme, saveThemePreference } from './theme';
import type { Theme } from './theme';

const darkColorScheme = '(prefers-color-scheme: dark)';

function prefersDarkColorScheme(): boolean {
  return window.matchMedia(darkColorScheme).matches;
}

function subscribeToColorScheme(onChange: () => void): () => void {
  const media = window.matchMedia(darkColorScheme);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function ThemeToggle() {
  const [preference, setPreference] = useState(readThemePreference);
  const prefersDark = useSyncExternalStore(subscribeToColorScheme, prefersDarkColorScheme);
  const theme = resolveTheme(preference, prefersDark);
  const dark = theme === 'dark';

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggleTheme() {
    const nextTheme: Theme = dark ? 'light' : 'dark';
    setPreference(nextTheme);
    saveThemePreference(nextTheme);
  }

  return (
    <button className="theme-toggle" type="button" aria-pressed={dark} onClick={toggleTheme}>
      <Icon name={dark ? 'moon' : 'sun'} />
      <span>Modo oscuro</span>
    </button>
  );
}
