// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../auth/AuthContext';
import { AuthTransitionOverlay } from '../components/auth/AuthTransitionOverlay';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthContextType, AuthTransitionState } from '../auth/authTypes';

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

describe('AuthTransitionOverlay Sign-In & Sign-Out Choreography', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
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

  const renderOverlay = (authTransition: AuthTransitionState | null) => {
    const mockAuth: AuthContextType = {
      user: null,
      permissions: [],
      isAuthenticated: false,
      isLoading: false,
      authTransition,
      login: vi.fn(),
      logout: vi.fn(),
      refreshSession: vi.fn(),
      hasPermission: () => false,
      updateUser: vi.fn(),
      switchRole: vi.fn(),
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <AuthContext.Provider value={mockAuth}>
              <AuthTransitionOverlay />
            </AuthContext.Provider>
          </ThemeProvider>
        </MotionConfig>
      );
    });
    return container;
  };

  it('stays unmounted when idle and renders Sign-In Liquid Glass workspace welcome when active', () => {
    const idleHost = renderOverlay(null);
    expect(idleHost.querySelector('[role="status"]')).toBeNull();

    act(() => {
      root?.unmount();
    });
    container?.remove();

    const signInHost = renderOverlay({
      phase: 'SIGNING_IN',
      fullName: 'Platform Administrator',
      role: 'PLATFORM_ADMIN',
    });
    const status = signInHost.querySelector('[role="status"]');
    expect(status).toBeTruthy();
    expect(signInHost.textContent).toContain('Entering Operations Workspace');
    expect(signInHost.textContent).toContain('Welcome, Platform Administrator');
    expect(signInHost.textContent).toContain('Platform Administrator');
    expect(signInHost.querySelector('polygon')).toBeTruthy();
  });

  it('renders Sign-Out session lock veil cleanly for departing operators', () => {
    const signOutHost = renderOverlay({
      phase: 'SIGNING_OUT',
      fullName: 'Priya Sharma (PM)',
      role: 'PROJECT_MANAGER',
    });
    const status = signOutHost.querySelector('[role="status"]');
    expect(status).toBeTruthy();
    expect(signOutHost.textContent).toContain('Closing Operator Session');
    expect(signOutHost.textContent).toContain('Signing out Priya Sharma (PM)');
    expect(signOutHost.textContent).toContain('Clearing session credentials');
  });
});
