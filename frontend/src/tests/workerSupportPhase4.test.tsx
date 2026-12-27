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
import { WorkerSupportMap } from '../components/maps/WorkerSupportMap';
import { WorkerSupportLoginPage } from '../pages/workersupport/WorkerSupportLoginPage';
import { WorkerSupportHomePage } from '../pages/workersupport/WorkerSupportHomePage';
import { WorkerSupportProvider } from '../pages/workersupport/WorkerSupportContext';
import { WorkerSupportNearbyPage } from '../pages/workersupport/WorkerSupportExplorerPages';
import { setWorkerSupportSession, workerSupportService } from '../services/workerSupportService';
import {
  OSM_FALLBACK_TILE_URL,
  OSM_PRIMARY_TILE_URL,
} from '../utils/mapGeometry';
import {
  FacilityDirectionsResponse,
  FacilityItem,
  NearbyFacilitiesResponse,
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
    jobRole: 'EXCAVATOR_OPERATOR',
    status: 'ACTIVE_ON_SITE',
    vendorId: 'vnd-1',
    vendorName: 'ABC Infrastructure Services',
    preferredLanguage: 'en',
  },
  selectedSite: {
    assignmentId: 'asn-1',
    projectId: 'prj-1',
    projectCode: 'PRJ-CHE-101',
    projectName: 'Chennai Fiber Network Expansion',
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
    requiredRole: 'EXCAVATOR_OPERATOR',
    selected: true,
  },
  activeSites: [
    {
      assignmentId: 'asn-1',
      projectId: 'prj-1',
      projectCode: 'PRJ-CHE-101',
      projectName: 'Chennai Fiber Network Expansion',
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
      requiredRole: 'EXCAVATOR_OPERATOR',
      selected: true,
    },
    {
      assignmentId: 'asn-2',
      projectId: 'prj-1',
      projectCode: 'PRJ-CHE-101',
      projectName: 'Chennai Fiber Network Expansion',
      projectType: 'FIBER_OPTIC',
      workZoneId: 'wz-2',
      zoneCode: 'WZ-600040-002',
      zoneName: 'Anna Nagar Sector B',
      pincode: '600040',
      locality: 'Anna Nagar East',
      district: 'Chennai',
      state: 'Tamil Nadu',
      centerLatitude: 13.088,
      centerLongitude: 80.218,
      geofenceRadiusMeters: 450,
      hasPolygonBoundary: false,
      boundaryPolygonJson: null,
      startDate: '2026-12-05',
      endDate: '2027-02-01',
      assignmentStatus: 'ACTIVE',
      requiredRole: 'EXCAVATOR_OPERATOR',
      selected: false,
    },
  ],
  locationSourceOptions: [
    'ASSIGNED_CONSTRUCTION_SITE',
    'CURRENT_LOCATION_OPT_IN',
    'MANUAL_LOCATION_SEARCH',
  ],
  hasAssignedSiteCoordinates: true,
  profile: {
    preferredLanguage: 'en',
    preferredProjectId: 'prj-1',
    preferredWorkZoneId: 'wz-1',
    homeState: null,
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
  nearbyVerifiedFacilitiesCount: 8,
  savedFacilitiesCount: 1,
  activeSchemesCount: 0,
  recommendationsCount: 0,
  openIssueReportsCount: 0,
  unreadNotificationsCount: 0,
  recentNotifications: [],
  safetyNotice: 'Location permission is optional.',
};

