import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  DEFAULT_LANGUAGE,
  getIndianLanguageMeta,
  IndianLanguageCode,
  isSupportedIndianLanguage,
} from '../i18n/indianLanguages';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type GlassMode = 'clear' | 'balanced' | 'tinted';
export type InterfaceDensity = 'comfortable' | 'compact';
export type TimeFormatPreference = '12h' | '24h';
export type TimezonePreference = 'LOCAL' | 'UTC';
export type DistanceUnit = 'metric' | 'imperial';

export interface WebsiteSettings {
  density: InterfaceDensity;
  reduceMotion: boolean;
  sidebarDefaultCollapsed: boolean;
  showHeaderSubtitle: boolean;
  showBackgroundWallpaper: boolean;
  timeFormat: TimeFormatPreference;
  timezone: TimezonePreference;
  distanceUnit: DistanceUnit;
  enableOperationalAlerts: boolean;
  enableWorkerTrustBadges: boolean;
  language: IndianLanguageCode;
}

export const DEFAULT_GLASS_TINT = 42;
export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  density: 'comfortable',
  reduceMotion: false,
  sidebarDefaultCollapsed: false,
  showHeaderSubtitle: true,
  showBackgroundWallpaper: true,
  timeFormat: '12h',
  timezone: 'LOCAL',
  distanceUnit: 'metric',
  enableOperationalAlerts: true,
  enableWorkerTrustBadges: true,
  language: DEFAULT_LANGUAGE,
};

const STORAGE_KEY = 'color-scheme';
const GLASS_STORAGE_KEY = 'liquid-glass-tint';
const SETTINGS_STORAGE_KEY = 'infrapulse-site-settings';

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
  const clearness = 1 - t;
  return {
    '--glass-tint': t.toFixed(3),
    '--glass-clearness': clearness.toFixed(3),
    '--glass-panel-alpha-light': (0.52 + t * 0.42).toFixed(3),
    '--glass-panel-alpha-dark': (0.50 + t * 0.42).toFixed(3),
    '--glass-workspace-top-light': (0.42 + t * 0.48).toFixed(3),
    '--glass-workspace-bot-light': (0.16 + t * 0.62).toFixed(3),
    '--glass-workspace-top-dark': (0.42 + t * 0.46).toFixed(3),
    '--glass-workspace-bot-dark': (0.18 + t * 0.58).toFixed(3),
    '--glass-card-alpha-light': (0.68 + t * 0.28).toFixed(3),
    '--glass-card-alpha-dark': (0.62 + t * 0.28).toFixed(3),
    '--glass-blur': `${Math.round(12 + t * 22)}px`,
    '--glass-panel-blur': `${Math.round(18 + t * 18)}px`,
    '--glass-border-alpha-light': (0.90 - t * 0.16).toFixed(3),
    '--glass-border-alpha-dark': (0.28 - t * 0.08).toFixed(3),
    '--glass-glaze-alpha-light': (0.18 + t * 0.28).toFixed(3),
    '--glass-glaze-alpha-dark': (0.36 + t * 0.34).toFixed(3),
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
  /** Extensible persisted website configuration preferences */
  siteSettings: WebsiteSettings;
  /** Merge updates into website preferences */
  updateSiteSettings: (patch: Partial<WebsiteSettings>) => void;
  /** Restore theme, glass clarity, and all website preferences back to defaults */
  resetAllSettings: () => void;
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

const sanitizeWebsiteSettings = (raw: unknown): WebsiteSettings => {
  if (!raw || typeof raw !== 'object') return DEFAULT_WEBSITE_SETTINGS;
  const obj = raw as Partial<WebsiteSettings>;
  return {
    density: obj.density === 'compact' ? 'compact' : 'comfortable',
    reduceMotion: Boolean(obj.reduceMotion),
    sidebarDefaultCollapsed: Boolean(obj.sidebarDefaultCollapsed),
    showHeaderSubtitle: obj.showHeaderSubtitle !== false,
    showBackgroundWallpaper: obj.showBackgroundWallpaper !== false,
    timeFormat: obj.timeFormat === '24h' ? '24h' : '12h',
    timezone: obj.timezone === 'UTC' ? 'UTC' : 'LOCAL',
    distanceUnit: obj.distanceUnit === 'imperial' ? 'imperial' : 'metric',
    enableOperationalAlerts: obj.enableOperationalAlerts !== false,
    enableWorkerTrustBadges: obj.enableWorkerTrustBadges !== false,
    language: isSupportedIndianLanguage(obj.language) ? obj.language : DEFAULT_LANGUAGE,
  };
};

const readStoredWebsiteSettings = (): WebsiteSettings => {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return sanitizeWebsiteSettings(JSON.parse(raw));
    }
  } catch {
    // Fallback cleanly to defaults
  }
  return DEFAULT_WEBSITE_SETTINGS;
};

const applyThemeToDom = (
  preference: ThemePreference,
  resolved: ResolvedTheme,
  glassTint: number,
  siteSettings: WebsiteSettings
) => {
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
  root.setAttribute('data-glass-tint', String(clampGlassTint(glassTint)));
  root.setAttribute('data-density', siteSettings.density);
  root.setAttribute('data-reduce-motion', String(siteSettings.reduceMotion));
  root.setAttribute('data-wallpaper', siteSettings.showBackgroundWallpaper ? 'on' : 'off');

  const langMeta = getIndianLanguageMeta(siteSettings.language);
  root.setAttribute('lang', langMeta.bcp47);
  root.setAttribute('dir', langMeta.dir);
  root.setAttribute('data-language', langMeta.code);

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
  const [siteSettings, setSiteSettings] = useState<WebsiteSettings>(() => readStoredWebsiteSettings());

  const resolvedTheme: ResolvedTheme = preference === 'system' ? systemTheme : preference;
  const glassMode: GlassMode = resolveGlassMode(glassTint);

  // Sync DOM attributes, CSS glass properties & <meta name="color-scheme">
  useEffect(() => {
    applyThemeToDom(preference, resolvedTheme, glassTint, siteSettings);
  }, [preference, resolvedTheme, glassTint, siteSettings]);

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
      } else if (e.key === SETTINGS_STORAGE_KEY) {
        try {
          setSiteSettings(e.newValue ? sanitizeWebsiteSettings(JSON.parse(e.newValue)) : DEFAULT_WEBSITE_SETTINGS);
        } catch {
          setSiteSettings(DEFAULT_WEBSITE_SETTINGS);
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

  const updateSiteSettings = useCallback((patch: Partial<WebsiteSettings>) => {
    setSiteSettings((prev) => {
      const next = sanitizeWebsiteSettings({ ...prev, ...patch });
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Proceed even if storage persistence is blocked
      }
      return next;
    });
  }, []);

  const resetAllSettings = useCallback(() => {
    setPreference('system');
    setGlassTintState(DEFAULT_GLASS_TINT);
    setSiteSettings(DEFAULT_WEBSITE_SETTINGS);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(GLASS_STORAGE_KEY);
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Proceed cleanly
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
        siteSettings,
        updateSiteSettings,
        resetAllSettings,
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
