// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { FeedbackProvider } from '../context/FeedbackContext';
import { I18nProvider } from '../i18n/DomTranslationObserver';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { ReadAloudButton } from '../components/workersupport/ReadAloudButton';
import { WorksiteWelfarePanel } from '../pages/workertrust/components/WorksiteWelfarePanel';
import { WorkerSupportProvider } from '../pages/workersupport/WorkerSupportContext';
import { WelfareAssistantChatWidget } from '../pages/workersupport/WelfareAssistantChatWidget';
import {
  WORKER_SUPPORT_LANGUAGES,
  getWorkerSupportCopy,
} from '../pages/workersupport/workerSupportCopy';
import { resolveSpeechLocale } from '../utils/workerSpeech';
import { setWorkerSupportSession, workerSupportService } from '../services/workerSupportService';
import { workZoneService } from '../services/workZoneService';
import { ProjectResponse } from '../types/project';
import {
  FacilityIssueReportItem,
  WorkerSupportHomeResponse,
  WorksiteWelfareChecklistItem,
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
    preferredLanguage: 'ta',
  },
  selectedSite: null,
  activeSites: [],
  locationSourceOptions: ['ASSIGNED_CONSTRUCTION_SITE'],
  hasAssignedSiteCoordinates: false,
  profile: {
    preferredLanguage: 'ta',
    preferredProjectId: null,
    preferredWorkZoneId: null,
    homeState: 'Tamil Nadu',
    currentState: 'Tamil Nadu',
    maritalStatus: null,
    dependentsCount: null,
    hasSchoolGoingChildren: null,
    housingSituation: 'RENTED',
    rationCardStatus: null,
    eshramRegistered: null,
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
  nearbyVerifiedFacilitiesCount: 4,
  savedFacilitiesCount: 1,
  activeSchemesCount: 16,
  recommendationsCount: 16,
  openIssueReportsCount: 0,
  unreadNotificationsCount: 0,
  recentNotifications: [],
  safetyNotice: 'Location optional.',
};

