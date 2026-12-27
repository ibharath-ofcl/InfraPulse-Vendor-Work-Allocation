// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { FeedbackProvider } from '../context/FeedbackContext';
import { I18nProvider } from '../i18n/DomTranslationObserver';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { AppSidebar } from '../components/layout/AppSidebar';
import { WorkerSupportLayout } from '../pages/workersupport/WorkerSupportLayout';
import { WorkerSupportProvider } from '../pages/workersupport/WorkerSupportContext';
import { WorkerSupportSchemesPage } from '../pages/workersupport/WorkerSupportSchemesPage';
import { WorkerSupportSavedPage } from '../pages/workersupport/WorkerSupportSavedPage';
import { WorkerSupportHelpPage } from '../pages/workersupport/WorkerSupportHelpPage';
import { FacilityExplorerView } from '../pages/workersupport/FacilityExplorerView';
import {
  getWorkerSupportToken,
  setWorkerSupportSession,
  workerSupportClient,
  workerSupportService,
} from '../services/workerSupportService';
import { setInMemoryToken } from '../services/api';
import { UserRole } from '../types';
import {
  NearbyFacilitiesResponse,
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

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 45));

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
  selectedSite: {
    assignmentId: 'asg-1',
    projectId: 'prj-1',
    projectCode: 'PRJ-001',
    projectName: 'Chennai Metro Phase II',
    projectType: 'ROAD_INFRASTRUCTURE',
    workZoneId: 'wz-1',
    zoneCode: 'WZ-600040-001',
    zoneName: 'Anna Nagar Sector A',
    pincode: '600040',
    locality: 'Anna Nagar',
    district: 'Chennai',
    state: 'Tamil Nadu',
    centerLatitude: 13.085,
    centerLongitude: 80.2101,
    geofenceRadiusMeters: 400,
    hasPolygonBoundary: false,
    boundaryPolygonJson: null,
    startDate: '2026-12-01',
    endDate: '2027-06-30',
    assignmentStatus: 'ACTIVE',
    requiredRole: 'MASON',
    selected: true,
  },
  activeSites: [],
  locationSourceOptions: ['ASSIGNED_CONSTRUCTION_SITE'],
  hasAssignedSiteCoordinates: true,
  profile: {
    preferredLanguage: 'en',
    preferredProjectId: 'prj-1',
    preferredWorkZoneId: 'wz-1',
    homeState: 'Tamil Nadu',
    currentState: 'Tamil Nadu',
    maritalStatus: null,
    dependentsCount: null,
    hasSchoolGoingChildren: null,
    housingSituation: 'RENTED',
    rationCardStatus: null,
    eshramRegistered: true,
    tnuwwbRegistered: true,
    bocwRegistered: null,
    bankAccountActive: true,
    aadhaarSeeded: true,
    disabilitySupportNeeded: null,
    annualIncomeBand: null,
    profileConsentGranted: true,
    consentVersion: 'WELFARE-PROFILE-DPDP-V1',
    consentedAt: '2026-12-27T12:00:00Z',
    updatedAt: '2026-12-27T12:00:00Z',
  },
  nearbyVerifiedFacilitiesCount: 3,
  savedFacilitiesCount: 1,
  activeSchemesCount: 15,
  recommendationsCount: 15,
  openIssueReportsCount: 0,
  unreadNotificationsCount: 0,
  recentNotifications: [],
  safetyNotice: 'Location is optional.',
};