const sampleFacilities: FacilityItem[] = [
  {
    id: 'fac-1',
    facilityCode: 'FAC-2026-01001',
    name: 'Amma Unavagam Canteen',
    category: 'FOOD',
    subCategory: 'canteen',
    ownershipType: 'GOVERNMENT',
    description: 'Subsidized meals',
    addressLine: '2nd Avenue Main Rd',
    locality: 'Anna Nagar',
    district: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    latitude: 13.0856,
    longitude: 80.2124,
    distanceMeters: 260,
    distanceKm: 0.26,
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
    providerRating: 4.3,
    providerReviewCount: 142,
    availabilityStatus: 'CONFIRMED_AVAILABLE',
    availabilityConfirmedByProvider: true,
    dataProvider: 'ADMIN_CURATED',
    providerPlaceId: null,
    sourceUrl: null,
    verificationStatus: 'VERIFIED',
    lastVerifiedAt: '2026-12-27T08:00:00Z',
    openIssueCount: 0,
  },
  {
    id: 'fac-2',
    facilityCode: 'FAC-2026-01002',
    name: 'Worker Rental Hostel Block',
    category: 'ACCOMMODATION',
    subCategory: 'hostel',
    ownershipType: 'PRIVATE',
    description: 'Short stay bunks',
    addressLine: 'Villivakkam High Rd',
    locality: 'Villivakkam',
    district: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600049',
    latitude: 13.095,
    longitude: 80.209,
    distanceMeters: 1120,
    distanceKm: 1.12,
    savedByWorker: false,
    savedLabel: null,
    priceRangeLabel: 'INR 180 / night',
    priceMinInr: 180,
    priceMaxInr: 250,
    vegetarianOption: null,
    nonVegetarianOption: null,
    operatingHours: '24 Hours',
    contactPhone: '+91 44 2615 4401',
    emergencyPhone: null,
    providerRating: null,
    providerReviewCount: null,
    availabilityStatus: 'UNKNOWN',
    availabilityConfirmedByProvider: false,
    dataProvider: 'OSM_OVERPASS',
    providerPlaceId: 'osm:node/8811',
    sourceUrl: 'https://www.openstreetmap.org/node/8811',
    verificationStatus: 'UNVERIFIED',
    lastVerifiedAt: null,
    openIssueCount: 0,
  },
  {
    id: 'fac-3',
    facilityCode: 'FAC-2026-01005',
    name: 'Community Water Tap (OSM)',
    category: 'DRINKING_WATER',
    subCategory: 'drinking_water',
    ownershipType: 'UNKNOWN',
    description: null,
    addressLine: '3rd Main Rd',
    locality: 'Anna Nagar',
    district: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600040',
    latitude: 13.0849,
    longitude: 80.2111,
    distanceMeters: 110,
    distanceKm: 0.11,
    savedByWorker: true,
    savedLabel: 'Gate Tap',
    priceRangeLabel: null,
    priceMinInr: null,
    priceMaxInr: null,
    vegetarianOption: null,
    nonVegetarianOption: null,
    operatingHours: null,
    contactPhone: null,
    emergencyPhone: null,
    providerRating: null,
    providerReviewCount: null,
    availabilityStatus: 'UNKNOWN',
    availabilityConfirmedByProvider: false,
    dataProvider: 'OSM_OVERPASS',
    providerPlaceId: 'osm:node/8822',
    sourceUrl: 'https://www.openstreetmap.org/node/8822',
    verificationStatus: 'UNVERIFIED',
    lastVerifiedAt: null,
    openIssueCount: 0,
  },
];

