// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { Activity } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import {
  MotionProgressFill,
  MotionRevealSection,
  RouteNavigationEffects,
} from '../components/common/MotionPrimitives';
import { MetricCard } from '../components/dashboard/MetricCard';
import { FilterBar } from '../components/common/FilterBar';
import { Modal } from '../components/common/Modal';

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
});
