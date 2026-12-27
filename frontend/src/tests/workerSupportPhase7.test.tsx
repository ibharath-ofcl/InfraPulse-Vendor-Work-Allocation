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
import { WorkerSupportAssistantPage } from '../pages/workersupport/WorkerSupportAssistantPage';
import { setWorkerSupportSession, workerSupportService } from '../services/workerSupportService';
import {
  WelfareAssistantLogItem,
  WelfareAssistantQueryResponse,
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
    assignmentId: 'asn-1',
    projectId: 'prj-1',
    projectCode: 'PRJ-01',
    projectName: 'Anna Nagar Corridor',
    projectType: 'FIBER_OPTIC',
    workZoneId: 'wz-1',
    zoneCode: 'WZ-600040-001',
    zoneName: 'Anna Nagar Sector A',
    pincode: '600040',
    locality: 'Anna Nagar',
    district: 'Chennai',
    state: 'Tamil Nadu',
    centerLatitude: 13.085,
    centerLongitude: 80.2101,
    geofenceRadiusMeters: 500,
    hasPolygonBoundary: false,
    boundaryPolygonJson: null,
    startDate: '2026-12-01',
    endDate: '2027-01-30',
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
    eshramRegistered: null,
    tnuwwbRegistered: null,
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
  nearbyVerifiedFacilitiesCount: 6,
  savedFacilitiesCount: 1,
  activeSchemesCount: 16,
  recommendationsCount: 16,
  openIssueReportsCount: 0,
  unreadNotificationsCount: 0,
  recentNotifications: [],
  safetyNotice: 'Verified site.',
};

const sampleHistory: WelfareAssistantLogItem[] = [
  {
    id: 'log-prev-1',
    detectedIntent: 'NEARBY_FOOD',
    groundingMode: 'AI_SERVICE_GROUNDED',
    languageCode: 'en',
    queryText: 'Show affordable canteens near site',
    answerText: 'Anna Nagar Amma Unavagam Canteen (FAC-2026-01001, GOVERNMENT, VERIFIED) — 0.45 km away',
    referencedFacilityIds: ['fac-1'],
    referencedSchemeIds: [],
    createdAt: '2026-12-27T11:30:00Z',
  },
];

const sampleQueryResponse: WelfareAssistantQueryResponse = {
  logId: 'log-2',
  detectedIntent: 'HEALTHCARE_EMERGENCY',
  groundingMode: 'SPRING_DETERMINISTIC_FALLBACK',
  languageCode: 'en',
  queryText: 'Nearest government hospital and emergency number',
  answerText: 'Emergency helpline is 108 (Ambulance) or 112. Kilpauk Government Medical College Hospital (3.80 km).',
  citedFacilities: [
    {
      id: 'fac-2',
      facilityCode: 'FAC-2026-01004',
      name: 'Kilpauk Government Medical College Hospital',
      category: 'HEALTHCARE',
      subCategory: 'government_hospital',
      ownershipType: 'GOVERNMENT',
      description: '24x7 emergency hospital',
      addressLine: 'Kilpauk',
      locality: 'Kilpauk',
      district: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600010',
      latitude: 13.0785,
      longitude: 80.2432,
      distanceMeters: 3800,
      distanceKm: 3.8,
      savedByWorker: false,
      savedLabel: null,
      priceRangeLabel: 'Government Free Care',
      priceMinInr: 0,
      priceMaxInr: 0,
      vegetarianOption: null,
      nonVegetarianOption: null,
      operatingHours: '24 Hours',
      contactPhone: '+91 44 2836 4951',
      emergencyPhone: '108',
      providerRating: 4.4,
      providerReviewCount: 310,
      availabilityStatus: 'CONFIRMED_AVAILABLE',
      availabilityConfirmedByProvider: true,
      dataProvider: 'ADMIN_CURATED',
      providerPlaceId: null,
      sourceUrl: null,
      verificationStatus: 'VERIFIED',
      lastVerifiedAt: '2026-12-27T10:00:00Z',
      openIssueCount: 0,
    },
  ],
  citedSchemes: [],
  suggestedActions: [
    { label: 'Call Ambulance (108)', actionType: 'PHONE_CALL', target: 'tel:108' },
  ],
  followUpPrompts: ['Show safe drinking water points'],
  groundingDisclaimer: 'Grounded strictly in verified InfraPulse facilities and catalogued schemes.',
  createdAt: '2026-12-27T12:15:00Z',
};

describe('Phase 7 Grounded Welfare Assistant Page', () => {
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

  it('loads persisted history, submits queries, displays grounding badge, and renders cited verified cards', async () => {
    setWorkerSupportSession('worker-token', sampleHome.worker);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    vi.spyOn(workerSupportService, 'getAssistantHistory').mockResolvedValue(sampleHistory);
    const querySpy = vi
      .spyOn(workerSupportService, 'queryAssistant')
      .mockResolvedValue(sampleQueryResponse);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <FeedbackProvider>
              <AuthContext.Provider value={unauthenticatedAuth}>
                <MemoryRouter initialEntries={['/worker-support/assistant']}>
                  <WorkerSupportProvider>
                    <WorkerSupportAssistantPage />
                  </WorkerSupportProvider>
                </MemoryRouter>
              </AuthContext.Provider>
            </FeedbackProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    expect(container.textContent).toContain('Show affordable canteens near site');
    expect(container.textContent).toContain('AI Service Grounded');

    const input = container.querySelector(
      'input[aria-label="Ask Worker Welfare Assistant"]'
    ) as HTMLInputElement;
    expect(input).toBeTruthy();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'Emergency hospital near construction site');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await flush();
    });

    const form = container.querySelector('form') as HTMLFormElement;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });

    expect(querySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryText: 'Emergency hospital near construction site',
        languageCode: 'en',
        lat: 13.085,
        lng: 80.2101,
      }),
      undefined
    );
    expect(container.textContent).toContain('Deterministic Fallback');
    expect(container.textContent).toContain('Kilpauk Government Medical College Hospital');
    expect(container.textContent).toContain('Call Ambulance (108)');
  });
});
