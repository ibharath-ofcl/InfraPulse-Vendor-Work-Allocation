// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { FeedbackProvider } from '../context/FeedbackContext';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { WorkerSupportProvider } from '../pages/workersupport/WorkerSupportContext';
import { WorkerSupportSchemesPage } from '../pages/workersupport/WorkerSupportSchemesPage';
import { setWorkerSupportSession, workerSupportService } from '../services/workerSupportService';
import {
  GovernmentSchemeItem,
  GovernmentSchemeVersionItem,
  SchemeCatalogueResponse,
  WorkerSupportHomeResponse,
} from '../types/workerSupport';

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

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

const unauthenticatedAuth: AuthContextType = {
  user: null,
  permissions: [],
  isAuthenticated: false,
  isLoading: false,
  authTransition: null,
  login: vi.fn(),
  logout: vi.fn(),
  refreshSession: vi.fn().mockResolvedValue(false),
  hasPermission: () => false,
  updateUser: vi.fn(),
  switchRole: vi.fn(),
};

const adminAuth: AuthContextType = {
  ...unauthenticatedAuth,
  isAuthenticated: true,
  user: {
    id: 'usr-admin-1',
    fullName: 'Platform Administrator',
    email: 'admin@infrapulse.gov.in',
    role: 'PLATFORM_ADMIN',
    status: 'ACTIVE',
    preferredLanguage: 'en',
  } as unknown as AuthContextType['user'],
};

const sampleHome: WorkerSupportHomeResponse = {
  worker: {
    workerId: 'wrk-1',
    workerCode: 'INF-WRK-2026-000001',
    fullName: 'Ramesh Kumar',
    jobRole: 'MASON',
    status: 'ACTIVE_ON_SITE',
    vendorId: 'vnd-1',
    vendorName: 'ABC Builders',
    preferredLanguage: 'en',
  },
  selectedSite: null,
  activeSites: [],
  locationSourceOptions: ['ASSIGNED_CONSTRUCTION_SITE', 'CURRENT_LOCATION_OPT_IN', 'MANUAL_LOCATION_SEARCH'],
  hasAssignedSiteCoordinates: false,
  profile: {
    preferredLanguage: 'en',
    preferredProjectId: null,
    preferredWorkZoneId: null,
    homeState: 'Tamil Nadu',
    currentState: 'Tamil Nadu',
    maritalStatus: null,
    dependentsCount: null,
    hasSchoolGoingChildren: null,
    housingSituation: 'UNDISCLOSED',
    rationCardStatus: null,
    eshramRegistered: null,
    tnuwwbRegistered: null,
    bocwRegistered: null,
    bankAccountActive: null,
    aadhaarSeeded: null,
    disabilitySupportNeeded: null,
    annualIncomeBand: null,
    profileConsentGranted: false,
    consentVersion: null,
    consentedAt: null,
    updatedAt: null,
  },
  nearbyVerifiedFacilitiesCount: 4,
  savedFacilitiesCount: 0,
  activeSchemesCount: 2,
  recommendationsCount: 0,
  openIssueReportsCount: 0,
  unreadNotificationsCount: 0,
  recentNotifications: [],
  safetyNotice: 'Schemes work without location permission.',
};

