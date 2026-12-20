// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { I18nProvider } from '../i18n/DomTranslationObserver';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { AppRoutes } from '../routes';
import { rolePermissionsMap } from '../services/authService';
import { backendClient, publicApiClient } from '../services/api';
import { Permission, UserRole } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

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

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 15));

const makeAuth = (role: UserRole): AuthContextType => {
  const perms: Permission[] = rolePermissionsMap[role] || [];
  return {
    user: {
      id: `usr-${role.toLowerCase()}`,
      fullName: `Smoke ${role}`,
      email: `${role.toLowerCase()}@infrapulse.gov.in`,
      role,
      status: 'ACTIVE',
    },
    permissions: perms,
    isAuthenticated: true,
    isLoading: false,
    authTransition: null,
    login: vi.fn(),
    logout: vi.fn(),
    refreshSession: vi.fn().mockResolvedValue(true),
    hasPermission: (p: Permission) => role === 'PLATFORM_ADMIN' || perms.includes(p),
    updateUser: vi.fn(),
    switchRole: vi.fn(),
  };
};

describe('Full Website All-Route Render Verification', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });

    // Prevent real HTTP network hits during JSDOM route sweep
    vi.spyOn(backendClient, 'get').mockRejectedValue(new Error('offline smoke test'));
    vi.spyOn(backendClient, 'post').mockRejectedValue(new Error('offline smoke test'));
    vi.spyOn(backendClient, 'put').mockRejectedValue(new Error('offline smoke test'));
    vi.spyOn(backendClient, 'patch').mockRejectedValue(new Error('offline smoke test'));
    vi.spyOn(publicApiClient, 'get').mockRejectedValue(new Error('offline smoke test'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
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

  const adminRoutes = [
    '/overview',
    '/command-center',
    '/projects',
    '/projects/PRJ-CHE-101',
    '/vendors',
    '/work-zones',
    '/work-allocation',
    '/work-dependencies',
    '/intelligence',
    '/nano-studio',
    '/workertrust',
    '/smartbid',
    '/quality-inspection',
    '/human-review',
    '/corrective-actions',
    '/evidence',
    '/milestones',
    '/analytics',
    '/reports',
    '/audit-trail',
    '/users',
    '/profile',
    '/settings',
    '/public',
    '/public/projects',
    '/public/settings',
  ];

  it.each(adminRoutes)('renders route %s cleanly without throwing runtime errors', async (routePath) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <I18nProvider>
              <AuthContext.Provider value={makeAuth('PLATFORM_ADMIN')}>
                <MemoryRouter initialEntries={[routePath]}>
                  <AppRoutes />
                </MemoryRouter>
              </AuthContext.Provider>
            </I18nProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    expect(container.innerHTML.length).toBeGreaterThan(50);
    expect(container.textContent?.toLowerCase()).not.toContain('page not found');
  });

  it('renders role-specific routes across FIELD_ENGINEER, FINANCE_OFFICER, PROJECT_MANAGER, VENDOR, and /login cleanly', async () => {
    const roleCases: Array<{ role: UserRole; paths: string[] }> = [
      { role: 'VENDOR', paths: ['/my-work', '/my-corrective-actions', '/smartbid', '/workertrust'] },
      { role: 'FIELD_ENGINEER', paths: ['/quality-inspection', '/workertrust', '/command-center'] },
      { role: 'FINANCE_OFFICER', paths: ['/milestones', '/analytics', '/smartbid', '/workertrust'] },
      { role: 'PROJECT_MANAGER', paths: ['/overview', '/projects', '/smartbid', '/workertrust'] },
    ];

    for (const tc of roleCases) {
      for (const path of tc.paths) {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);

        await act(async () => {
          root?.render(
            <MotionConfig reducedMotion="always">
              <ThemeProvider>
                <I18nProvider>
                  <AuthContext.Provider value={makeAuth(tc.role)}>
                    <MemoryRouter initialEntries={[path]}>
                      <AppRoutes />
                    </MemoryRouter>
                  </AuthContext.Provider>
                </I18nProvider>
              </ThemeProvider>
            </MotionConfig>
          );
          await flush();
        });

        expect(container.innerHTML.length).toBeGreaterThan(50);
        act(() => {
          root?.unmount();
        });
        root = null;
        container.remove();
        container = null;
      }
    }

    // Login screen renders unauthenticated
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <I18nProvider>
              <AuthContext.Provider
                value={{
                  ...makeAuth('PLATFORM_ADMIN'),
                  user: null,
                  permissions: [],
                  isAuthenticated: false,
                }}
              >
                <MemoryRouter initialEntries={['/login']}>
                  <AppRoutes />
                </MemoryRouter>
              </AuthContext.Provider>
            </I18nProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });
    expect(container.textContent).toContain('InfraPulse');
    expect(container.textContent).toContain('Explore Public Projects');
  });

  it('toggles DashboardLayout background wallpaper on and off from /settings', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <I18nProvider>
              <AuthContext.Provider value={makeAuth('PLATFORM_ADMIN')}>
                <MemoryRouter initialEntries={['/settings']}>
                  <AppRoutes />
                </MemoryRouter>
              </AuthContext.Provider>
            </I18nProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    expect(container.querySelector('[data-wallpaper-container="dashboard"]')).toBeTruthy();
    expect(container.querySelector('img[data-wallpaper-layer="true"]')).toBeTruthy();

    const wallpaperSwitch = Array.from(container.querySelectorAll('button[role="switch"]')).find(
      (b) => b.getAttribute('aria-label') === 'Show Background Wallpaper'
    ) as HTMLButtonElement | undefined;
    expect(wallpaperSwitch).toBeTruthy();

    await act(async () => {
      wallpaperSwitch?.click();
      await flush();
    });

    expect(document.documentElement.getAttribute('data-wallpaper')).toBe('off');
    expect(container.querySelector('img[data-wallpaper-layer="true"]')).toBeNull();
  });
});
