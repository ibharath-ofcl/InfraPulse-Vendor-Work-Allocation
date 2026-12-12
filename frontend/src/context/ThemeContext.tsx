import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type GlassMode = 'clear' | 'balanced' | 'tinted';

export const DEFAULT_GLASS_TINT = 42;
const STORAGE_KEY = 'color-scheme';
const GLASS_STORAGE_KEY = 'liquid-glass-tint';

export const clampGlassTint = (value: number): number => {
  if (!Number.isFinite(value)) return DEFAULT_GLASS_TINT;
  return Math.max(0, Math.min(100, Math.round(value)));
};

export const resolveGlassMode = (tint: number): GlassMode => {
  const safe = clampGlassTint(tint);
  if (safe <= 22) return 'clear';
  if (safe >= 72) return 'tinted';
  return 'balanced';
};

export const computeGlassCssTokens = (tint: number): Record<string, string> => {
  const clamped = clampGlassTint(tint);
  const t = clamped / 100;
  return {
    '--glass-tint': t.toFixed(3),
    '--glass-panel-alpha-light': (0.28 + t * 0.64).toFixed(3),
    '--glass-panel-alpha-dark': (0.24 + t * 0.66).toFixed(3),
    '--glass-workspace-top-light': (0.14 + t * 0.72).toFixed(3),
    '--glass-workspace-bot-light': (0.05 + t * 0.71).toFixed(3),
    '--glass-workspace-top-dark': (0.14 + t * 0.68).toFixed(3),
    '--glass-workspace-bot-dark': (0.05 + t * 0.67).toFixed(3),
    '--glass-card-alpha-light': (0.46 + t * 0.46).toFixed(3),
    '--glass-card-alpha-dark': (0.36 + t * 0.50).toFixed(3),
    '--glass-blur': `${Math.round(12 + t * 22)}px`,
    '--glass-panel-blur': `${Math.round(16 + t * 20)}px`,
    '--glass-border-alpha-light': (0.86 - t * 0.16).toFixed(3),
    '--glass-border-alpha-dark': (0.26 - t * 0.08).toFixed(3),
    '--glass-glaze-alpha-light': (0.08 + t * 0.34).toFixed(3),
    '--glass-glaze-alpha-dark': (0.28 + t * 0.40).toFixed(3),
  };
};

interface ThemeContextValue {
  /** User preference: follow OS ('system'), or pin 'light' / 'dark' */
  preference: ThemePreference;
  /** Resolved active appearance rendered right now */
  resolvedTheme: ResolvedTheme;
  /** Current OS system preference */
  systemTheme: ResolvedTheme;
  /** Set explicit preference ('system' | 'light' | 'dark') */
  setTheme: (next: ThemePreference) => void;
  /** Smart two-state toggle: flips opposite of currently rendered theme, reverting to 'system' when matching OS */
  toggleTheme: () => void;
  /** Liquid Glass clarity level: 0 = pure Clear, 100 = high-frost Tinted */
  glassTint: number;
  /** Active glass preset bucket derived from glassTint */
  glassMode: GlassMode;
  /** Update Liquid Glass clarity / tint percentage (0-100) */
  setGlassTint: (next: number) => void;
}

const getSystemTheme = (): ResolvedTheme => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const readStoredPreference = (): ThemePreference => {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage access errors cleanly
  }
  return 'system';
};

const readStoredGlassTint = (): number => {
  try {
    const val = localStorage.getItem(GLASS_STORAGE_KEY);
    if (val !== null) {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return clampGlassTint(parsed);
    }
  } catch {
    // Ignore storage access errors cleanly
  }
  return DEFAULT_GLASS_TINT;
};

const applyThemeToDom = (preference: ThemePreference, resolved: ResolvedTheme, glassTint: number) => {
  if (typeof document === 'undefined') return;

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', preference === 'system' ? 'light dark' : preference);
  }

  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-preference', preference);
  root.setAttribute('data-glass-mode', resolveGlassMode(glassTint));

  const tokens = computeGlassCssTokens(glassTint);
  for (const [key, val] of Object.entries(tokens)) {
    root.style.setProperty(key, val);
  }
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreference] = useState<ThemePreference>(() => readStoredPreference());
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());
  const [glassTint, setGlassTintState] = useState<number>(() => readStoredGlassTint());

  const resolvedTheme: ResolvedTheme = preference === 'system' ? systemTheme : preference;
  const glassMode: GlassMode = resolveGlassMode(glassTint);

  // Sync DOM attributes, CSS glass properties & <meta name="color-scheme">
  useEffect(() => {
    applyThemeToDom(preference, resolvedTheme, glassTint);
  }, [preference, resolvedTheme, glassTint]);

  // Watch OS system color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };

    if (mql.addEventListener) {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    return undefined;
  }, []);

  // Keep multiple open browser tabs in sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setPreference(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system');
      } else if (e.key === GLASS_STORAGE_KEY && e.newValue !== null) {
        const parsed = Number(e.newValue);
        if (Number.isFinite(parsed)) {
          setGlassTintState(clampGlassTint(parsed));
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setPreference(next);
    try {
      if (next === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Proceed even if storage persistence is blocked
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const target: ResolvedTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    if (target === systemTheme) {
      setTheme('system');
    } else {
      setTheme(target);
    }
  }, [resolvedTheme, systemTheme, setTheme]);

  const setGlassTint = useCallback((next: number) => {
    const clamped = clampGlassTint(next);
    setGlassTintState(clamped);
    try {
      localStorage.setItem(GLASS_STORAGE_KEY, String(clamped));
    } catch {
      // Proceed even if storage persistence is blocked
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        preference,
        resolvedTheme,
        systemTheme,
        setTheme,
        toggleTheme,
        glassTint,
        glassMode,
        setGlassTint,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
};