const eshramScheme: GovernmentSchemeItem = {
  id: 'sch-1',
  schemeCode: 'SCH-2026-01001',
  schemeName: 'e-Shram National Unorganised Worker Registration',
  governmentLevel: 'CENTRAL',
  stateCode: null,
  stateName: 'All India (Central)',
  departmentName: 'Ministry of Labour & Employment, GoI',
  category: 'UNORGANISED_WELFARE',
  requestedLanguage: 'en',
  resolvedLanguage: 'en',
  localizedFallbackUsed: false,
  translationStatus: 'VERIFIED',
  shortSummary: 'Free national UAN portal for unorganised and construction workers.',
  benefitsSummary: 'Social security benefit portability across Indian states.',
  financialAssistanceSummary: 'Zero registration cost; connects worker to BoCW & skill programs.',
  eligibilitySummary: 'Workers aged 16-59 outside EPFO/ESIC.',
  requiredDocuments: ['Aadhaar Card', 'Active Bank Account'],
  applicationSteps: ['Open eshram.gov.in', 'Verify Aadhaar OTP'],
  officialWebsiteUrl: 'https://eshram.gov.in/',
  officialApplicationUrl: 'https://eshram.gov.in/',
  helplineNumber: '14434',
  applicationMode: 'HYBRID',
  schemeStatus: 'ACTIVE',
  validFrom: '2025-01-01',
  validUntil: null,
  sourceReference: 'https://www.labour.gov.in/',
  lastVerifiedAt: '2026-12-27T10:00:00Z',
  verifiedByName: 'Platform Administrator',
  currentVersion: 1,
  verificationWarning: false,
  verificationWarningMessage: null,
  bookmarkedByWorker: false,
  workerReportedApplied: false,
  lastRedirectedAt: null,
  totalRedirectCount: 0,
  updatedAt: '2026-12-27T10:00:00Z',
};

const pausedUnsafeScheme: GovernmentSchemeItem = {
  id: 'sch-2',
  schemeCode: 'SCH-2026-01002',
  schemeName: 'Tamil Nadu Legacy Grant Under Review',
  governmentLevel: 'STATE',
  stateCode: 'TN',
  stateName: 'Tamil Nadu',
  departmentName: 'TN Labour Welfare Dept',
  category: 'CONSTRUCTION_WELFARE',
  requestedLanguage: 'en',
  resolvedLanguage: 'en',
  localizedFallbackUsed: false,
  translationStatus: 'VERIFIED',
  shortSummary: 'Sample paused scheme with non-HTTPS check test.',
  benefitsSummary: 'Under review.',
  financialAssistanceSummary: null,
  eligibilitySummary: 'Active TN registration.',
  requiredDocuments: ['TNCWWB Card'],
  applicationSteps: ['Wait for reopening notification'],
  officialWebsiteUrl: 'http://insecure-example.local/bad',
  officialApplicationUrl: null,
  helplineNumber: null,
  applicationMode: 'CSC_ESEVAI',
  schemeStatus: 'PAUSED',
  validFrom: '2025-01-01',
  validUntil: null,
  sourceReference: 'Official TN Gazette',
  lastVerifiedAt: '2026-12-27T10:00:00Z',
  verifiedByName: 'Platform Administrator',
  currentVersion: 2,
  verificationWarning: true,
  verificationWarningMessage: 'Applications are currently PAUSED pending official reopening announcement.',
  bookmarkedByWorker: false,
  workerReportedApplied: false,
  lastRedirectedAt: null,
  totalRedirectCount: 0,
  updatedAt: '2026-12-27T10:00:00Z',
};

const sampleCatalogue: SchemeCatalogueResponse = {
  schemes: [eshramScheme, pausedUnsafeScheme],
  totalCount: 2,
  activeCount: 1,
  selectedLanguage: 'en',
  availableStates: [{ stateCode: 'TN', stateName: 'Tamil Nadu', schemeCount: 1 }],
  availableCategories: ['CONSTRUCTION_WELFARE', 'UNORGANISED_WELFARE'],
  disclaimerNotice: 'Verified official HTTPS government links only.',
};

const sampleVersions: GovernmentSchemeVersionItem[] = [
  {
    id: 'ver-1',
    schemeId: 'sch-1',
    versionNumber: 1,
    changeSummary: 'Verified baseline catalogue ingestion from official portal.',
    verifiedAt: '2026-12-27T10:00:00Z',
    verifiedByName: 'Platform Administrator',
    snapshotJson: '{}',
  },
];

