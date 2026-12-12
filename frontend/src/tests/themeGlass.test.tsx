// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ThemeProvider,
  clampGlassTint,
  computeGlassCssTokens,
  resolveGlassMode,
} from '../context/ThemeContext';
import { LiquidGlassControl } from '../components/common/LiquidGlassControl';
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

describe('Apple Liquid Glass Clear <-> Tinted Control', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  let storageMock: Storage;

  beforeEach(() => {
    storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
    document.documentElement.removeAttribute('data-glass-mode');
    document.documentElement.style.cssText = '';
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

  const renderControl = (ui: React.ReactElement) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(ui);
    });
    return container;
  };

  it('clamps glass tint values and derives Clear, Balanced, and Tinted modes', () => {
    expect(clampGlassTint(-15)).toBe(0);
    expect(clampGlassTint(142)).toBe(100);
    expect(clampGlassTint(41.6)).toBe(42);

    expect(resolveGlassMode(0)).toBe('clear');
    expect(resolveGlassMode(20)).toBe('clear');
    expect(resolveGlassMode(42)).toBe('balanced');
    expect(resolveGlassMode(72)).toBe('tinted');
    expect(resolveGlassMode(100)).toBe('tinted');
  });

  it('computes monotonically higher opacity and blur from Clear (0) to Tinted (100)', () => {
    const clearTokens = computeGlassCssTokens(0);
    const tintedTokens = computeGlassCssTokens(100);

    expect(Number(clearTokens['--glass-card-alpha-light'])).toBeLessThan(
      Number(tintedTokens['--glass-card-alpha-light'])
    );
    expect(Number(clearTokens['--glass-panel-alpha-dark'])).toBeLessThan(
      Number(tintedTokens['--glass-panel-alpha-dark'])
    );
    expect(parseInt(clearTokens['--glass-blur'], 10)).toBe(12);
    expect(parseInt(tintedTokens['--glass-blur'], 10)).toBe(34);
  });

  it('updates DOM tokens and persists glass tint when clicking Clear / Tinted presets or sliding', () => {
    const host = renderControl(
      <ThemeProvider>
        <LiquidGlassControl variant="panel" />
      </ThemeProvider>
    );

    const slider = host.querySelector('input[type="range"]') as HTMLInputElement;
    expect(slider).toBeTruthy();
    expect(slider.value).toBe('42');
    expect(document.documentElement.getAttribute('data-glass-mode')).toBe('balanced');

    const buttons = Array.from(host.querySelectorAll('button'));
    const clearPresetBtn = buttons.find((b) => b.textContent?.trim() === 'Clear');
    const tintedPresetBtn = buttons.find((b) => b.textContent?.trim() === 'Tinted');
    expect(clearPresetBtn).toBeTruthy();
    expect(tintedPresetBtn).toBeTruthy();

    act(() => {
      clearPresetBtn?.click();
    });
    expect(slider.value).toBe('0');
    expect(localStorage.getItem('liquid-glass-tint')).toBe('0');
    expect(document.documentElement.getAttribute('data-glass-mode')).toBe('clear');
    expect(document.documentElement.style.getPropertyValue('--glass-tint')).toBe('0.000');

    act(() => {
      tintedPresetBtn?.click();
    });
    expect(slider.value).toBe('100');
    expect(localStorage.getItem('liquid-glass-tint')).toBe('100');
    expect(document.documentElement.getAttribute('data-glass-mode')).toBe('tinted');
    expect(document.documentElement.style.getPropertyValue('--glass-tint')).toBe('1.000');

    // Slide to 65 via native value setter and React input/change dispatch
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    act(() => {
      nativeSetter?.call(slider, '65');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(slider.value).toBe('65');
    expect(localStorage.getItem('liquid-glass-tint')).toBe('65');
    expect(document.documentElement.getAttribute('data-glass-mode')).toBe('balanced');
  });

  it('opens and closes the top-bar Liquid Glass style popover cleanly', async () => {
    const host = renderControl(
      <MotionConfig reducedMotion="always">
        <ThemeProvider>
          <LiquidGlassControl variant="popover" />
        </ThemeProvider>
      </MotionConfig>
    );

    const trigger = host.querySelector('button[aria-haspopup="dialog"]') as HTMLButtonElement;
    expect(trigger).toBeTruthy();

    act(() => {
      trigger.click();
    });

    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();

    const setTintedIconBtn = host.querySelector('button[aria-label="Set glass style to Tinted"]') as HTMLButtonElement;
    expect(setTintedIconBtn).toBeTruthy();
    act(() => {
      setTintedIconBtn.click();
    });
    expect(localStorage.getItem('liquid-glass-tint')).toBe('100');

    const doneBtn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Done');
    act(() => {
      doneBtn?.click();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 260));
    });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });

  it('switches categories, updates density/motion/clock preferences, and resets WebsiteSettingsPanel cleanly', () => {
    const host = renderControl(
      <MotionConfig reducedMotion="always">
        <MemoryRouter>
          <ThemeProvider>
            <WebsiteSettingsPanel mode="internal" />
          </ThemeProvider>
        </MemoryRouter>
      </MotionConfig>
    );

    const workspaceNav = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Workspace & Layout')
    );
    expect(workspaceNav).toBeTruthy();
    act(() => {
      workspaceNav?.click();
    });

    const compactBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Compact Operations View')
    );
    act(() => {
      compactBtn?.click();
    });
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');

    const motionSwitch = Array.from(host.querySelectorAll('button[role="switch"]')).find((b) =>
      b.getAttribute('aria-label')?.includes('Reduce Motion')
    ) as HTMLButtonElement | undefined;
    expect(motionSwitch).toBeTruthy();
    act(() => {
      motionSwitch?.click();
    });
    expect(document.documentElement.getAttribute('data-reduce-motion')).toBe('true');

    const regionalNav = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Regional, Clock & Units')
    );
    act(() => {
      regionalNav?.click();
    });
    const clock24 = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('24-hour')
    );
    act(() => {
      clock24?.click();
    });
    expect(localStorage.getItem('infrapulse-site-settings')).toContain('"timeFormat":"24h"');

    const systemNav = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Preferences & Reset')
    );
    act(() => {
      systemNav?.click();
    });
    const resetTrigger = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reset to Defaults')
    );
    act(() => {
      resetTrigger?.click();
    });
    const confirmBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm Reset')
    );
    act(() => {
      confirmBtn?.click();
    });
    expect(document.documentElement.getAttribute('data-density')).toBe('comfortable');
    expect(document.documentElement.getAttribute('data-reduce-motion')).toBe('false');
  });
});