describe('Phase 4 Worker Support Frontend & Leaflet/OSM Reuse', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: storageMock, configurable: true });
    setWorkerSupportSession('worker-test-jwt', sampleHome.worker);
  });

  afterEach(() => {
    setWorkerSupportSession(null, null);
    vi.restoreAllMocks();
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
  });

  it('uses shared OpenStreetMap tile configuration exclusively in WorkerSupportMap', () => {
    expect(OSM_PRIMARY_TILE_URL).toContain('tile.openstreetmap.org');
    expect(OSM_PRIMARY_TILE_URL).not.toContain('googleapis');
    expect(OSM_PRIMARY_TILE_URL).not.toContain('mapbox');
    expect(OSM_FALLBACK_TILE_URL).toContain('cartocdn');

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <ThemeProvider>
          <WorkerSupportMap
            site={sampleHome.selectedSite}
            facilities={sampleFacilities}
            selectedFacilityId="fac-1"
          />
        </ThemeProvider>
      );
    });

    const region = container.querySelector('[role="region"][aria-label="Worker Support Essential Facilities Map"]');
    expect(region).toBeTruthy();
    expect(container.textContent).toContain('Cluster');
    expect(container.textContent).toContain('Site Zone');
  });

  it('submits WorkerTrust Worker Code and Mobile sign-in cleanly on WorkerSupportLoginPage', async () => {
    const authSpy = vi.spyOn(workerSupportService, 'createSession').mockResolvedValue({
      accessToken: 'jwt-123',
      tokenType: 'Bearer',
      expiresInSeconds: 28800,
      worker: sampleHome.worker,
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <ThemeProvider>
          <MotionConfig reducedMotion="always">
            <MemoryRouter>
              <WorkerSupportLoginPage />
            </MemoryRouter>
          </MotionConfig>
        </ThemeProvider>
      );
    });

    const codeInput = container.querySelector('#ws-worker-code') as HTMLInputElement;
    const mobileInput = container.querySelector('#ws-mobile') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(codeInput, 'INF-WRK-2026-000001');
      codeInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter?.call(mobileInput, '9845122334');
      mobileInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });

    expect(authSpy).toHaveBeenCalledWith('INF-WRK-2026-000001', '9845122334');
  });

  it('renders WorkerSupportHomePage assigned site and switches multi-site cleanly without requiring GPS', async () => {
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    const switchSpy = vi.spyOn(workerSupportService, 'selectActiveSite').mockResolvedValue({
      ...sampleHome,
      selectedSite: sampleHome.activeSites[1],
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <MotionConfig reducedMotion="always">
            <FeedbackProvider>
              <AuthContext.Provider value={unauthenticatedAuth}>
                <MemoryRouter>
                  <WorkerSupportProvider>
                    <WorkerSupportHomePage />
                  </WorkerSupportProvider>
                </MemoryRouter>
              </AuthContext.Provider>
            </FeedbackProvider>
          </MotionConfig>
        </ThemeProvider>
      );
      await flush();
    });

    expect(container.textContent).toContain('Chennai Fiber Network Expansion');
    expect(container.textContent).toContain('Anna Nagar Sector A');
    expect(container.textContent).toContain('Location permission is optional');

    const switchBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Anna Nagar Sector B')
    );
    expect(switchBtn).toBeTruthy();

    await act(async () => {
      switchBtn?.click();
      await flush();
    });

    expect(switchSpy).toHaveBeenCalledWith('prj-1', 'wz-2', undefined);
  });

  it('displays distance filters, honest unverified water/room labels, and OSRM/Haversine directions', async () => {
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    const discoverSpy = vi.spyOn(workerSupportService, 'discoverFacilities').mockResolvedValue({
      originLatitude: 13.085,
      originLongitude: 80.2101,
      originLabel: 'Anna Nagar Sector A (600040)',
      originSource: 'ASSIGNED_CONSTRUCTION_SITE',
      radiusKm: 5,
      totalCount: 3,
      dataSourceStatus: 'DB_CACHE_ONLY',
      osmSyncMessage: 'Serving persisted facilities.',
      facilities: sampleFacilities,
    } as NearbyFacilitiesResponse);

    const mockDirections: FacilityDirectionsResponse = {
      facilityId: 'fac-1',
      facilityCode: 'FAC-2026-01001',
      facilityName: 'Amma Unavagam Canteen',
      facilityAddress: '2nd Avenue Main Rd, Anna Nagar, Chennai',
      originLatitude: 13.085,
      originLongitude: 80.2101,
      destinationLatitude: 13.0856,
      destinationLongitude: 80.2124,
      travelMode: 'WALKING',
      routeStatus: 'HAVERSINE_STRAIGHT_LINE_FALLBACK',
      distanceMeters: 260,
      distanceKm: 0.26,
      durationSeconds: null,
      polylinePoints: [
        { lat: 13.085, lng: 80.2101 },
        { lat: 13.0856, lng: 80.2124 },
      ],
      routeGeoJsonCoordinates: [
        [80.2101, 13.085],
        [80.2124, 13.0856],
      ],
      alternativeRoutes: [],
      osmDirectionsUrl: 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=13.085%2C80.2101%3B13.0856%2C80.2124',
      geoUri: 'geo:13.085600,80.212400?q=13.085600,80.212400(Amma+Unavagam+Canteen)',
      fallbackNotice: 'Turn-by-turn road routing is temporarily unavailable.',
    };
    const dirSpy = vi.spyOn(workerSupportService, 'getDirections').mockResolvedValue(mockDirections);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <ThemeProvider>
          <MotionConfig reducedMotion="always">
            <FeedbackProvider>
              <AuthContext.Provider value={unauthenticatedAuth}>
                <MemoryRouter>
                  <WorkerSupportProvider>
                    <WorkerSupportNearbyPage />
                  </WorkerSupportProvider>
                </MemoryRouter>
              </AuthContext.Provider>
            </FeedbackProvider>
          </MotionConfig>
        </ThemeProvider>
      );
      await flush();
      await flush();
    });

    // Honesty assertions: unverified room & unverified drinking water must never fabricate confirmed safety/availability
    expect(container.textContent).toContain('Availability Unconfirmed — Verify with provider');
    expect(container.textContent).toContain('Unverified Water Source');

    // Distance filter button triggers query with exact radiusKm
    const btn3km = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === '3 km'
    );
    expect(btn3km).toBeTruthy();
    await act(async () => {
      btn3km?.click();
      await flush();
    });
    expect(discoverSpy).toHaveBeenCalledWith(expect.objectContaining({ radiusKm: 3 }));

    // Trigger Directions and verify OpenStreetMap & geo: links + honest straight-line notice
    const dirBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Directions')
    );
    expect(dirBtn).toBeTruthy();
    await act(async () => {
      dirBtn?.click();
      await flush();
    });

    expect(dirSpy).toHaveBeenCalled();
    expect(container.textContent).toContain('Straight-line fallback');
    const osmLink = container.querySelector('a[href*="openstreetmap.org/directions"]');
    const geoLink = container.querySelector('a[href^="geo:"]');
    expect(osmLink).toBeTruthy();
    expect(geoLink).toBeTruthy();
  });
});