describe('Phase 5 Government Welfare Scheme Catalogue', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', { value: createStorageMock(), configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: createStorageMock(), configurable: true });
    setWorkerSupportSession(null, null);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
    setWorkerSupportSession(null, null);
  });

  it('loads schemes without location, opens versioned detail modal, bookmarks, and blocks non-HTTPS redirect', async () => {
    setWorkerSupportSession('worker-token', sampleHome.worker);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    const discoverSpy = vi
      .spyOn(workerSupportService, 'discoverSchemes')
      .mockResolvedValue(sampleCatalogue);
    vi.spyOn(workerSupportService, 'getSchemeDetail').mockResolvedValue(eshramScheme);
    vi.spyOn(workerSupportService, 'getSchemeVersions').mockResolvedValue(sampleVersions);
    const interactSpy = vi
      .spyOn(workerSupportService, 'recordSchemeInteraction')
      .mockResolvedValue({
        id: 'int-1',
        schemeId: 'sch-1',
        schemeCode: 'SCH-2026-01001',
        schemeName: eshramScheme.schemeName,
        interactionType: 'REDIRECTED_OFFICIAL_PORTAL',
        officialUrlVisited: 'https://eshram.gov.in/',
        notes: 'ok',
        createdAt: '2026-12-27T10:05:00Z',
      });
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <FeedbackProvider>
              <AuthContext.Provider value={unauthenticatedAuth}>
                <MemoryRouter initialEntries={['/worker-support/schemes']}>
                  <WorkerSupportProvider>
                    <WorkerSupportSchemesPage />
                  </WorkerSupportProvider>
                </MemoryRouter>
              </AuthContext.Provider>
            </FeedbackProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    expect(discoverSpy).toHaveBeenCalled();
    expect(container.textContent).toContain('No Location / GPS Permission Required');
    expect(container.textContent).toContain('e-Shram National Unorganised Worker Registration');
    expect(container.textContent).toContain('Applications are currently PAUSED');
    // Admin governance buttons must not appear in worker session
    expect(container.textContent).not.toContain('Add Official Scheme');

    // Open verified HTTPS official link on sch-1
    const portalButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent?.includes('Official Portal') || b.textContent?.includes('Official Notice')
    );
    expect(portalButtons.length).toBe(2);

    await act(async () => {
      portalButtons[0]?.click();
      await flush();
    });
    expect(openSpy).toHaveBeenCalledWith('https://eshram.gov.in/', '_blank', 'noopener,noreferrer');
    expect(interactSpy).toHaveBeenCalledWith(
      'sch-1',
      expect.objectContaining({
        interactionType: 'REDIRECTED_OFFICIAL_PORTAL',
        officialUrlVisited: 'https://eshram.gov.in/',
      }),
      undefined
    );

    // Clicking non-HTTPS link on sch-2 is blocked strictly in frontend before window.open
    openSpy.mockClear();
    await act(async () => {
      portalButtons[1]?.click();
      await flush();
    });
    expect(openSpy).not.toHaveBeenCalled();

    // Open scheme details modal & verify version history renders
    const detailBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Eligibility & Docs')
    );
    await act(async () => {
      detailBtn?.click();
      await flush();
    });
    expect(document.body.textContent).toContain('Immutable Version History');
    expect(document.body.textContent).toContain('Verified baseline catalogue ingestion');
  });

  it('shows Admin publication and status transition controls for PLATFORM_ADMIN operator view', async () => {
    vi.spyOn(workerSupportService, 'listEligibleWorkersForOperator').mockResolvedValue([sampleHome.worker]);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    vi.spyOn(workerSupportService, 'discoverSchemes').mockResolvedValue(sampleCatalogue);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <FeedbackProvider>
              <AuthContext.Provider value={adminAuth}>
                <MemoryRouter initialEntries={['/worker-support/schemes']}>
                  <WorkerSupportProvider>
                    <WorkerSupportSchemesPage />
                  </WorkerSupportProvider>
                </MemoryRouter>
              </AuthContext.Provider>
            </FeedbackProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    expect(container.textContent).toContain('Add Official Scheme');
    expect(container.textContent).toContain('Change Status');
  });
});
