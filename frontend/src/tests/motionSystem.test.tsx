// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Activity } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { ThemeProvider } from '../context/ThemeContext';
import {
  LiquidSpotlightButton,
  LiquidSpotlightCard,
  MotionProgressFill,
  MotionRevealSection,
  RouteNavigationEffects,
} from '../components/common/MotionPrimitives';
import { MetricCard } from '../components/dashboard/MetricCard';
import { FilterBar } from '../components/common/FilterBar';
import { Modal } from '../components/common/Modal';
import { PublicProjectCard } from '../components/publicvision/PublicVisionBadges';
import { LoginPage } from '../pages/LoginPage';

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

describe('InfraPulse Motion System & Optical Primitives', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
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

  it('renders MetricCard with animated numeric count and interactive click support', () => {
    const handleClick = vi.fn();
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <MetricCard
              title="Active Corridors"
              value={84}
              subtitle="Across 6 zones"
              icon={Activity}
              accentColor="blue"
              trend={{ value: '+12%', isPositive: true }}
              onClick={handleClick}
            />
          </ThemeProvider>
        </MotionConfig>
      );
    });

    expect(container?.textContent).toContain('Active Corridors');
    expect(container?.textContent).toContain('84');
    expect(container?.textContent).toContain('+12%');

    const card = container?.querySelector('.shadow-card') as HTMLElement | null;
    expect(card).not.toBeNull();
    act(() => {
      card?.click();
    });
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('switches FilterBar options and notifies selection handler cleanly', () => {
    const onSelect = vi.fn();
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <FilterBar
            options={[
              { label: 'All', value: 'ALL', count: 12 },
              { label: 'Approved', value: 'APPROVED', count: 7 },
            ]}
            selected="ALL"
            onSelect={onSelect}
          />
        </MotionConfig>
      );
    });

    const buttons = container?.querySelectorAll('button') ?? [];
    expect(buttons.length).toBe(2);
    act(() => {
      buttons[1]?.click();
    });
    expect(onSelect).toHaveBeenCalledWith('APPROVED');
  });

  it('mounts Modal in portal when open and closes on Escape key', () => {
    const onClose = vi.fn();
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <Modal isOpen={true} onClose={onClose} title="Verification Details" subtitle="Read-only record">
            <div>Modal Body Content</div>
          </Modal>
        </MotionConfig>
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(document.body.textContent).toContain('Verification Details');
    expect(document.body.textContent).toContain('Modal Body Content');

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clamps MotionProgressFill bounds safely under reduceMotion settings', () => {
    localStorage.setItem('infrapulse-site-settings', JSON.stringify({ reduceMotion: true }));

    act(() => {
      root?.render(
        <ThemeProvider>
          <div className="w-full h-2">
            <MotionProgressFill percent={145} />
          </div>
          <div className="w-full h-2">
            <MotionProgressFill percent={-25} />
          </div>
        </ThemeProvider>
      );
    });

    const bars = container?.querySelectorAll('.h-full.rounded-full') ?? [];
    expect(bars.length).toBe(2);
    expect((bars[0] as HTMLElement).style.width).toBe('100%');
    expect((bars[1] as HTMLElement).style.width).toBe('0%');
  });

  it('mounts MotionRevealSection and MotionProgressFill cleanly without IntersectionObserver', () => {
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="never">
          <ThemeProvider>
            <MotionRevealSection>
              <div className="w-full h-2">
                <MotionProgressFill percent={68} />
              </div>
            </MotionRevealSection>
          </ThemeProvider>
        </MotionConfig>
      );
    });

    expect(container?.querySelector('.h-full.rounded-full')).not.toBeNull();
  });

  it('triggers RouteNavigationEffects beam after route transition when motion is enabled', () => {
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="never">
          <ThemeProvider>
            <RouteNavigationEffects transitionKey="/overview" />
          </ThemeProvider>
        </MotionConfig>
      );
    });
    expect(container?.innerHTML).toBe('');

    act(() => {
      root?.render(
        <MotionConfig reducedMotion="never">
          <ThemeProvider>
            <RouteNavigationEffects transitionKey="/command-center" />
          </ThemeProvider>
        </MotionConfig>
      );
    });
    expect(container?.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('supports tilt and cobalt modes on LiquidSpotlightCard and disables overlays under reduceMotion', () => {
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="never">
          <ThemeProvider>
            <LiquidSpotlightCard
              hoverEffect="tilt"
              spotlightTone="cobalt"
              spotlightSize={340}
              rimGlow={true}
              className="spotlight-test-card"
            >
              <span>Showcase Panel</span>
            </LiquidSpotlightCard>
          </ThemeProvider>
        </MotionConfig>
      );
    });

    const card = container?.querySelector('.spotlight-test-card') as HTMLElement | null;
    expect(card).not.toBeNull();
    expect(card?.querySelectorAll('[aria-hidden="true"]').length).toBe(2);

    localStorage.setItem('infrapulse-site-settings', JSON.stringify({ reduceMotion: true }));
    act(() => {
      root?.render(
        <ThemeProvider>
          <LiquidSpotlightCard hoverEffect="tilt" className="spotlight-reduced-card">
            <span>Reduced Showcase</span>
          </LiquidSpotlightCard>
        </ThemeProvider>
      );
    });
    const reduced = container?.querySelector('.spotlight-reduced-card') as HTMLElement | null;
    expect(reduced?.querySelectorAll('[aria-hidden="true"]').length).toBe(0);
  });

  it('supports LiquidSpotlightButton click and aria-pressed accessibility state', () => {
    const onSelect = vi.fn();
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <LiquidSpotlightButton
              onClick={onSelect}
              ariaPressed={true}
              ariaLabel="Platform preset button"
              hoverEffect="lift"
              spotlightTone="adaptive"
            >
              <span>Selected Role</span>
            </LiquidSpotlightButton>
          </ThemeProvider>
        </MotionConfig>
      );
    });

    const btn = container?.querySelector('button[aria-label="Platform preset button"]') as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.getAttribute('aria-pressed')).toBe('true');
    act(() => {
      btn?.click();
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('renders Lockscreen with interactive spotlight preset tiles and tilt showcase', () => {
    const mockAuth: AuthContextType = {
      user: null,
      permissions: [],
      isAuthenticated: false,
      isLoading: false,
      authTransition: null,
      login: vi.fn(),
      logout: vi.fn(),
      refreshSession: vi.fn(),
      hasPermission: () => false,
      updateUser: vi.fn(),
      switchRole: vi.fn(),
    };

    act(() => {
      root?.render(
        <MotionConfig reducedMotion="never">
          <ThemeProvider>
            <AuthContext.Provider value={mockAuth}>
              <MemoryRouter>
                <LoginPage />
              </MemoryRouter>
            </AuthContext.Provider>
          </ThemeProvider>
        </MotionConfig>
      );
    });

    const showcaseBtn = container?.querySelector('button[aria-label^="Advance project showcase"]') as HTMLButtonElement | null;
    expect(showcaseBtn).not.toBeNull();

    const presetButtons = Array.from(container?.querySelectorAll('button[aria-pressed]') ?? []) as HTMLButtonElement[];
    expect(presetButtons.length).toBe(5);
    expect(presetButtons[0]?.getAttribute('aria-pressed')).toBe('false');

    act(() => {
      presetButtons[0]?.click();
    });

    expect(presetButtons[0]?.getAttribute('aria-pressed')).toBe('true');
    const emailInput = container?.querySelector('#email') as HTMLInputElement | null;
    expect(emailInput?.value).toBe('admin@infrapulse.gov.in');
  });

  it('renders PublicProjectCard with optical spotlight overlays and clamped MotionProgressFill', () => {
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="never">
          <ThemeProvider>
            <MemoryRouter>
              <PublicProjectCard
                project={{
                  publicId: 'INF-PUB-2026-001001',
                  title: 'Chennai Optical Corridor Expansion',
                  summary: 'Underground ducting and arterial resurfacing',
                  category: 'FIBER_OPTIC',
                  publicAuthority: 'GCC Smart Infra',
                  cityLocality: 'Chennai',
                  state: 'Tamil Nadu',
                  primaryPincode: '600001',
                  status: 'IN_PROGRESS',
                  startDate: '2026-10-01',
                  targetCompletionDate: '2027-06-30',
                  lastVerifiedUpdate: '2026-12-09T10:00:00Z',
                  publishedProgressPercent: 64.5,
                  progressBasisLabel: 'Verified zone completions',
                  heroImageUrl: null,
                  heroImageMediaType: 'AI_GENERATED_VISUALIZATION',
                  heroImageSourceLabel: 'Studio Render',
                  heroImageDisclosure: 'Illustrative visual',
                  featured: true,
                  demonstration: true,
                  hasApproved3dModel: true,
                  publishedWorkZonesCount: 3,
                  publishedMilestonesCount: 2,
                }}
              />
            </MemoryRouter>
          </ThemeProvider>
        </MotionConfig>
      );
    });

    expect(container?.textContent).toContain('Chennai Optical Corridor Expansion');
    expect(container?.textContent).toContain('64.5%');
    expect(container?.textContent).toContain('Explore 3D');
    expect(container?.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);
  });
});
