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
import { CommandRoleSummaryBanner } from '../components/commandcenter/CommandRoleSummaryBanner';
import { SearchInput } from '../components/common/SearchInput';
import { FilterBar } from '../components/common/FilterBar';
import { BrandLogo } from '../components/common/BrandLogo';
import { Modal } from '../components/common/Modal';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { PublicVisionLayout } from '../layouts/PublicVisionLayout';
import { LoginPage } from '../pages/LoginPage';
import { AuthTransitionOverlay } from '../components/auth/AuthTransitionOverlay';
import {
  formatDistanceFromKm,
  formatRadiusFromMeters,
  formatSiteTimeOnly,
  formatSiteTimestamp,
} from '../utils/settingsFormatters';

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
    document.documentElement.removeAttribute('data-wallpaper');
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
    expect(Number(clearTokens['--glass-card-alpha-light'])).toBeGreaterThanOrEqual(0.64);
    expect(Number(clearTokens['--glass-panel-alpha-light'])).toBeGreaterThanOrEqual(0.5);
    expect(Number(clearTokens['--glass-panel-alpha-dark'])).toBeLessThan(
      Number(tintedTokens['--glass-panel-alpha-dark'])
    );
    expect(clearTokens['--glass-clearness']).toBe('1.000');
    expect(tintedTokens['--glass-clearness']).toBe('0.000');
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
    expect(host.textContent).toContain('All Website Settings restored to factory defaults');
  });

  it('wires alerts, WorkerTrust badges, sidebar default, UTC 24h clock, and Imperial units across live views', () => {
    const sampleDate = new Date('2026-12-12T00:05:00.000Z');
    expect(formatSiteTimeOnly(sampleDate, '24h', 'UTC')).toBe('00:05:00 UTC');
    expect(formatSiteTimestamp(sampleDate, '24h', 'UTC')).toBe('12-Dec-2026 00:05 UTC');
    expect(formatDistanceFromKm(10, 'metric')).toBe('10.0 km');
    expect(formatDistanceFromKm(10, 'imperial')).toBe('6.2 mi');
    expect(formatRadiusFromMeters(250, 'metric')).toBe('250 m');
    expect(formatRadiusFromMeters(250, 'imperial')).toBe('820 ft');

    const roleSection = {
      role: 'PLATFORM_ADMIN',
      focusTitle: 'Global Oversight',
      focusDescription: 'Full oversight',
      pendingManagerApprovals: 3,
      securityAuditAlertsCount: 2,
      suspendedWorkersCount: 1,
      vendorAvailableWorkers: 0,
      vendorAssignedWorkers: 0,
      fieldEvidenceSubmittedCount: 0,
      milestonesAwaitingFinancialReview: 0,
      pendingPaymentRequestsCount: 0,
      approvedPaymentAuthorizations: 0,
      authorizedExpenditureTotal: 0,
      disbursedExpenditureTotal: 0,
    };

    const host = renderControl(
      <MotionConfig reducedMotion="always">
        <MemoryRouter>
          <ThemeProvider>
            <WebsiteSettingsPanel mode="internal" />
            <CommandRoleSummaryBanner roleSection={roleSection} onNavigate={() => {}} />
          </ThemeProvider>
        </MemoryRouter>
      </MotionConfig>
    );

    // WorkerTrust & Operational alert badges initially visible
    expect(host.textContent).toContain('Pending Approvals: 3');
    expect(host.textContent).toContain('Security / Safety Open: 2');
    expect(host.textContent).toContain('Suspended Workers: 1');

    // Toggle sidebar default & subtitle in Workspace & Layout
    const workspaceNav = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Workspace & Layout')
    );
    act(() => {
      workspaceNav?.click();
    });
    const sidebarSwitch = Array.from(host.querySelectorAll('button[role="switch"]')).find((b) =>
      b.getAttribute('aria-label')?.includes('Collapse Navigation Sidebar')
    ) as HTMLButtonElement | undefined;
    act(() => {
      sidebarSwitch?.click();
    });
    expect(localStorage.getItem('infrapulse-site-settings')).toContain('"sidebarDefaultCollapsed":true');

    // Disable Operational Alert Indicators & WorkerTrust Badges in Alerts & Telemetry
    const alertsNav = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Alerts & Telemetry')
    );
    act(() => {
      alertsNav?.click();
    });
    const opAlertsSwitch = Array.from(host.querySelectorAll('button[role="switch"]')).find((b) =>
      b.getAttribute('aria-label')?.includes('Operational Alert Indicators')
    ) as HTMLButtonElement | undefined;
    const wtBadgesSwitch = Array.from(host.querySelectorAll('button[role="switch"]')).find((b) =>
      b.getAttribute('aria-label')?.includes('WorkerTrust Safety')
    ) as HTMLButtonElement | undefined;

    act(() => {
      opAlertsSwitch?.click();
      wtBadgesSwitch?.click();
    });

    expect(host.textContent).not.toContain('Pending Approvals: 3');
    expect(host.textContent).not.toContain('Security / Safety Open: 2');
    expect(host.textContent).not.toContain('Suspended Workers: 1');

    // Switch to Imperial units & UTC in Regional, Clock & Units and verify live preview updates
    const regionalNav = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Regional, Clock & Units')
    );
    act(() => {
      regionalNav?.click();
    });
    const utcBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Coordinated (UTC)')
    );
    const imperialBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Imperial (mi / ft)')
    );
    act(() => {
      utcBtn?.click();
      imperialBtn?.click();
    });
    expect(localStorage.getItem('infrapulse-site-settings')).toContain('"timezone":"UTC"');
    expect(localStorage.getItem('infrapulse-site-settings')).toContain('"distanceUnit":"imperial"');
    expect(host.textContent).toContain('820 ft');
    expect(host.textContent).toContain('UTC');
  });

  it('renders Apple Liquid Glass capsules, pill inputs, lens badges, and circular icon orbs across shared primitives', () => {
    const host = renderControl(
      <MotionConfig reducedMotion="always">
        <ThemeProvider>
          <BrandLogo />
          <SearchInput value="NH-44" onChange={() => {}} placeholder="Search..." />
          <FilterBar
            options={[
              { label: 'All', value: 'ALL' },
              { label: 'Active', value: 'ACTIVE' },
            ]}
            selected="ALL"
            onSelect={() => {}}
          />
          <Modal isOpen={true} onClose={() => {}} title="Inspect">
            <div>Body</div>
          </Modal>
        </ThemeProvider>
      </MotionConfig>
    );

    expect(host.querySelector('.liquid-glass-lens-badge')).toBeTruthy();
    expect(host.querySelector('.liquid-glass-pill-input.rounded-full')).toBeTruthy();
    expect(host.querySelector('button[aria-label="Clear search"].liquid-glass-circle')).toBeTruthy();
    expect(host.querySelector('.liquid-glass-capsule')).toBeTruthy();
    expect(document.body.querySelector('button[aria-label="Close modal"].liquid-glass-circle')).toBeTruthy();
    expect(document.body.querySelector('.liquid-glass-panel.rounded-3xl')).toBeTruthy();
  });

  it('toggles Background Wallpaper on/off in Appearance Settings across Public Vision, Login, and Auth Transition overlay', () => {
    const mockAuth: AuthContextType = {
      user: null,
      permissions: [],
      isAuthenticated: false,
      isLoading: false,
      authTransition: {
        phase: 'SIGNING_IN',
        role: 'PLATFORM_ADMIN',
        fullName: 'Platform Admin',
      },
      login: async () => ({
        id: 'usr-admin',
        fullName: 'Platform Admin',
        email: 'admin@infrapulse.gov.in',
        role: 'PLATFORM_ADMIN',
        status: 'ACTIVE',
      }),
      logout: async () => {},
      refreshSession: async () => false,
      hasPermission: () => false,
      updateUser: () => {},
      switchRole: () => {},
    };

    const host = renderControl(
      <MotionConfig reducedMotion="always">
        <AuthContext.Provider value={mockAuth}>
          <ThemeProvider>
            <MemoryRouter>
              <WebsiteSettingsPanel mode="internal" />
              <PublicVisionLayout />
              <LoginPage />
              <AuthTransitionOverlay />
            </MemoryRouter>
          </ThemeProvider>
        </AuthContext.Provider>
      </MotionConfig>
    );

    // Default state renders wallpaper layers and sets data-wallpaper="on"
    expect(document.documentElement.getAttribute('data-wallpaper')).toBe('on');
    expect(host.querySelectorAll('img[data-wallpaper-layer="true"]').length).toBeGreaterThanOrEqual(3);
    expect(host.textContent).toContain('Wallpaper On');

    // Toggle Background Wallpaper OFF in Appearance & Liquid Glass section
    const wallpaperSwitch = Array.from(host.querySelectorAll('button[role="switch"]')).find(
      (b) => b.getAttribute('aria-label') === 'Show Background Wallpaper'
    ) as HTMLButtonElement | undefined;
    expect(wallpaperSwitch).toBeTruthy();
    expect(wallpaperSwitch?.getAttribute('aria-checked')).toBe('true');

    act(() => {
      wallpaperSwitch?.click();
    });

    expect(wallpaperSwitch?.getAttribute('aria-checked')).toBe('false');
    expect(document.documentElement.getAttribute('data-wallpaper')).toBe('off');
    expect(localStorage.getItem('infrapulse-site-settings')).toContain('"showBackgroundWallpaper":false');
    expect(host.textContent).toContain('Plain Canvas');
    expect(host.querySelectorAll('img[data-wallpaper-layer="true"]').length).toBe(0);

    // Re-enable wallpaper via same switch
    act(() => {
      wallpaperSwitch?.click();
    });
    expect(document.documentElement.getAttribute('data-wallpaper')).toBe('on');
    expect(localStorage.getItem('infrapulse-site-settings')).toContain('"showBackgroundWallpaper":true');
    expect(host.querySelectorAll('img[data-wallpaper-layer="true"]').length).toBeGreaterThanOrEqual(3);

    // Reset to Defaults restores wallpaper on
    act(() => {
      wallpaperSwitch?.click();
    });
    expect(document.documentElement.getAttribute('data-wallpaper')).toBe('off');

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
    expect(document.documentElement.getAttribute('data-wallpaper')).toBe('on');
    expect(host.querySelectorAll('img[data-wallpaper-layer="true"]').length).toBeGreaterThanOrEqual(3);
  });

  it('opens the bounded aligned Login Settings popover without truncating labels and toggles wallpaper cleanly', async () => {
    const mockAuth: AuthContextType = {
      user: null,
      permissions: [],
      isAuthenticated: false,
      isLoading: false,
      authTransition: null,
      login: async () => ({
        id: 'usr-admin',
        fullName: 'Platform Admin',
        email: 'admin@infrapulse.gov.in',
        role: 'PLATFORM_ADMIN',
        status: 'ACTIVE',
      }),
      logout: async () => {},
      refreshSession: async () => false,
      hasPermission: () => false,
      updateUser: () => {},
      switchRole: () => {},
    };

    const host = renderControl(
      <MotionConfig reducedMotion="always">
        <AuthContext.Provider value={mockAuth}>
          <ThemeProvider>
            <MemoryRouter>
              <LoginPage />
            </MemoryRouter>
          </ThemeProvider>
        </AuthContext.Provider>
      </MotionConfig>
    );

    expect(host.querySelector('button[aria-label="Next showcase slide"]')).toBeNull();
    expect(host.querySelector('button[aria-label="Previous showcase slide"]')).toBeNull();
    const advanceSlideBtn = host.querySelector(
      'button[aria-label^="Advance project showcase"]'
    ) as HTMLButtonElement | null;
    expect(advanceSlideBtn).toBeTruthy();
    expect(host.textContent).not.toContain('InfraPulse Civic Infrastructure Pedestal');
    expect(host.textContent).not.toContain('Release 1.1.0');
    expect(host.textContent).toContain('Municipal work zone coordination');
    expect(host.querySelector('[role="img"][aria-label*="cable-stayed bridges"]')).toBeTruthy();
    expect(host.querySelectorAll('[data-highway-vehicle]').length).toBeGreaterThanOrEqual(12);
    expect(host.querySelectorAll('animateMotion').length).toBe(12);

    await act(async () => {
      advanceSlideBtn?.click();
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    expect(host.textContent).toContain('Sequential dependency clearance');
    expect(
      host.querySelector('button[aria-label="Advance project showcase (Sequential dependency clearance)"]')
    ).toBeTruthy();

    const openBtn = host.querySelector('button[aria-label="Open Display Settings"]') as HTMLButtonElement | null;
    expect(openBtn).toBeTruthy();

    act(() => {
      openBtn?.click();
    });

    const dialog = host.querySelector('[role="dialog"][aria-label="Portal Display Settings"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('System Preference');
    expect(dialog?.textContent).toContain('Background Wallpaper');
    expect(dialog?.textContent).toContain('Language (All 22 Indian + English)');

    const wallpaperSwitch = dialog?.querySelector(
      'button[role="switch"][aria-label="Show Background Wallpaper"]'
    ) as HTMLButtonElement | null;
    expect(wallpaperSwitch).toBeTruthy();

    act(() => {
      wallpaperSwitch?.click();
    });
    expect(document.documentElement.getAttribute('data-wallpaper')).toBe('off');
    expect(host.querySelectorAll('img[data-wallpaper-layer="true"]').length).toBe(0);
  });
});
