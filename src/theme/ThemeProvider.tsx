import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

export type ThemeMode = 'light' | 'dark';
/** `system` follows the OS/browser `prefers-color-scheme` until the user picks. */
export type ThemePreference = ThemeMode | 'system';

/** localStorage key shared with the pre-paint boot script in public/index.html. */
export const THEME_STORAGE_KEY = 'petakerja:theme:v1';

export const THEME_COLORS = {
  light: { background: '#F2EFE6' },
  dark: { background: '#0B1210' },
} as const;

/**
 * Pure initial-theme rule: an explicit stored choice always wins, otherwise
 * follow the browser preference. Anything unexpected falls back to light.
 */
export function resolveThemeMode(
  stored: string | null | undefined,
  prefersDark: boolean,
): ThemeMode {
  if (stored === 'light' || stored === 'dark') return stored;
  return prefersDark ? 'dark' : 'light';
}

export function readStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

/** Keeps <html> (and the mobile browser chrome) in sync with the active mode. */
export function applyThemeToDocument(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.style.colorScheme = mode;
  const themeColor = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (themeColor) {
    themeColor.setAttribute('content', THEME_COLORS[mode].background);
  }
}

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  /** `system` when the user has not explicitly chosen light or dark yet. */
  preference: ThemePreference;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>(
    readStoredThemePreference,
  );
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);
  const mode: ThemeMode =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  // Follow live OS/browser changes while the preference is still `system`.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    let query: MediaQueryList;
    try {
      query = window.matchMedia('(prefers-color-scheme: dark)');
    } catch {
      return;
    }
    const handleChange = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches);
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', handleChange);
      return () => query.removeEventListener('change', handleChange);
    }
    // Older Safari only implements the deprecated listener API.
    query.addListener(handleChange);
    return () => query.removeListener(handleChange);
  }, []);

  // A layout effect applies the theme before paint (the inline boot script
  // already set it for the very first load, so there is no flash).
  useLayoutEffect(() => {
    applyThemeToDocument(mode);
  }, [mode]);

  const setMode = useCallback((next: ThemeMode) => {
    setPreference(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private mode / storage disabled: the choice still applies this session.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setMode(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, isDark: mode === 'dark', preference, setMode, toggleTheme }),
    [mode, preference, setMode, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme() must be used inside <ThemeProvider>.');
  }
  return context;
}
