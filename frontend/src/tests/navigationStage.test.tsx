// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import {
  AnimatedRouteOutlet,
  resolveNavigationMotion,
} from '../components/common/MotionPrimitives';
import {
  buildAuthCacheScope,
  clearRouteDataCache,
  getRouteCache,
  setRouteCache,
} from '../utils/routeDataCache';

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

describe('Spatial Sidebar Navigation Stage & Session SWR Cache', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
    clearRouteDataCache();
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
    clearRouteDataCache();
  });

  it('computes spatial navigation vectors for sidebar order and nested drill-downs', () => {
    expect(resolveNavigationMotion('/overview', '/command-center')).toEqual({ axis: 'y', dir: 1 });
    expect(resolveNavigationMotion('/work-zones', '/projects')).toEqual({ axis: 'y', dir: -1 });
    expect(resolveNavigationMotion('/projects', '/projects/proj-101')).toEqual({ axis: 'x', dir: 1 });
    expect(resolveNavigationMotion('/projects/proj-101', '/projects')).toEqual({ axis: 'x', dir: -1 });
  });

  it('mounts incoming route immediately on sidebar click while keeping shell intact', () => {
    const Shell = () => {
      const navigate = useNavigate();
      return (
        <div>
          <aside data-testid="persistent-sidebar">
            <button type="button" onClick={() => navigate('/projects')}>
              Go Projects
            </button>
          </aside>
          <main>
            <AnimatedRouteOutlet variant="workspace" />
          </main>
        </div>
      );
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <MemoryRouter initialEntries={['/overview']}>
              <Routes>
                <Route element={<Shell />}>
                  <Route path="/overview" element={<div data-testid="page-overview">Dashboard Content</div>} />
                  <Route path="/projects" element={<div data-testid="page-projects">Projects Portfolio Content</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </ThemeProvider>
        </MotionConfig>
      );
    });

    expect(container.querySelector('[data-testid="persistent-sidebar"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="page-overview"]')?.textContent).toBe('Dashboard Content');
    expect(container.querySelector('.infrapulse-workspace-scroller')).toBeTruthy();

    const btn = container.querySelector('button');
    act(() => {
      btn?.click();
    });

    expect(container.querySelector('[data-testid="persistent-sidebar"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="page-projects"]')?.textContent).toBe('Projects Portfolio Content');
  });

  it('hydrates scoped SWR route cache synchronously and clears cleanly on role switch/logout', () => {
    const adminScope = buildAuthCacheScope('usr-admin', 'PLATFORM_ADMIN');
    const vendorScope = buildAuthCacheScope('usr-vendor', 'VENDOR');

    setRouteCache(adminScope, 'projects:ALL:ALL::0', { count: 8 });
    expect(getRouteCache<{ count: number }>(adminScope, 'projects:ALL:ALL::0')).toEqual({ count: 8 });
    expect(getRouteCache<{ count: number }>(vendorScope, 'projects:ALL:ALL::0')).toBeNull();

    clearRouteDataCache();
    expect(getRouteCache(adminScope, 'projects:ALL:ALL::0')).toBeNull();
  });
});