describe('Phase 8 Multilingual Localization, Read-Aloud TTS & 5-Portal Welfare Panel', () => {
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

  it('provides curated Worker Support copy and BCP-47 speech locales for all 6 languages', () => {
    expect(WORKER_SUPPORT_LANGUAGES.map((l) => l.code)).toEqual([
      'en',
      'ta',
      'te',
      'hi',
      'ml',
      'kn',
    ]);
    WORKER_SUPPORT_LANGUAGES.forEach((lang) => {
      const copy = getWorkerSupportCopy(lang.code);
      expect(copy.navHome.length).toBeGreaterThan(1);
      expect(copy.navSchemes.length).toBeGreaterThan(2);
      expect(copy.emergencyStripText).toContain('108');
      expect(resolveSpeechLocale(lang.code)).toBe(`${lang.code}-IN`);
    });
  });

  it('invokes Web Speech API synthesis with localized language code and handles missing SpeechRecognition gracefully', async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    class FakeUtterance {
      text: string;
      lang = 'en-IN';
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: speakMock, cancel: cancelMock },
      configurable: true,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: FakeUtterance,
      configurable: true,
    });

    setWorkerSupportSession('worker-token', sampleHome.worker);
    vi.spyOn(workerSupportService, 'getHome').mockResolvedValue(sampleHome);
    vi.spyOn(workerSupportService, 'getAssistantHistory').mockResolvedValue([]);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <I18nProvider>
              <FeedbackProvider>
                <AuthContext.Provider value={unauthenticatedAuth}>
                  <MemoryRouter>
                    <ReadAloudButton
                      text="Tamil Nadu e-Shram benefits summary"
                      languageCode="ta"
                      readLabel="கேட்கவும்"
                      stopLabel="நிறுத்து"
                    />
                    <WorkerSupportProvider>
                      <WelfareAssistantChatWidget />
                    </WorkerSupportProvider>
                  </MemoryRouter>
                </AuthContext.Provider>
              </FeedbackProvider>
            </I18nProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    const readBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('கேட்கவும்')
    );
    expect(readBtn).toBeTruthy();

    await act(async () => {
      readBtn?.click();
      await flush();
    });

    expect(speakMock).toHaveBeenCalledTimes(1);
    const spokenUtterance = speakMock.mock.calls[0]?.[0] as FakeUtterance;
    expect(spokenUtterance.lang).toBe('ta-IN');
    expect(spokenUtterance.text).toBe('Tamil Nadu e-Shram benefits summary');

    // Voice capture button shows honest fallback message cleanly when SpeechRecognition unsupported in jsdom
    const voiceBtn = container.querySelector('button[aria-label="Voice Input"], button[aria-label="குரல் உள்ளீடு"]');
    expect(voiceBtn).toBeTruthy();
    await act(async () => {
      voiceBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await flush();
    });
    expect(container.textContent).toContain('Voice input is not supported in this browser');
  });

  it('submits worksite welfare checklists and resolves facility safety reports inside WorkerTrust portal panel', async () => {
    const sampleProject = {
      id: 'prj-1',
      projectCode: 'PRJ-CHE-101',
      projectName: 'Anna Nagar Corridor',
    } as unknown as ProjectResponse;

    const existingChecklists: WorksiteWelfareChecklistItem[] = [
      {
        id: 'chk-1',
        checklistCode: 'WCHK-2026-01001',
        projectId: 'prj-1',
        projectCode: 'PRJ-CHE-101',
        projectName: 'Anna Nagar Corridor',
        workZoneId: 'wz-1',
        workZoneCode: 'WZ-600040-001',
        workZoneName: 'Anna Nagar Sector A',
        vendorId: 'vnd-1',
        vendorName: 'ABC Builders',
        assessedByName: 'Platform Administrator',
        drinkingWaterStatus: 'AVAILABLE_VERIFIED',
        sanitationStatus: 'AVAILABLE_VERIFIED',
        shadedRestAreaAvailable: true,
        firstAidKitAvailable: true,
        nearbyGovtHospitalPosted: true,
        cscWelfareNoticePosted: true,
        overallComplianceStatus: 'COMPLIANT',
        observations: 'RO water available',
        assessedAt: '2026-12-27T11:00:00Z',
      },
    ];

    const openIssues: FacilityIssueReportItem[] = [
      {
        id: 'iss-1',
        issueCode: 'WISS-2026-01001',
        facilityId: 'fac-5',
        facilityCode: 'FAC-2026-01005',
        facilityName: 'Anna Nagar Safe Drinking Water Kiosk',
        facilityCategory: 'DRINKING_WATER',
        reportedByWorkerId: 'wrk-1',
        reportedByWorkerCode: 'INF-WRK-2026-000001',
        reportedByWorkerName: 'Ramesh Kumar',
        projectId: 'prj-1',
        workZoneId: 'wz-1',
        issueType: 'NON_FUNCTIONAL',
        severity: 'HIGH',
        description: 'RO tap pressure dropped below normal flow',
        status: 'OPEN',
        resolutionNotes: null,
        resolvedByName: null,
        createdAt: '2026-12-27T11:20:00Z',
        resolvedAt: null,
      },
    ];

    vi.spyOn(workZoneService, 'getWorkZones').mockResolvedValue({
      content: [{ id: 'wz-1', zoneCode: 'WZ-600040-001', zoneName: 'Anna Nagar Sector A' }],
    } as unknown as Awaited<ReturnType<typeof workZoneService.getWorkZones>>);
    vi.spyOn(workerSupportService, 'listChecklists').mockResolvedValue(existingChecklists);
    vi.spyOn(workerSupportService, 'listOperatorIssues').mockResolvedValue(openIssues);
    const submitSpy = vi
      .spyOn(workerSupportService, 'submitChecklist')
      .mockResolvedValue({ ...existingChecklists[0], id: 'chk-2', checklistCode: 'WCHK-2026-01002' });
    const resolveSpy = vi
      .spyOn(workerSupportService, 'resolveOperatorIssue')
      .mockResolvedValue({ ...openIssues[0], status: 'RESOLVED' });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <I18nProvider>
              <FeedbackProvider>
                <MemoryRouter>
                  <WorksiteWelfarePanel
                    projects={[sampleProject]}
                    canSubmitChecklist
                    canResolveIssues
                  />
                </MemoryRouter>
              </FeedbackProvider>
            </I18nProvider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flush();
    });

    expect(container.textContent).toContain('WCHK-2026-01001');
    expect(container.textContent).toContain('WISS-2026-01001');

    const submitBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Submit Welfare Checklist')
    );
    await act(async () => {
      submitBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await flush();
    });
    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 'prj-1',
        workZoneId: 'wz-1',
        drinkingWaterStatus: 'AVAILABLE_VERIFIED',
      })
    );

    const resolveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Verify & Resolve')
    );
    await act(async () => {
      resolveBtn?.click();
      await flush();
    });
    expect(resolveSpy).toHaveBeenCalledWith(
      'iss-1',
      expect.objectContaining({ status: 'RESOLVED', updatedFacilityStatus: 'VERIFIED' })
    );
  });
});