describe('Phase 9 Frontend Security, Resilience & Portal Integrity Contract Tests', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const ls = createStorageMock();
    const ss = createStorageMock();
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: ss, configurable: true });
    setWorkerSupportSession(null, null);
    setInMemoryToken(null);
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
    setInMemoryToken(null);
  });

  it('redirects unauthenticated /worker-support visitors to /worker-support/login without leaking UI', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <I18nProvider>
            <FeedbackProvider>
              <MotionConfig reducedMotion="user">
                <AuthContext.Provider value={unauthenticatedAuth}>
                  <MemoryRouter initialEntries={['/worker-support/schemes']}>
                    <Routes>
                      <Route path="/worker-support/login" element={<div data-testid="worker-login-gate">Sign In Gate</div>} />
                      <Route path="/worker-support" element={<WorkerSupportLayout />}>
                        <Route path="schemes" element={<div data-testid="protected-schemes">Schemes Content</div>} />
                      </Route>
                    </Routes>
                  </MemoryRouter>
                </AuthContext.Provider>
              </MotionConfig>
            </FeedbackProvider>
          </I18nProvider>
        </ThemeProvider>
      );
      await flush();
    });

    expect(container.querySelector('[data-testid="worker-login-gate"]')?.textContent).toBe('Sign In Gate');
    expect(container.querySelector('[data-testid="protected-schemes"]')).toBeNull();
  });

  it('preserves strict 5-portal navigation in AppSidebar with zero 6th admin portal entry', async () => {
    const fiveRoles: UserRole[] = [
      'PLATFORM_ADMIN',
      'PROJECT_MANAGER',
      'VENDOR',
      'FIELD_ENGINEER',
      'FINANCE_OFFICER',
    ];

    for (const role of fiveRoles) {
      container = document.createElement('div');
      document.body.appendChild(container);
      root = createRoot(container);

      await act(async () => {
        root?.render(
          <ThemeProvider>
            <I18nProvider>
              <FeedbackProvider>
                <AuthContext.Provider
                  value={{
                    ...unauthenticatedAuth,
                    isAuthenticated: true,
                    user: {
                      id: `usr-${role}`,
                      fullName: role,
                      email: `${role.toLowerCase()}@infrapulse.gov.in`,
                      role,
                      status: 'ACTIVE',
                      preferredLanguage: 'en',
                    } as unknown as AuthContextType['user'],
                    hasPermission: () => true,
                  }}
                >
                  <MemoryRouter initialEntries={['/workertrust']}>
                    <AppSidebar collapsed={false} onToggleCollapse={vi.fn()} mobileOpen={false} onCloseMobile={vi.fn()} />
                  </MemoryRouter>
                </AuthContext.Provider>
              </FeedbackProvider>
            </I18nProvider>
          </ThemeProvider>
        );
        await flush();
      });

      expect(container.textContent).not.toContain('Worker Portal');
      expect(container.textContent).toContain('WorkerTrust');

      act(() => {
        root?.unmount();
      });
      root = null;
      container.remove();
      container = null;
    }
  });

  it('uses isolated worker token on workerSupportClient withCredentials=false and prefers worker scope over operator token', async () => {
    setInMemoryToken('operator-jwt-abc');
    setWorkerSupportSession('worker-jwt-xyz', sampleHome.worker);
    expect(getWorkerSupportToken()).toBe('worker-jwt-xyz');
    expect(workerSupportClient.defaults.withCredentials).toBe(false);

    let capturedAuthHeader: string | undefined;
    const origAdapter = workerSupportClient.defaults.adapter;
    workerSupportClient.defaults.adapter = async (config) => {
      capturedAuthHeader = String(config.headers?.Authorization ?? config.headers?.authorization ?? '');
      return {
        data: { success: true, data: sampleHome.worker },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      await workerSupportService.getMe();
      expect(capturedAuthHeader).toBe('Bearer worker-jwt-xyz');
    } finally {
      workerSupportClient.defaults.adapter = origAdapter;
    }
  });

  it('blocks insecure http/javascript official scheme URLs from window.open and allows verified https links safely', async () => {
    setWorkerSupportSession('wrk-token', sampleHome.worker);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    vi.spyOn(workerSupportService, 'recordSchemeInteraction').mockResolvedValue({
      id: 'int-1',
      schemeId: 'sch-bad',
      schemeCode: 'SCH-BAD',
      schemeName: 'Insecure Http Test Scheme',
      interactionType: 'REDIRECTED_OFFICIAL_PORTAL',
      officialUrlVisited: 'https://eshram.gov.in/',
      notes: null,
      createdAt: '2026-12-27T12:00:00Z',
    });

    const catalogue: SchemeCatalogueResponse = {
      schemes: [
        {
          id: 'sch-bad',
          schemeCode: 'SCH-HTTP-99',
          schemeName: 'Insecure Scheme Link Card',
          governmentLevel: 'CENTRAL',
          stateCode: null,
          stateName: null,
          departmentName: 'Ministry of Labour',
          category: 'UNORGANISED_WELFARE',
          shortSummary: 'Contains blocked http scheme link.',
          benefitsSummary: 'Benefit text',
          financialAssistanceSummary: null,
          eligibilitySummary: 'All workers',
          requiredDocuments: ['Card'],
          applicationSteps: ['Step 1'],
          officialWebsiteUrl: 'http://insecure.example.com/claim',
          officialApplicationUrl: 'javascript:alert(1)',
          helplineNumber: null,
          applicationMode: 'ONLINE_PORTAL',
          schemeStatus: 'ACTIVE',
          validFrom: null,
          validUntil: null,
          sourceReference: 'https://eshram.gov.in/',
          lastVerifiedAt: '2026-12-27T12:00:00Z',
          verifiedByName: 'Admin',
          currentVersion: 1,
          requestedLanguage: 'en',
          resolvedLanguage: 'en',
          localizedFallbackUsed: false,
          translationStatus: 'VERIFIED',
          verificationWarning: false,
          verificationWarningMessage: null,
          bookmarkedByWorker: false,
          workerReportedApplied: false,
          lastRedirectedAt: null,
          totalRedirectCount: 0,
          updatedAt: '2026-12-27T12:00:00Z',
        },
        {
          id: 'sch-ok',
          schemeCode: 'SCH-HTTPS-1',
          schemeName: 'e-Shram National Portal',
          governmentLevel: 'CENTRAL',
          stateCode: null,
          stateName: null,
          departmentName: 'Ministry of Labour',
          category: 'UNORGANISED_WELFARE',
          shortSummary: 'Official portal registration.',
          benefitsSummary: 'Social security card.',
          financialAssistanceSummary: 'Free registration',
          eligibilitySummary: 'Workers 16-59',
          requiredDocuments: ['Aadhaar'],
          applicationSteps: ['Register online'],
          officialWebsiteUrl: 'https://eshram.gov.in/',
          officialApplicationUrl: 'https://register.eshram.gov.in/',
          helplineNumber: '14434',
          applicationMode: 'ONLINE_PORTAL',
          schemeStatus: 'ACTIVE',
          validFrom: null,
          validUntil: null,
          sourceReference: 'https://eshram.gov.in/',
          lastVerifiedAt: '2026-12-27T12:00:00Z',
          verifiedByName: 'Admin',
          currentVersion: 1,
          requestedLanguage: 'en',
          resolvedLanguage: 'en',
          localizedFallbackUsed: false,
          translationStatus: 'VERIFIED',
          verificationWarning: false,
          verificationWarningMessage: null,
          bookmarkedByWorker: false,
          workerReportedApplied: false,
          lastRedirectedAt: null,
          totalRedirectCount: 0,
          updatedAt: '2026-12-27T12:00:00Z',
        },
      ],
      totalCount: 2,
      activeCount: 2,
      selectedLanguage: 'en',
      availableStates: [],
      availableCategories: ['UNORGANISED_WELFARE'],
      disclaimerNotice: 'Verify on official portal.',
    };
    vi.spyOn(workerSupportService, 'discoverSchemes').mockResolvedValue(catalogue);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <I18nProvider>
            <FeedbackProvider>
              <MotionConfig reducedMotion="user">
                <AuthContext.Provider value={unauthenticatedAuth}>
                  <MemoryRouter>
                    <WorkerSupportProvider>
                      <WorkerSupportSchemesPage />
                    </WorkerSupportProvider>
                  </MemoryRouter>
                </AuthContext.Provider>
              </MotionConfig>
            </FeedbackProvider>
          </I18nProvider>
        </ThemeProvider>
      );
      await flush();
      await flush();
    });

    const portalBtns = Array.from(container.querySelectorAll('button')).filter(
      (b) =>
        b.textContent?.includes('Official Portal') || b.textContent?.includes('Official Notice')
    );
    expect(portalBtns.length).toBe(2);

    // Click blocked http/javascript link button
    await act(async () => {
      portalBtns[0].click();
      await flush();
    });
    expect(openSpy).not.toHaveBeenCalled();

    // Click valid https scheme link button
    await act(async () => {
      portalBtns[1].click();
      await flush();
    });
    expect(openSpy).toHaveBeenCalledWith(
      'https://register.eshram.gov.in/',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('recovers cleanly from facility discovery rate-limit/offline errors and surfaces DB fallback notice', async () => {
    setWorkerSupportSession('wrk-token', sampleHome.worker);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);

    const fallbackPayload: NearbyFacilitiesResponse = {
      originLatitude: 13.085,
      originLongitude: 80.2101,
      originLabel: 'Anna Nagar Sector A',
      originSource: 'ASSIGNED_CONSTRUCTION_SITE',
      radiusKm: 5,
      totalCount: 1,
      dataSourceStatus: 'OSM_UNAVAILABLE_FALLBACK',
      osmSyncMessage: 'OSM Overpass rate-limited; serving verified local database cache.',
      facilities: [
        {
          id: 'fac-1',
          facilityCode: 'FAC-2026-01001',
          name: 'Anna Nagar Amma Unavagam Canteen',
          category: 'FOOD',
          subCategory: 'canteen',
          ownershipType: 'GOVERNMENT',
          description: 'Verified subsidised canteen',
          addressLine: '2nd Ave',
          locality: 'Anna Nagar',
          district: 'Chennai',
          state: 'Tamil Nadu',
          pincode: '600040',
          latitude: 13.0852,
          longitude: 80.2105,
          distanceMeters: 48,
          distanceKm: 0.05,
          savedByWorker: false,
          savedLabel: null,
          priceRangeLabel: 'INR 5 - INR 25',
          priceMinInr: 5,
          priceMaxInr: 25,
          vegetarianOption: true,
          nonVegetarianOption: false,
          operatingHours: '07:00 - 21:00',
          contactPhone: null,
          emergencyPhone: null,
          providerRating: null,
          providerReviewCount: null,
          availabilityStatus: 'CONFIRMED_AVAILABLE',
          availabilityConfirmedByProvider: true,
          dataProvider: 'ADMIN_CURATED',
          providerPlaceId: null,
          sourceUrl: null,
          verificationStatus: 'VERIFIED',
          lastVerifiedAt: '2026-12-27T12:00:00Z',
          openIssueCount: 0,
        },
      ],
    };

    const discoverSpy = vi
      .spyOn(workerSupportService, 'discoverFacilities')
      .mockRejectedValueOnce(new Error('429 Too Many Requests'))
      .mockRejectedValueOnce(new Error('429 Too Many Requests'))
      .mockResolvedValue(fallbackPayload);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <I18nProvider>
            <FeedbackProvider>
              <MotionConfig reducedMotion="user">
                <AuthContext.Provider value={unauthenticatedAuth}>
                  <MemoryRouter>
                    <WorkerSupportProvider>
                      <FacilityExplorerView
                        title="Nearby Places"
                        subtitle="Nearby explorer"
                        allowedCategories={['FOOD', 'HEALTHCARE', 'DRINKING_WATER']}
                      />
                    </WorkerSupportProvider>
                  </MemoryRouter>
                </AuthContext.Provider>
              </MotionConfig>
            </FeedbackProvider>
          </I18nProvider>
        </ThemeProvider>
      );
      await flush();
      await flush();
    });

    expect(discoverSpy).toHaveBeenCalled();

    const refreshBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Refresh from OpenStreetMap')
    );
    expect(refreshBtn).toBeTruthy();

    await act(async () => {
      refreshBtn?.click();
      await flush();
    });

    expect(container.textContent).toContain('Anna Nagar Amma Unavagam Canteen');
    expect(container.textContent).toContain('OSM Overpass rate-limited; serving verified local database cache.');
  });

  it('keeps WorkerSupportLayout header aligned across 2 rows with non-clipping category pills', async () => {
    vi.spyOn(workerSupportService, 'listEligibleWorkersForOperator').mockResolvedValue([sampleHome.worker]);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    vi.spyOn(workerSupportService, 'discoverSchemes').mockResolvedValue({
      schemes: [],
      totalCount: 0,
      activeCount: 17,
      selectedLanguage: 'en',
      availableStates: [],
      availableCategories: [],
      disclaimerNotice: 'Official schemes only.',
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <I18nProvider>
            <FeedbackProvider>
              <MotionConfig reducedMotion="user">
                <AuthContext.Provider
                  value={{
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
                    hasPermission: () => true,
                  }}
                >
                  <MemoryRouter initialEntries={['/worker-support/schemes']}>
                    <Routes>
                      <Route path="/worker-support" element={<WorkerSupportLayout />}>
                        <Route path="schemes" element={<WorkerSupportSchemesPage />} />
                      </Route>
                    </Routes>
                  </MemoryRouter>
                </AuthContext.Provider>
              </MotionConfig>
            </FeedbackProvider>
          </I18nProvider>
        </ThemeProvider>
      );
      await flush();
      await flush();
    });

    const header = container.querySelector('header');
    expect(header?.textContent).toContain('InfraPulse Worker Support');
    expect(header?.textContent).toContain('Back to Portal');
    expect(header?.textContent).toContain('PLATFORM_ADMIN');

    const nav = header?.querySelector('nav[aria-label="Worker Support Navigation"]');
    expect(nav?.className).toContain('flex-wrap');
    expect(nav?.querySelectorAll('a').length).toBe(9);

    const mainWrapper = container.querySelector('main > div');
    expect(mainWrapper?.className).toContain('max-w-[1360px]');

    const stateSelect = container.querySelector('[aria-label="Filter by state applicability"]');
    expect(stateSelect?.className).toContain('w-full');

    const categoriesGroup = container.querySelector('[aria-label="Scheme Categories"]');
    expect(categoriesGroup?.className).toContain('flex-wrap');
    expect(categoriesGroup?.className).not.toContain('overflow-x-auto');
  });

  it('uses CustomSelect without raw select elements in FacilityExplorerView and exposes operator controls', async () => {
    vi.spyOn(workerSupportService, 'listEligibleWorkersForOperator').mockResolvedValue([sampleHome.worker]);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    vi.spyOn(workerSupportService, 'discoverFacilities').mockResolvedValue({
      originLatitude: 13.085,
      originLongitude: 80.2101,
      originLabel: 'Anna Nagar Sector A',
      originSource: 'ASSIGNED_CONSTRUCTION_SITE',
      radiusKm: 5,
      totalCount: 1,
      dataSourceStatus: 'DB_CACHE_ONLY',
      osmSyncMessage: 'DB cache',
      facilities: [
        {
          id: 'fac-1',
          facilityCode: 'FAC-2026-01001',
          name: 'Anna Nagar Amma Unavagam Canteen',
          category: 'FOOD',
          subCategory: 'canteen',
          ownershipType: 'GOVERNMENT',
          description: 'Verified canteen',
          addressLine: '2nd Ave',
          locality: 'Anna Nagar',
          district: 'Chennai',
          state: 'Tamil Nadu',
          pincode: '600040',
          latitude: 13.0852,
          longitude: 80.2105,
          distanceMeters: 48,
          distanceKm: 0.05,
          savedByWorker: false,
          savedLabel: null,
          priceRangeLabel: 'INR 5 - INR 25',
          priceMinInr: 5,
          priceMaxInr: 25,
          vegetarianOption: true,
          nonVegetarianOption: false,
          operatingHours: '07:00 - 21:00',
          contactPhone: null,
          emergencyPhone: null,
          providerRating: null,
          providerReviewCount: null,
          availabilityStatus: 'CONFIRMED_AVAILABLE',
          availabilityConfirmedByProvider: true,
          dataProvider: 'ADMIN_CURATED',
          providerPlaceId: null,
          sourceUrl: null,
          verificationStatus: 'VERIFIED',
          lastVerifiedAt: '2026-12-27T12:00:00Z',
          openIssueCount: 0,
        },
      ],
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <I18nProvider>
            <FeedbackProvider>
              <MotionConfig reducedMotion="user">
                <AuthContext.Provider
                  value={{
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
                    hasPermission: () => true,
                  }}
                >
                  <MemoryRouter>
                    <WorkerSupportProvider>
                      <FacilityExplorerView
                        title="Nearby Places"
                        subtitle="Nearby explorer"
                        allowedCategories={['FOOD', 'HEALTHCARE', 'DRINKING_WATER']}
                      />
                    </WorkerSupportProvider>
                  </MemoryRouter>
                </AuthContext.Provider>
              </MotionConfig>
            </FeedbackProvider>
          </I18nProvider>
        </ThemeProvider>
      );
      await flush();
      await flush();
    });

    expect(container.querySelectorAll('select').length).toBe(0);
    expect(container.textContent).toContain('Add Facility');
    expect(container.textContent).toContain('Verify');
  });

  it('guards SavedPage and HelpPage from calling worker-scoped endpoints before operator workerId resolves', async () => {
    vi.spyOn(workerSupportService, 'listEligibleWorkersForOperator').mockResolvedValue([]);
    const savedSpy = vi.spyOn(workerSupportService, 'listSavedFacilities').mockResolvedValue([]);
    const issuesSpy = vi.spyOn(workerSupportService, 'listMyIssues').mockResolvedValue([]);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <I18nProvider>
            <FeedbackProvider>
              <MotionConfig reducedMotion="user">
                <AuthContext.Provider
                  value={{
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
                    hasPermission: () => true,
                  }}
                >
                  <MemoryRouter>
                    <WorkerSupportProvider>
                      <WorkerSupportSavedPage />
                      <WorkerSupportHelpPage />
                    </WorkerSupportProvider>
                  </MemoryRouter>
                </AuthContext.Provider>
              </MotionConfig>
            </FeedbackProvider>
          </I18nProvider>
        </ThemeProvider>
      );
      await flush();
      await flush();
    });

    expect(savedSpy).not.toHaveBeenCalled();
    expect(issuesSpy).not.toHaveBeenCalled();
  });
});
