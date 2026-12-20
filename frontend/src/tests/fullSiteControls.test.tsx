// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { Permission, UserRole } from '../types';
import { rolePermissionsMap } from '../services/authService';
import { TopNavbar } from '../components/layout/TopNavbar';
import { AppSidebar } from '../components/layout/AppSidebar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { MilestonesPage } from '../pages/MilestonesPage';
import { RiskAlertDetailModal } from '../pages/intelligence/components/RiskAlertDetailModal';
import { DefectDetailModal } from '../pages/intelligence/components/DefectDetailModal';
import { projectService } from '../services/projectService';
import { milestoneService } from '../services/milestoneService';
import { commandCenterService } from '../services/commandCenterService';
import { intelligenceService } from '../services/intelligenceService';
import { I18nProvider } from '../i18n/DomTranslationObserver';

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

const flushPromises = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const buildAuthContextValue = (role: UserRole): AuthContextType => {
  const perms: Permission[] = rolePermissionsMap[role] || [];
  return {
    user: {
      id: `usr-${role.toLowerCase()}`,
      fullName: `Test ${role}`,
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

const LocationSpy: React.FC = () => {
  const loc = useLocation();
  return <div data-testid="current-path">{`${loc.pathname}${loc.search}`}</div>;
};

describe('Full Website Controls, Navigation, and Permission Verification', () => {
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

  const renderWithProviders = async (
    ui: React.ReactElement,
    role: UserRole,
    initialEntry = '/command-center'
  ) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <I18nProvider>
              <AuthContext.Provider value={buildAuthContextValue(role)}>
                <MemoryRouter initialEntries={[initialEntry]}>
                  {ui}
                  <LocationSpy />
                </MemoryRouter>
              </AuthContext.Provider>
            </I18nProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flushPromises();
    });
  };

  it('TopNavbar routes VENDOR logo click to /command-center, loads live project scope, and filters Cmd+K search', async () => {
    vi.spyOn(projectService, 'getProjects').mockResolvedValue({
      content: [
        {
          id: 'live-proj-chennai',
          projectCode: 'PRJ-CHE-101',
          projectName: 'Chennai Live Fiber Corridor',
          projectType: 'FIBER_OPTIC',
          clientName: 'Chennai Corp',
          region: 'South',
          state: 'Tamil Nadu',
          district: 'Chennai',
          primaryPincode: '600040',
          status: 'ACTIVE',
          startDate: '2026-10-01',
          targetEndDate: '2027-03-31',
          budget: 1000000,
          associatedVendorsCount: 2,
          progressPercentage: 45,
          createdAt: '2026-10-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 25,
      number: 0,
      first: true,
      last: true,
      empty: false,
    });

    vi.spyOn(commandCenterService, 'getAlerts').mockResolvedValue([
      {
        id: 'al-live-1',
        alertCode: 'AL-101',
        category: 'WORK_DEPENDENCY',
        severity: 'HIGH',
        sourceModule: 'DEPENDENCY',
        title: 'Live Trenching Clearance Check',
        message: 'Waiting for QA release in Zone 2',
        projectId: 'live-proj-chennai',
        projectCode: 'PRJ-CHE-101',
        projectName: 'Chennai Live Fiber Corridor',
        workZoneId: null,
        workZoneCode: null,
        workZoneName: null,
        vendorId: null,
        vendorName: null,
        assignmentId: null,
        referenceType: null,
        referenceId: null,
        responsiblePersonName: 'Priya Sharma',
        responsiblePersonRole: 'PROJECT_MANAGER',
        status: 'OPEN',
        resolutionNotes: null,
        createdAt: '2026-12-16T00:00:00Z',
        updatedAt: '2026-12-16T00:00:00Z',
        resolvedAt: null,
        resolvedByName: null,
        resolutionHistory: [],
      },
    ]);

    await renderWithProviders(<TopNavbar onOpenMobile={vi.fn()} />, 'VENDOR', '/my-work');

    // Click brand logo as VENDOR -> must go to /command-center instead of /overview
    const brandBtn = container?.querySelector('button[class*="liquid-glass-pill-scrim"]') as HTMLButtonElement;
    expect(brandBtn).toBeTruthy();
    await act(async () => {
      brandBtn.click();
    });
    expect(container?.querySelector('[data-testid="current-path"]')?.textContent).toBe('/command-center');

    // Open Project Scope dropdown and click live loaded project
    const scopeBtn = container?.querySelector('button[title="Filter by Project Scope"]') as HTMLButtonElement;
    await act(async () => {
      scopeBtn.click();
    });
    const projOption = Array.from(container?.querySelectorAll('button') || []).find((b) =>
      b.textContent?.includes('Chennai Live Fiber Corridor')
    ) as HTMLButtonElement;
    expect(projOption).toBeTruthy();
    await act(async () => {
      projOption.click();
    });
    expect(container?.querySelector('[data-testid="current-path"]')?.textContent).toBe('/projects/live-proj-chennai');

    // Open Notifications Bell and verify live alert appears
    const bellBtn = container?.querySelector('button[aria-label="Operational Notifications"]') as HTMLButtonElement;
    await act(async () => {
      bellBtn.click();
    });
    expect(container?.textContent).toContain('Live Trenching Clearance Check');
    expect(container?.textContent).toContain('1 Active');

    // Open Cmd+K Global Search modal and verify live query filtering + zero-result state
    const searchTrigger = container?.querySelector('button[aria-label="Open global search"]') as HTMLButtonElement;
    await act(async () => {
      searchTrigger.click();
    });
    const searchInput = document.body.querySelector('input[placeholder*="Search pages"]') as HTMLInputElement;
    expect(searchInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, '600040');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(document.body.textContent).toContain('Chennai Live Fiber Corridor (PRJ-CHE-101)');

    // Query with no matches shows explicit empty state instead of stale hardcoded items
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'NON_EXISTENT_QUERY_XYZ');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(document.body.textContent).toContain('No matching permitted modules or projects found');
  });

  it('MobileBottomNav renders strictly role-safe destinations for VENDOR and FINANCE_OFFICER', async () => {
    await renderWithProviders(
      <Routes>
        <Route path="*" element={<MobileBottomNav />} />
      </Routes>,
      'VENDOR'
    );
    const vendorText = container?.textContent || '';
    expect(vendorText).toContain('My Work');
    expect(vendorText).toContain('WorkerTrust');
    expect(vendorText).not.toContain('Quality');

    // Unmount and verify FINANCE_OFFICER
    act(() => root?.unmount());
    container?.remove();
    await renderWithProviders(
      <Routes>
        <Route path="*" element={<MobileBottomNav />} />
      </Routes>,
      'FINANCE_OFFICER'
    );
    const finText = container?.textContent || '';
    expect(finText).toContain('Milestones');
    expect(finText).toContain('Command');
    expect(finText).not.toContain('Quality');
  });

  it('MilestonesPage computes dynamic blocked total and hides Authorize Release from FIELD_ENGINEER', async () => {
    vi.spyOn(milestoneService, 'listMilestones').mockResolvedValueOnce({
      content: [
        {
          id: 'ms-1',
          milestoneCode: 'MLS-503',
          projectId: 'p1',
          projectName: 'Chennai Fiber Corridor',
          agreementId: 'agr-1',
          agreementCode: 'AGR-001',
          vendorId: 'v1',
          vendorCode: 'VND-001',
          vendorName: 'TransGrid Power Infrastructure',
          name: 'Primary Conduit Laying',
          sequenceNumber: 1,
          milestoneValue: 2950000,
          currency: 'INR',
          status: 'ELIGIBLE_FOR_PAYMENT',
          paymentPolicy: 'SINGLE_PAYMENT',
          authorizedAmount: 0,
          settledAmount: 0,
          remainingBalance: 2950000,
          eligibleForPayment: true,
          assignmentCount: 1,
        },
        {
          id: 'ms-2',
          milestoneCode: 'MLS-504',
          projectId: 'p1',
          projectName: 'Chennai Fiber Corridor',
          agreementId: 'agr-1',
          agreementCode: 'AGR-001',
          vendorId: 'v2',
          vendorCode: 'VND-002',
          vendorName: 'Vanguard Civil Engineering',
          name: 'Sub-base Compaction',
          sequenceNumber: 2,
          milestoneValue: 1400000,
          currency: 'INR',
          status: 'VERIFICATION_FAILED',
          paymentPolicy: 'SINGLE_PAYMENT',
          authorizedAmount: 0,
          settledAmount: 0,
          remainingBalance: 1400000,
          eligibleForPayment: false,
          assignmentCount: 1,
        },
      ],
      totalElements: 2,
      totalPages: 1,
      size: 100,
      number: 0,
    });
    vi.spyOn(milestoneService, 'listPaymentRequests').mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 100,
      number: 0,
    });
    vi.spyOn(projectService, 'getProjects').mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 50,
      number: 0,
    } as any);

    await renderWithProviders(<MilestonesPage />, 'FIELD_ENGINEER', '/milestones');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    const text = container?.textContent || '';
    expect(text).toContain('locked or rejected quality gate');
    expect(text).not.toContain('₹ 14.0 Lakh');
    expect(text).toContain('Awaiting Finance');
    const authorizeButtons = Array.from(container?.querySelectorAll('button') || []).filter((b) =>
      b.textContent?.includes('Authorize Release')
    );
    expect(authorizeButtons.length).toBe(0);
  });

  it('RiskAlertDetailModal and DefectDetailModal enforce read-only UI when mutation is disabled', async () => {
    vi.spyOn(intelligenceService, 'getRecurrenceCandidates').mockResolvedValue([
      {
        id: 'cand-1',
        candidateDefectId: 'def-0',
        candidateDefectCode: 'DEF-2026-001',
        candidateCategory: 'SURFACE_DETERIORATION',
        candidateSeverity: 'HIGH',
        candidateStatus: 'CONFIRMED',
        similarityScore: 0.91,
        spatialDistanceMeters: 18,
        temporalDistanceDays: 4,
        comparisonBasis: 'Spatial proximity & defect vector',
        humanConfirmed: false,
        createdAt: '2026-12-15T00:00:00Z',
      },
    ]);

    await renderWithProviders(
      <>
        <RiskAlertDetailModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          canManage={false}
          alert={{
            id: 'risk-1',
            assessmentId: 'ass-1',
            projectId: 'p1',
            projectName: 'Chennai Fiber Corridor',
            riskCategory: 'SCHEDULE_RISK',
            riskLevel: 'HIGH',
            title: 'Conduit Backfill Lag',
            problemStatement: 'Delay risk identified',
            supportingEvidenceData: '2 blocked prerequisites',
            rootCauseReason: 'QA backlog',
            operationalImpact: '3 day slip',
            recommendedAction: 'Prioritize human review',
            alertStatus: 'ACTIVE',
            createdAt: '2026-12-16T00:00:00Z',
          }}
        />
        <DefectDetailModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          canUpdateStatus={false}
          canConfirmRecurrence={false}
          defect={{
            id: 'def-1',
            defectCode: 'DEF-2026-019',
            projectId: 'p1',
            category: 'SURFACE_DETERIORATION',
            severity: 'HIGH',
            status: 'DETECTED',
            description: 'Depth 1.02m below 1.20m spec',
            confidence: 0.92,
            recurring: false,
            recurrenceCount: 1,
            initialDetectedAt: '2026-12-16T00:00:00Z',
            createdAt: '2026-12-16T00:00:00Z',
          }}
        />
      </>,
      'FINANCE_OFFICER'
    );

    expect(document.body.textContent).toContain('Read-only explainability view');
    expect(document.body.textContent).toContain('Read-only defect summary');
    expect(document.body.textContent).toContain('Pending QA Confirmation');
    const submitBtns = Array.from(document.body.querySelectorAll('button')).filter(
      (b) =>
        b.textContent?.includes('Update Risk Status') ||
        b.textContent?.includes('Update Defect Status') ||
        b.textContent?.includes('Confirm Match')
    );
    expect(submitBtns.length).toBe(0);
  });

  it('AppSidebar adapts naturally to content height without empty bottom void and elaborates sub-options on click', async () => {
    await renderWithProviders(
      <AppSidebar
        collapsed={false}
        onToggleCollapse={vi.fn()}
        mobileOpen={false}
        onCloseMobile={vi.fn()}
      />,
      'PLATFORM_ADMIN',
      '/overview'
    );

    const aside = container?.querySelector('[data-testid="desktop-sidebar-card"]') as HTMLElement;
    expect(aside).toBeTruthy();
    expect(aside.className).toContain('lg:self-start');
    expect(aside.className).toContain('h-auto');
    expect(aside.className).toContain('max-h-full');
    expect(aside.className).not.toContain(' h-full ');

    const qualityBtn = Array.from(container?.querySelectorAll('button') || []).find((b) =>
      b.textContent?.includes('Quality & Evidence')
    ) as HTMLButtonElement;
    expect(qualityBtn).toBeTruthy();
    expect(qualityBtn.getAttribute('aria-expanded')).toBe('false');
    expect(container?.textContent).not.toContain('Human Review');

    await act(async () => {
      qualityBtn.click();
      await flushPromises();
    });

    expect(qualityBtn.getAttribute('aria-expanded')).toBe('true');
    expect(container?.textContent).toContain('Quality Inspection');
    expect(container?.textContent).toContain('Human Review');
    expect(container?.textContent).toContain('Evidence Center');

    await act(async () => {
      qualityBtn.click();
      await flushPromises();
    });
    expect(qualityBtn.getAttribute('aria-expanded')).toBe('false');
  });
});
