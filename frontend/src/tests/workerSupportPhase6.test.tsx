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
import { WorkerSupportRecommendationsPage } from '../pages/workersupport/WorkerSupportRecommendationsPage';
import { setWorkerSupportSession, workerSupportService } from '../services/workerSupportService';
import {
  WorkerRecommendationsResponse,
  WorkerSupportHomeResponse,
  WorkerSupportProfileResponse,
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
  selectedSite: null,
  activeSites: [],
  locationSourceOptions: ['ASSIGNED_CONSTRUCTION_SITE', 'CURRENT_LOCATION_OPT_IN', 'MANUAL_LOCATION_SEARCH'],
  hasAssignedSiteCoordinates: false,
  profile: {
    preferredLanguage: 'en',
    preferredProjectId: null,
    preferredWorkZoneId: null,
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
  nearbyVerifiedFacilitiesCount: 4,
  savedFacilitiesCount: 0,
  activeSchemesCount: 16,
  recommendationsCount: 0,
  openIssueReportsCount: 0,
  unreadNotificationsCount: 0,
  recentNotifications: [],
  safetyNotice: 'Consent optional.',
};

const unconsentedProfile: WorkerSupportProfileResponse = {
  profile: sampleHome.profile,
  workerCode: 'INF-WRK-2026-000001',
  workerName: 'Ramesh Kumar',
  computedAgeYears: 30,
  assignedSiteState: 'Tamil Nadu',
  consentPolicyVersion: 'WELFARE-PROFILE-DPDP-V1',
  consentNotice: 'Raw Aadhaar numbers and biometrics are never stored.',
};

const consentedProfile: WorkerSupportProfileResponse = {
  ...unconsentedProfile,
  profile: {
    ...sampleHome.profile,
    homeState: 'Tamil Nadu',
    currentState: 'Tamil Nadu',
    housingSituation: 'RENTED',
    bankAccountActive: true,
    aadhaarSeeded: true,
    profileConsentGranted: true,
    consentVersion: 'WELFARE-PROFILE-DPDP-V1',
    consentedAt: '2026-12-27T12:00:00Z',
    updatedAt: '2026-12-27T12:00:00Z',
  },
};

const sampleRecommendations: WorkerRecommendationsResponse = {
  profileConsentGranted: true,
  workerCode: 'INF-WRK-2026-000001',
  workerName: 'Ramesh Kumar',
  workerAgeYears: 30,
  homeState: 'Tamil Nadu',
  currentState: 'Tamil Nadu',
  lastEvaluatedAt: '2026-12-27T12:00:00Z',
  totalEvaluatedCount: 2,
  tierCounts: {
    LIKELY_ELIGIBLE: 1,
    POTENTIALLY_ELIGIBLE: 0,
    MISSING_REQUIREMENTS: 0,
    CHECK_OFFICIAL_PORTAL: 0,
    NOT_ELIGIBLE: 1,
  },
  recommendations: [
    {
      id: 'rec-1',
      schemeId: 'sch-1',
      schemeCode: 'SCH-2026-01001',
      schemeName: 'e-Shram National Unorganised Worker Registration',
      governmentLevel: 'CENTRAL',
      stateCode: null,
      stateName: 'All India (Central)',
      departmentName: 'Ministry of Labour & Employment',
      category: 'UNORGANISED_WELFARE',
      schemeStatus: 'ACTIVE',
      applicationMode: 'HYBRID',
      shortSummary: 'National UAN card.',
      financialAssistanceSummary: 'Free portal registration.',
      officialWebsiteUrl: 'https://eshram.gov.in/',
      officialApplicationUrl: 'https://eshram.gov.in/',
      helplineNumber: '14434',
      evaluatedSchemeVersion: 1,
      schemeUpdatedSinceEvaluation: false,
      eligibilityTier: 'LIKELY_ELIGIBLE',
      matchedRules: [
        'Age 30 satisfies 16–59 years requirement.',
        'Active savings / DBT bank account available.',
      ],
      missingRequirements: [],
      ruleExplanation: 'Age, construction trade, and bank readiness align cleanly with e-Shram.',
      bookmarkedByWorker: false,
      workerReportedApplied: false,
      totalRedirectCount: 0,
      evaluatedAt: '2026-12-27T12:00:00Z',
    },
    {
      id: 'rec-2',
      schemeId: 'sch-2',
      schemeCode: 'SCH-2026-01003',
      schemeName: 'TNCWWB Old-Age & Family Pension Scheme',
      governmentLevel: 'STATE',
      stateCode: 'TN',
      stateName: 'Tamil Nadu',
      departmentName: 'TNCWWB',
      category: 'PENSION_SOCIAL_SECURITY',
      schemeStatus: 'ACTIVE',
      applicationMode: 'HYBRID',
      shortSummary: 'Monthly pension from age 60.',
      financialAssistanceSummary: 'Statutory monthly DBT pension.',
      officialWebsiteUrl: 'https://tnuwwb.tn.gov.in/',
      officialApplicationUrl: 'https://tnuwwb.tn.gov.in/',
      helplineNumber: '1800-425-3993',
      evaluatedSchemeVersion: 1,
      schemeUpdatedSinceEvaluation: false,
      eligibilityTier: 'NOT_ELIGIBLE',
      matchedRules: ['Applicable in Tamil Nadu.'],
      missingRequirements: ['Board old-age retirement pension begins at age 60 years (recorded age: 30).'],
      ruleExplanation: 'Current age is below 60 years.',
      bookmarkedByWorker: false,
      workerReportedApplied: false,
      totalRedirectCount: 0,
      evaluatedAt: '2026-12-27T12:00:00Z',
    },
  ],
  transparencyNotice: 'No AI guesses or arbitrary percentage scores.',
};

describe('Phase 6 Explainable Eligibility Wizard & Recommendations', () => {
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

  it('requires explicit DPDP consent in wizard, computes explainable rule cards, and tracks official redirect', async () => {
    setWorkerSupportSession('worker-token', sampleHome.worker);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    vi.spyOn(workerSupportService, 'getProfile')
      .mockResolvedValueOnce(unconsentedProfile)
      .mockResolvedValue(consentedProfile);
    const recSpy = vi
      .spyOn(workerSupportService, 'getRecommendations')
      .mockResolvedValueOnce({
        profileConsentGranted: false,
        workerCode: sampleHome.worker.workerCode,
        workerName: sampleHome.worker.fullName,
        workerAgeYears: 30,
        homeState: null,
        currentState: 'Tamil Nadu',
        lastEvaluatedAt: null,
        totalEvaluatedCount: 0,
        tierCounts: {},
        recommendations: [],
        transparencyNotice: 'Opt in required.',
      })
      .mockResolvedValue(sampleRecommendations);

    const updateSpy = vi
      .spyOn(workerSupportService, 'updateProfile')
      .mockResolvedValue(consentedProfile);
    const interactSpy = vi
      .spyOn(workerSupportService, 'recordSchemeInteraction')
      .mockResolvedValue({
        id: 'int-rec-1',
        schemeId: 'sch-1',
        schemeCode: 'SCH-2026-01001',
        schemeName: 'e-Shram',
        interactionType: 'REDIRECTED_OFFICIAL_PORTAL',
        officialUrlVisited: 'https://eshram.gov.in/',
        notes: 'redirect',
        createdAt: '2026-12-27T12:01:00Z',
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
                <MemoryRouter initialEntries={['/worker-support/recommendations']}>
                  <WorkerSupportProvider>
                    <WorkerSupportRecommendationsPage />
                  </WorkerSupportProvider>
                </MemoryRouter>
              </AuthContext.Provider>
            </FeedbackProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    // Starts on opt-in wizard when unconsented
    expect(container.textContent).toContain('WELFARE-PROFILE-DPDP-V1');
    const submitBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save Consent & Compute Eligible Schemes')
    );

    // Submitting without checking consent does NOT call updateProfile
    await act(async () => {
      submitBtn?.click();
      await flush();
    });
    expect(updateSpy).not.toHaveBeenCalled();

    // Check consent box and submit
    const consentCheckbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(consentCheckbox).toBeTruthy();
    await act(async () => {
      consentCheckbox.click();
      await flush();
    });
    await act(async () => {
      submitBtn?.click();
      await flush();
    });

    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ profileConsentGranted: true }),
      undefined
    );
    expect(recSpy).toHaveBeenCalled();
    expect(container.textContent).toContain('Likely Eligible');
    expect(container.textContent).toContain('Not Eligible');
    expect(container.textContent).toContain('Age 30 satisfies 16–59 years requirement.');
    expect(container.textContent).toContain('Board old-age retirement pension begins at age 60 years');
    expect(container.textContent).not.toContain('% Match');

    // Click verified HTTPS official portal redirect
    const applyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Verify & Apply on Official Portal')
    );
    await act(async () => {
      applyBtn?.click();
      await flush();
    });
    expect(interactSpy).toHaveBeenCalledWith(
      'sch-1',
      expect.objectContaining({
        interactionType: 'REDIRECTED_OFFICIAL_PORTAL',
        officialUrlVisited: 'https://eshram.gov.in/',
      }),
      undefined
    );
    expect(openSpy).toHaveBeenCalledWith('https://eshram.gov.in/', '_blank', 'noopener,noreferrer');
  });
});
