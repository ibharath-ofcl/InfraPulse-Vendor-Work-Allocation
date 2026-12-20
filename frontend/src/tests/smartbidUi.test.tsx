// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthContext } from '../auth/AuthContext';
import type { AuthContextType } from '../auth/authTypes';
import { rolePermissionsMap } from '../services/authService';
import type { Permission, UserRole } from '../types';
import { SmartBidHubPage } from '../pages/smartbid/SmartBidHubPage';
import { EvaluationIntelligencePanel } from '../pages/smartbid/components/EvaluationIntelligencePanel';
import { CommitteeAwardPanel } from '../pages/smartbid/components/CommitteeAwardPanel';
import { SmartBidAuditPanel } from '../pages/smartbid/components/SmartBidAuditPanel';
import { smartbidService } from '../services/smartbidService';
import { userService } from '../services/userService';
import { projectService } from '../services/projectService';
import type {
  BidIntelligenceSummaryDto,
  TenderDetailDto,
  TenderSummaryDto,
} from '../types/smartbid';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => new Promise<void>((r) => setTimeout(r, 15));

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
  const perms = rolePermissionsMap[role] || [];
  return {
    user: {
      id: `usr-${role}`,
      fullName: `${role} User`,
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

const sampleTenderSummary: TenderSummaryDto = {
  id: 'tnd-1',
  tenderNumber: 'TND-2026-0001',
  title: 'Koramangala Stormwater Corridor Rehabilitation',
  projectName: 'Bengaluru Corridor Phase II',
  departmentName: 'BBMP Infrastructure Division',
  category: 'DRAINAGE_CONSTRUCTION',
  location: 'Koramangala Zone 4',
  state: 'Karnataka',
  district: 'Bengaluru Urban',
  pinCode: '560034',
  estimatedBudget: 14500000,
  budgetPublic: true,
  currency: 'INR',
  expectedDurationDays: 180,
  submissionDeadline: '2026-12-30T17:00:00Z',
  evaluationPolicyType: 'QCBS',
  status: 'UNDER_EVALUATION',
  publishedVersion: 1,
  financialEnvelopeOpened: false,
  demo: true,
  bidCount: 2,
  boqItemCount: 4,
  eligibilityPreviewStatus: 'ELIGIBLE',
  eligibilityReasons: ['All mandatory requirements satisfied'],
  createdAt: '2026-12-01T10:00:00Z',
};

const sampleTenderDetail: TenderDetailDto = {
  ...sampleTenderSummary,
  boqLocked: true,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-10T10:00:00Z',
  minTechnicalQualifyingScore: 70,
  boqItems: [],
  eligibilityCriteria: [],
  resourceRequirements: [],
  evaluationCriteria: [],
  documents: [],
  clarifications: [],
  addenda: [],
};

const sampleIntel: BidIntelligenceSummaryDto = {
  tenderId: 'tnd-1',
  tenderNumber: 'TND-2026-0001',
  tenderTitle: 'Koramangala Stormwater Corridor Rehabilitation',
  evaluationPolicyType: 'QCBS',
  estimatedBudget: 14500000,
  financialOpened: false,
  scoringMethodologyNote: 'QCBS 70% Technical / 30% Financial',
  bidComparisons: [
    {
      bidId: 'bid-1',
      bidNumber: 'BID-2026-0001',
      contractorId: 'vnd-1',
      contractorName: 'Apex Civil Infra Pvt Ltd',
      status: 'UNDER_TECHNICAL_EVALUATION',
      quotedTotalAmount: null,
      estimateVariancePct: null,
      financialVisible: false,
      financialRedactionReason: 'Sealed pending Financial Envelope Opening',
      proposedDurationDays: 165,
      technicalScore: 84.5,
      financialScore: null,
      weightedTotalScore: 59.15,
      resourceAdequacyStatus: 'ADEQUATE',
      validationFailCount: 0,
      validationWarningCount: 1,
      anomalyCount: 0,
      resourceConflictCount: 0,
      relevantExperienceYears: 9,
      historicalCompletedProjects: 4,
      rankingBasisNote: 'Technical score 84.5/100; financial score sealed.',
      criteriaBreakdown: [
        {
          criterionId: 'crit-1',
          criterionName: 'Methodology & Safety Plan',
          criterionCategory: 'TECHNICAL',
          weight: 40,
          scoringMethod: 'WEIGHTED_SCORE',
          calculatedScore: 85,
          evaluatorScore: 85,
          weightedContribution: 34,
          explanation: 'Full traffic diversion and trench shoring plan provided.',
        },
      ],
    },
  ],
  anomalies: [],
  aiInsights: {
    source: 'PYTHON_FASTAPI_HEURISTIC',
    providerNote: 'Deterministic explainable review',
    manualReviewRequired: true,
    evidenceGroundedFindings: ['Technical Envelope A complete with 0 fail rules.'],
    perBidInsights: [],
  },
};

describe('InfraPulse SmartBid UI Integration & RBAC Rendering Tests', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    vi.spyOn(smartbidService, 'getOverview').mockResolvedValue({
      totalTenders: 3,
      draftTenders: 0,
      openTenders: 1,
      closedTenders: 0,
      underEvaluationTenders: 1,
      awardedTenders: 1,
      totalSubmittedBids: 4,
      averageBidsPerTender: 2,
      totalAwardedContractValue: 12000000,
      pendingTechnicalEvaluations: 1,
      resourceConflictsCount: 1,
      openClarificationsCount: 1,
      openAnomaliesCount: 1,
      activeBaselinesCount: 1,
      openDeviationsCount: 1,
      recentActivity: [],
      procurementInsights: ['Demo tender baseline active'],
    });
    vi.spyOn(smartbidService, 'getAnalytics').mockResolvedValue({
      tenderStatusDistribution: [],
      bidsOverTime: [],
      contractorParticipation: [],
      priceComparison: [],
      technicalQualificationDistribution: [],
      resourceAvailabilitySummary: [],
      tenderAwardDistribution: [],
      plannedVsActualExecution: [],
    });
    vi.spyOn(smartbidService, 'listTenders').mockResolvedValue([sampleTenderSummary]);
    vi.spyOn(smartbidService, 'getTenderDetail').mockResolvedValue(sampleTenderDetail);
    vi.spyOn(smartbidService, 'listTenderBids').mockResolvedValue([]);
    vi.spyOn(smartbidService, 'listMyBids').mockResolvedValue([]);
    vi.spyOn(smartbidService, 'getTenderIntelligence').mockResolvedValue(sampleIntel);
    vi.spyOn(smartbidService, 'listContractorReputations').mockResolvedValue([]);
    vi.spyOn(smartbidService, 'listExecutionBaselines').mockResolvedValue([]);
    vi.spyOn(smartbidService, 'listCommittee').mockResolvedValue([]);
    vi.spyOn(smartbidService, 'getAward').mockRejectedValue(new Error('No award yet'));
    vi.spyOn(userService, 'getUsers').mockResolvedValue([]);
    vi.spyOn(projectService, 'getProjects').mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 10,
      number: 0,
      first: true,
      last: true,
      empty: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    act(() => root.unmount());
    container.remove();
  });

  it('shows full SmartBid governance tabs for Platform Admin', async () => {
    await act(async () => {
      root.render(
        <ThemeProvider>
          <MotionConfig reducedMotion="user">
            <AuthContext.Provider value={makeAuth('PLATFORM_ADMIN')}>
              <MemoryRouter initialEntries={['/smartbid']}>
                <Routes>
                  <Route path="/smartbid" element={<SmartBidHubPage />} />
                </Routes>
              </MemoryRouter>
            </AuthContext.Provider>
          </MotionConfig>
        </ThemeProvider>
      );
      await flush();
    });

    const text = container.textContent || '';
    expect(text).toContain('InfraPulse SmartBid');
    expect(text).toContain('Create Tender');
    expect(text).toContain('AI Bid Intelligence');
    expect(text).toContain('Committee & Award');
    expect(text).toContain('Audit Ledger');

    const tenderCombobox = container.querySelector('[aria-label="Select Active Tender"]');
    expect(tenderCombobox?.className).toContain('max-w-full');
    expect(tenderCombobox?.className).toContain('min-w-0');
    expect(tenderCombobox?.className).toContain('overflow-hidden');
    expect(tenderCombobox?.className).toContain('w-full');
  });

  it('restricts Vendor tabs strictly to Marketplace, My Bid Submissions, Resource Reality, Reputation & Tracker', async () => {
    await act(async () => {
      root.render(
        <ThemeProvider>
          <MotionConfig reducedMotion="user">
            <AuthContext.Provider value={makeAuth('VENDOR')}>
              <MemoryRouter initialEntries={['/smartbid']}>
                <Routes>
                  <Route path="/smartbid" element={<SmartBidHubPage />} />
                </Routes>
              </MemoryRouter>
            </AuthContext.Provider>
          </MotionConfig>
        </ThemeProvider>
      );
      await flush();
    });

    const text = container.textContent || '';
    expect(text).toContain('Published Tenders');
    expect(text).toContain('My Bid Submissions');
    expect(text).not.toContain('Create Tender');
    expect(text).not.toContain('AI Bid Intelligence');
    expect(text).not.toContain('Committee & Award');
  });

  it('renders two-envelope financial redaction and explainable score modal in EvaluationIntelligencePanel', async () => {
    await act(async () => {
      root.render(
        <EvaluationIntelligencePanel
          intelligence={sampleIntel}
          canReviewAnomaly={true}
          onRefresh={vi.fn()}
        />
      );
      await flush();
    });

    expect(container.textContent).toContain('FINANCIAL ENVELOPE SEALED');
    expect(container.textContent).toContain('Apex Civil Infra Pvt Ltd');
    expect(container.textContent).toContain('Sealed');

    const explainBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Why')
    );
    expect(explainBtn).toBeDefined();
    await act(async () => {
      explainBtn?.click();
      await flush();
    });

    expect(document.body.textContent).toContain('Methodology & Safety Plan');
    expect(document.body.textContent).toContain('Full traffic diversion and trench shoring plan provided.');
  });

  it('exposes Open Financial Envelopes action strictly when financialEnvelopeOpened=false and user has SMARTBID_OPEN_FINANCIAL', async () => {
    await act(async () => {
      root.render(
        <CommitteeAwardPanel
          tender={sampleTenderDetail}
          bids={[]}
          canManageCommittee={false}
          canEvaluateTechnical={false}
          canOpenFinancial={true}
          canEvaluateFinancial={true}
          canManageAward={false}
          canViewAudit={true}
          onRefresh={vi.fn()}
        />
      );
      await flush();
    });

    expect(container.textContent).toContain('Open Financial Envelopes');
    expect(container.textContent).toContain('Two-Envelope Confidentiality Active');
  });

  it('runs interactive SHA-256 chain integrity verification inside SmartBidAuditPanel', async () => {
    vi.spyOn(smartbidService, 'listAuditEvents').mockResolvedValue([
      {
        id: 'evt-1',
        tenderId: 'tnd-1',
        actorName: 'Admin',
        actorRole: 'PLATFORM_ADMIN',
        action: 'TENDER_PUBLISHED',
        eventData: 'Published v1 snapshot',
        previousHash: '0000000000000000',
        currentHash: 'abcdef1234567890abcdef1234567890',
        sequenceNumber: 1,
        createdAt: '2026-12-01T10:00:00Z',
      },
    ]);
    const verifySpy = vi.spyOn(smartbidService, 'verifyAuditChain').mockResolvedValue({
      valid: true,
      verifiedCount: 1,
    });

    await act(async () => {
      root.render(<SmartBidAuditPanel tender={sampleTenderDetail} />);
      await flush();
    });

    expect(container.textContent).toContain('TENDER PUBLISHED');
    const verifyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Verify')
    );
    await act(async () => {
      verifyBtn?.click();
      await flush();
    });

    expect(verifySpy).toHaveBeenCalledWith('tnd-1');
    expect(container.textContent).toContain('SHA-256 Chain Integrity Verified');
  });
});
