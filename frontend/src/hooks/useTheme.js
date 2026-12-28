import { useCallback, useEffect, useState } from 'react';
import { THEME } from '../config/uiConfig';

function resolveInitialTheme() {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme;
    if (attr === THEME.light || attr === THEME.dark) return attr;
  }
  try {
    const saved = localStorage.getItem(THEME.storageKey);
    if (saved === THEME.light || saved === THEME.dark) return saved;
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return THEME.defaultTheme;
}

export function useTheme() {
  const [theme, setTheme] = useState(resolveInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME.storageKey, theme);
    } catch {
      // Ignore storage write errors in restricted contexts.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === THEME.dark ? THEME.light : THEME.dark));
  }, []);

  return {
    theme,
    isDark: theme === THEME.dark,
    setTheme,
    toggleTheme,
  };
}
