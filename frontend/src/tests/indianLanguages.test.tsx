// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { I18nProvider } from '../i18n/DomTranslationObserver';
import { INDIAN_LANGUAGES, getIndianLanguageMeta } from '../i18n/indianLanguages';
import { loadLocaleDictionary } from '../i18n/localeLoader';
import { translateUiString } from '../i18n/translator';
import { REQUIRED_CORE_KEYS } from '../i18n/types';
import { WebsiteSettingsPanel } from '../components/settings/WebsiteSettingsPanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const createStorageMock = (): Storage => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
};

describe('InfraPulse All-India Multilingual Architecture (22 Scheduled Languages + English)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
    document.documentElement.removeAttribute('data-language');
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    document.body.innerHTML = '';
  });

  it('registers English + all 22 Constitutional Eighth Schedule languages of India without duplicates', () => {
    expect(INDIAN_LANGUAGES.length).toBe(23);
    const codes = new Set(INDIAN_LANGUAGES.map((l) => l.code));
    expect(codes.size).toBe(23);

    const eighthSchedule = INDIAN_LANGUAGES.filter((l) => l.schedule === 'Eighth Schedule');
    expect(eighthSchedule.length).toBe(22);

    expect(getIndianLanguageMeta('ur').dir).toBe('rtl');
    expect(getIndianLanguageMeta('ks').dir).toBe('rtl');
    expect(getIndianLanguageMeta('hi').dir).toBe('ltr');
    expect(getIndianLanguageMeta('te').nativeName).toBe('తెలుగు');
    expect(getIndianLanguageMeta('unknown-code').code).toBe('en');
  });

  it('provides non-empty core UI translations for all 22 Indian Scheduled Languages', async () => {
    const nonEnglish = INDIAN_LANGUAGES.filter((l) => l.code !== 'en');
    expect(nonEnglish.length).toBe(22);

    const missingReport: string[] = [];

    for (const lang of nonEnglish) {
      const dict = await loadLocaleDictionary(lang.code);
      for (const key of REQUIRED_CORE_KEYS) {
        if (!dict[key] || dict[key].trim().length === 0) {
          missingReport.push(`${lang.code}:${key}`);
        }
      }
    }

    expect(missingReport).toEqual([]);
  });

  it('translates patterns, composite labels, and preserves IDs/emails cleanly', async () => {
    const teDict = await loadLocaleDictionary('te');

    expect(translateUiString('  Dashboard ', 'te', teDict)).toBe('  డాష్‌బోర్డ్ ');
    expect(translateUiString('8 Projects', 'te', teDict)).toContain('8');
    expect(translateUiString('8 Projects', 'te', teDict)).not.toBe('8 Projects');
    expect(translateUiString('17 Total', 'te', teDict)).not.toBe('17 Total');
    expect(translateUiString('PRJ-CHE-101', 'te', teDict)).toBe('PRJ-CHE-101');
    expect(translateUiString('INF-WRK-2026-000001', 'te', teDict)).toBe('INF-WRK-2026-000001');
    expect(translateUiString('admin@infrapulse.gov.in', 'te', teDict)).toBe('admin@infrapulse.gov.in');
    expect(translateUiString('33.3%', 'te', teDict)).toBe('33.3%');
  });

  it('switches language live inside WebsiteSettingsPanel, updates DOM & RTL, and restores English on reset', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <MemoryRouter>
            <ThemeProvider>
              <I18nProvider>
                <div data-testid="probe-heading">Infrastructure Operations Overview</div>
                <WebsiteSettingsPanel mode="internal" />
              </I18nProvider>
            </ThemeProvider>
          </MemoryRouter>
        </MotionConfig>
      );
    });

    const langNav = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Language & Localization')
    );
    expect(langNav).toBeTruthy();

    act(() => {
      langNav?.click();
    });

    const teBtn = container.querySelector('button[aria-label="Select Telugu (తెలుగు)"]') as HTMLButtonElement | null;
    expect(teBtn).toBeTruthy();

    await act(async () => {
      teBtn?.click();
      await loadLocaleDictionary('te');
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(document.documentElement.getAttribute('lang')).toBe('te-IN');
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    expect(document.documentElement.getAttribute('data-language')).toBe('te');
    expect(localStorage.getItem('infrapulse-site-settings')).toContain('"language":"te"');

    const probe = container.querySelector('[data-testid="probe-heading"]');
    expect(probe?.textContent).toBe('మౌలిక సదుపాయాల కార్యకలాపాల అవలోకనం');

    // Verify RTL orientation activates cleanly for Urdu
    const urBtn = container.querySelector('button[aria-label="Select Urdu (اردو)"]') as HTMLButtonElement | null;
    expect(urBtn).toBeTruthy();

    await act(async () => {
      urBtn?.click();
      await loadLocaleDictionary('ur');
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(document.documentElement.getAttribute('lang')).toBe('ur-IN');
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(probe?.textContent).toBe('انفراسٹرکچر آپریشنز کا جائزہ');

    // Reset back to default English via System section
    const buttonsAfterUr = Array.from(container.querySelectorAll('button'));
    const sysBtn = buttonsAfterUr[buttonsAfterUr.length - 1]; // Preferences & Reset (Wait: search carefully or reset by English source match!)
    const resetNav = buttonsAfterUr.find((b) => b.getAttribute('type') === 'button' && (b.textContent?.includes('ترجیحات') || b.textContent?.includes('Preferences')));
    expect(resetNav || sysBtn).toBeTruthy();
    act(() => {
      resetNav?.click();
    });

    const resetTrigger = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('ڈیفالٹ') || b.textContent?.includes('Reset to Defaults')
    );
    expect(resetTrigger).toBeTruthy();
    act(() => {
      resetTrigger?.click();
    });

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm Reset') || b.textContent?.includes('Reset')
    );
    await act(async () => {
      confirmBtn?.click();
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(document.documentElement.getAttribute('lang')).toBe('en-IN');
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    expect(probe?.textContent).toBe('Infrastructure Operations Overview');
  });
});
