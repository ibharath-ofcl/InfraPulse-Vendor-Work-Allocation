// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { I18nProvider } from '../i18n/DomTranslationObserver';
import { FeedbackProvider } from '../context/FeedbackContext';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { rolePermissionsMap } from '../services/authService';
import { TopNavbar } from '../components/layout/TopNavbar';
import { VendorPerformancePreview } from '../components/dashboard/VendorPerformancePreview';
import { HumanReviewQueuePage } from '../pages/HumanReviewQueuePage';
import { CorrectiveActionsPage } from '../pages/CorrectiveActionsPage';
import { projectService } from '../services/projectService';
import { commandCenterService } from '../services/commandCenterService';
import { humanReviewService } from '../services/humanReviewService';
import { LoginPage } from '../pages/LoginPage';
import { extractClausePreviewFromText } from '../utils/contractClausePreview';
import { Permission, UserRole } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 15));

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

const makeAuth = (role: UserRole): AuthContextType => {
  const perms: Permission[] = rolePermissionsMap[role] || [];
  return {
    user: {
      id: `usr-${role.toLowerCase()}`,
      fullName: `Stage9 ${role}`,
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

describe('Stage 9 Clean Live-Data Behavior & Contract Preview Utility', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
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

  const renderUi = async (ui: React.ReactElement, role: UserRole = 'FIELD_ENGINEER'): Promise<HTMLDivElement> => {
    const el = document.createElement('div');
    container = el;
    document.body.appendChild(el);
    root = createRoot(el);
    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <I18nProvider>
              <FeedbackProvider>
                <AuthContext.Provider value={makeAuth(role)}>
                  <MemoryRouter>{ui}</MemoryRouter>
                </AuthContext.Provider>
              </FeedbackProvider>
            </I18nProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });
    return el;
  };

  it('extractClausePreviewFromText extracts tolerances, units, and standards deterministically', () => {
    const sampleSpec = [
      'Specification IRC:SP:84-2019 — Asphalt Wearing Course tolerance ±3.0mm flushness.',
      'Clause 1.1 — Trench Depth minimum 1.20 meters below datum.',
      'Clause 3.1 — Uniform sand bedding cushion thickness 100 mm beneath optical ducts.',
    ].join('\n');

    const result = extractClausePreviewFromText('road_boq.txt', sampleSpec, 'prj-1');
    expect(result.detectedStandards).toContain('IRC:SP:84-2019');
    expect(result.requirements).toHaveLength(3);
    expect(result.requirements[0].category).toBe('TOLERANCE');
    expect(result.requirements[1].workPackage).toBe('TRENCHING');
    expect(result.requirements[1].requiredValue).toBe('1.20 meters');
    expect(result.requirements[2].category).toBe('MATERIAL_QUALITY');
  });

  it('HumanReviewQueuePage surfaces explicit error on failure and empty state when queue has 0 rows', async () => {
    vi.spyOn(humanReviewService, 'getReviewQueue').mockRejectedValueOnce(new Error('Review queue service offline'));
    const errEl = await renderUi(<HumanReviewQueuePage />, 'FIELD_ENGINEER');

    expect(errEl.textContent).toContain('Review queue service offline');
    expect(errEl.textContent).not.toContain('HR-2026-0042');
    expect(errEl.textContent).not.toContain('Apex Infrastructure Ltd');

    act(() => {
      root?.unmount();
    });
    root = null;
    errEl.remove();
    container = null;

    vi.spyOn(humanReviewService, 'getReviewQueue').mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 20,
      number: 0,
    });
    const emptyEl = await renderUi(<HumanReviewQueuePage />, 'FIELD_ENGINEER');

    expect(emptyEl.textContent).toContain('No Inspection Reviews Found');
    expect(emptyEl.textContent).not.toContain('HR-2026-0042');
  });

  it('CorrectiveActionsPage surfaces backend error without fabricating fallback notices', async () => {
    vi.spyOn(humanReviewService, 'getCorrectiveActions').mockRejectedValueOnce(new Error('Corrective API unreachable'));
    const el = await renderUi(<CorrectiveActionsPage />, 'FIELD_ENGINEER');

    expect(el.textContent).toContain('Corrective API unreachable');
    expect(el.textContent).not.toContain('CA-2026-0081');
  });

  it('TopNavbar and VendorPerformancePreview never render hardcoded fallback records', async () => {
    vi.spyOn(projectService, 'getProjects').mockRejectedValueOnce(new Error('Offline'));
    vi.spyOn(commandCenterService, 'getAlerts').mockResolvedValueOnce([]);

    const navEl = await renderUi(<TopNavbar onOpenMobile={vi.fn()} />, 'PLATFORM_ADMIN');
    expect(navEl.textContent).not.toContain('Smart Grid Optical Fiber');

    act(() => {
      root?.unmount();
    });
    root = null;
    navEl.remove();
    container = null;

    const previewEl = await renderUi(<VendorPerformancePreview />, 'PLATFORM_ADMIN');
    expect(previewEl.textContent).toContain('No contractor metrics loaded from database yet');
    expect(previewEl.textContent).toContain('0 Contracted Entities');
  });

  it('LoginPage renders all 5 official role preset cards and pre-fills credentials when selected', async () => {
    const loginEl = await renderUi(<LoginPage />, 'PLATFORM_ADMIN');

    for (const label of [
      'Platform admin',
      'Project manager',
      'Finance officer',
      'Field QA engineer',
      'Vendor contractor',
    ]) {
      expect(loginEl.textContent).toContain(label);
    }

    const vendorBtn = Array.from(loginEl.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Vendor contractor')
    );
    expect(vendorBtn).toBeTruthy();

    await act(async () => {
      vendorBtn?.click();
      await flush();
    });

    const emailInput = loginEl.querySelector('input#email') as HTMLInputElement | null;
    expect(emailInput?.value).toBe('vendor@infrapulse.gov.in');
  });
});
