import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import {
  Gavel,
  LayoutDashboard,
  Store,
  PlusCircle,
  FileSignature,
  Brain,
  Truck,
  Award,
  Users,
  Activity,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { smartbidService } from '../../services/smartbidService';
import type {
  BidIntelligenceSummaryDto,
  ContractorBidDto,
  ContractorReputationDto,
  ExecutionPromiseTrackerDto,
  SmartBidAnalyticsDto,
  SmartBidDashboardOverviewDto,
  TenderDetailDto,
  TenderSummaryDto,
} from '../../types/smartbid';
import { PageContainer } from '../../components/layout/PageContainer';
import { APPLE_SPRING } from '../../components/common/MotionPrimitives';
import { CustomSelect } from '../../components/common/CustomSelect';
import { SmartBidOverviewPanel } from './components/SmartBidOverviewPanel';
import { TenderCreationWizardPanel } from './components/TenderCreationWizardPanel';
import { TenderMarketplacePanel } from './components/TenderMarketplacePanel';
import { BidSubmissionWizardPanel } from './components/BidSubmissionWizardPanel';
import { EvaluationIntelligencePanel } from './components/EvaluationIntelligencePanel';
import { ResourceRealityCheckerPanel } from './components/ResourceRealityCheckerPanel';
import { ContractorReputationPanel } from './components/ContractorReputationPanel';
import { CommitteeAwardPanel } from './components/CommitteeAwardPanel';
import { ExecutionPromiseTrackerPanel } from './components/ExecutionPromiseTrackerPanel';
import { SmartBidAuditPanel } from './components/SmartBidAuditPanel';

export type SmartBidTabId =
  | 'overview'
  | 'marketplace'
  | 'create'
  | 'bids'
  | 'intelligence'
  | 'resources'
  | 'reputation'
  | 'committee'
  | 'tracker'
  | 'audit';

interface TabConfig {
  id: SmartBidTabId;
  label: string;
  icon: React.FC<{ className?: string }>;
  visible: boolean;
}

export const SmartBidHubPage: React.FC = () => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { hasPermission, user } = useAuth();

  const canCreate = hasPermission('SMARTBID_TENDER_CREATE');
  const canPublish = hasPermission('SMARTBID_TENDER_PUBLISH');
  const canSubmitBid = hasPermission('SMARTBID_BID_SUBMIT');
  const canEvaluateTechnical = hasPermission('SMARTBID_EVALUATE_TECHNICAL');
  const canOpenFinancial = hasPermission('SMARTBID_OPEN_FINANCIAL');
  const canEvaluateFinancial = hasPermission('SMARTBID_EVALUATE_FINANCIAL');
  const canManageAward = hasPermission('SMARTBID_AWARD_MANAGE');
  const canExecuteVerify = hasPermission('SMARTBID_EXECUTION_VERIFY');
  const canViewAudit = hasPermission('SMARTBID_AUDIT_VIEW') || hasPermission('SMARTBID_VIEW');
  const isVendor = user?.role === 'VENDOR';

  const tabs: TabConfig[] = [
    { id: 'overview', label: 'Procurement Overview', icon: LayoutDashboard, visible: true },
    { id: 'marketplace', label: 'Published Tenders', icon: Store, visible: true },
    { id: 'create', label: 'Create Tender', icon: PlusCircle, visible: canCreate },
    {
      id: 'bids',
      label: isVendor ? 'My Bid Submissions' : 'Bid Proposals',
      icon: FileSignature,
      visible: canSubmitBid || canEvaluateTechnical || canEvaluateFinancial || canManageAward,
    },
    {
      id: 'intelligence',
      label: 'AI Bid Intelligence',
      icon: Brain,
      visible: canEvaluateTechnical || canEvaluateFinancial || canManageAward,
    },
    { id: 'resources', label: 'Resource Reality', icon: Truck, visible: true },
    { id: 'reputation', label: 'Contractor Reputation', icon: Award, visible: true },
    {
      id: 'committee',
      label: 'Committee & Award',
      icon: Users,
      visible: canEvaluateTechnical || canOpenFinancial || canEvaluateFinancial || canManageAward,
    },
    { id: 'tracker', label: 'Bid-to-Execution', icon: Activity, visible: true },
    { id: 'audit', label: 'Audit Ledger', icon: Link2, visible: canViewAudit },
  ];

  const visibleTabs = tabs.filter((t) => t.visible);
  const resolvedTab: SmartBidTabId = visibleTabs.some((t) => t.id === tab)
    ? (tab as SmartBidTabId)
    : 'overview';

  const [overview, setOverview] = useState<SmartBidDashboardOverviewDto | null>(null);
  const [analytics, setAnalytics] = useState<SmartBidAnalyticsDto | null>(null);
  const [tenders, setTenders] = useState<TenderSummaryDto[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>('');
  const [selectedTender, setSelectedTender] = useState<TenderDetailDto | null>(null);
  const [tenderBids, setTenderBids] = useState<ContractorBidDto[]>([]);
  const [myBids, setMyBids] = useState<ContractorBidDto[]>([]);
  const [intelligence, setIntelligence] = useState<BidIntelligenceSummaryDto | null>(null);
  const [reputations, setReputations] = useState<ContractorReputationDto[]>([]);
  const [baselines, setBaselines] = useState<ExecutionPromiseTrackerDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSelectedTenderContext = useCallback(async (tid: string) => {
    if (!tid) {
      setSelectedTender(null);
      setTenderBids([]);
      setIntelligence(null);
      return;
    }
    try {
      const [detail, bidsRes] = await Promise.all([
        smartbidService.getTenderDetail(tid),
        smartbidService.listTenderBids(tid).catch(() => [] as ContractorBidDto[]),
      ]);
      setSelectedTender(detail);
      setTenderBids(bidsRes);
      if (detail.status !== 'DRAFT' && (canEvaluateTechnical || canEvaluateFinancial || canManageAward)) {
        const intel = await smartbidService.getTenderIntelligence(tid).catch(() => null);
        setIntelligence(intel);
      } else {
        setIntelligence(null);
      }
    } catch {
      setSelectedTender(null);
    }
  }, [canEvaluateTechnical, canEvaluateFinancial, canManageAward]);

  const loadGlobalData = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const [ov, an, tenderList, myBidsRes, repList, baseList] = await Promise.all([
          smartbidService.getOverview(),
          smartbidService.getAnalytics(),
          smartbidService.listTenders(),
          smartbidService.listMyBids().catch(() => [] as ContractorBidDto[]),
          smartbidService.listContractorReputations().catch(() => [] as ContractorReputationDto[]),
          smartbidService.listExecutionBaselines().catch(() => [] as ExecutionPromiseTrackerDto[]),
        ]);
        setOverview(ov);
        setAnalytics(an);
        setTenders(tenderList);
        setMyBids(myBidsRes);
        setReputations(repList);
        setBaselines(baseList);

        const preferred =
          tenderList.find((t) => t.id === selectedTenderId)?.id ||
          tenderList.find((t) => t.status === 'UNDER_EVALUATION')?.id ||
          tenderList.find((t) => t.status === 'OPEN_FOR_BIDDING')?.id ||
          tenderList[0]?.id ||
          '';
        if (preferred) {
          setSelectedTenderId(preferred);
          await loadSelectedTenderContext(preferred);
        }
      } catch (err: any) {
        setErrorMsg(err?.response?.data?.message || 'Unable to load SmartBid procurement records.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedTenderId, loadSelectedTenderContext]
  );

  useEffect(() => {
    loadGlobalData(false);
  }, []);

  const handleSelectTender = async (tid: string) => {
    setSelectedTenderId(tid);
    await loadSelectedTenderContext(tid);
  };

  const handleNavigateTab = (target: SmartBidTabId) => {
    navigate(target === 'overview' ? '/smartbid' : `/smartbid/${target}`);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = visibleTabs[(idx + 1) % visibleTabs.length];
      handleNavigateTab(next.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = visibleTabs[(idx - 1 + visibleTabs.length) % visibleTabs.length];
      handleNavigateTab(prev.id);
    }
  };

  const handleResetDemo = async () => {
    setResettingDemo(true);
    try {
      await smartbidService.resetDemoDataset();
      await loadGlobalData(true);
    } finally {
      setResettingDemo(false);
    }
  };

  return (
    <PageContainer className="space-y-5 pb-10">
      {/* Unified Liquid Glass Header Band */}
      <div className="liquid-glass-header-band flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <div className="liquid-glass-lens-badge w-11 h-11 rounded-full flex items-center justify-center text-[#2563EB] dark:text-blue-400 shrink-0">
            <Gavel className="w-5 h-5 relative z-10" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-ink-primary tracking-tight">
                InfraPulse SmartBid
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 whitespace-nowrap shrink-0">
                Procurement Hub
              </span>
            </div>
            <p className="text-xs text-ink-secondary mt-0.5 font-medium">
              The Right Contractor. The Right Cost. The Right Infrastructure.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full xl:w-auto min-w-0 shrink-0">
          <div className="liquid-glass-capsule rounded-full flex items-center gap-2 px-3.5 py-1.5 w-full sm:w-[270px] xl:w-[300px] min-w-0 overflow-hidden">
            <Gavel className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <CustomSelect
              aria-label="Select Active Tender"
              value={selectedTenderId}
              onChange={(e) => handleSelectTender(e.target.value)}
              className="w-full min-w-0 bg-transparent border-0 p-0 text-xs font-semibold text-ink-primary focus:outline-none truncate"
              options={
                tenders.length > 0
                  ? tenders.map((t) => ({
                      value: t.id,
                      label: `${t.tenderNumber} — ${t.title} (${t.status.replace(/_/g, ' ')})`,
                    }))
                  : [{ value: '', label: 'No tenders found' }]
              }
              placeholder="Select active tender..."
            />
          </div>

          {canCreate && resolvedTab !== 'create' && (
            <button
              type="button"
              onClick={() => handleNavigateTab('create')}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_12px_rgba(37,99,235,0.3)] transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              <span>New Tender</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => loadGlobalData(true)}
            disabled={refreshing}
            title="Refresh SmartBid data"
            aria-label="Refresh SmartBid"
            className="liquid-glass-circle w-9 h-9 text-ink-primary shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#2563EB] dark:text-blue-400 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Single-Row Scrollable Optical Capsule Tab Bar */}
      <LayoutGroup id="smartbid-hub-tabs">
        <div
          role="tablist"
          aria-label="SmartBid Procurement Sections"
          className="liquid-glass-capsule rounded-full p-1.5 flex items-center gap-1 overflow-x-auto custom-scrollbar max-w-full"
        >
          {visibleTabs.map((t, idx) => {
            const Icon = t.icon;
            const active = resolvedTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => handleNavigateTab(t.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="smartbid-tab-pill"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 rounded-full bg-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_4px_14px_rgba(37,99,235,0.34)] z-0"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl p-4 bg-rose-500/15 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-sm"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="bg-surface-card border border-surface-border rounded-xl p-12 text-center text-sm text-ink-secondary shadow-card">
          Loading InfraPulse SmartBid procurement workspace...
        </div>
      ) : (
        <div role="tabpanel" aria-label={visibleTabs.find((t) => t.id === resolvedTab)?.label || 'SmartBid Panel'}>
          {resolvedTab === 'overview' && (
            <SmartBidOverviewPanel
              overview={overview}
              analytics={analytics}
              canResetDemo={canManageAward}
              resettingDemo={resettingDemo}
              onResetDemo={handleResetDemo}
              onNavigateTab={(target) => handleNavigateTab(target)}
            />
          )}

          {resolvedTab === 'marketplace' && (
            <TenderMarketplacePanel
              tenders={tenders}
              selectedTenderId={selectedTenderId || null}
              isVendor={isVendor}
              canPublish={canPublish}
              canCreate={canCreate}
              onSelectTender={handleSelectTender}
              onRefreshTenders={() => loadGlobalData(true)}
              onStartBid={async (t) => {
                await handleSelectTender(t.id);
                handleNavigateTab('bids');
              }}
            />
          )}

          {resolvedTab === 'create' && canCreate && (
            <TenderCreationWizardPanel
              canPublish={canPublish}
              onTenderCreated={async (created) => {
                await loadGlobalData(true);
                await handleSelectTender(created.id);
                handleNavigateTab('marketplace');
              }}
            />
          )}

          {resolvedTab === 'bids' && (
            <BidSubmissionWizardPanel
              selectedTender={selectedTender}
              bids={tenderBids}
              myBids={myBids}
              canSubmitBid={canSubmitBid}
              onRefresh={() => loadGlobalData(true)}
            />
          )}

          {resolvedTab === 'intelligence' && (
            <EvaluationIntelligencePanel
              intelligence={intelligence}
              canReviewAnomaly={canEvaluateTechnical || canEvaluateFinancial || canSubmitBid}
              onRefresh={() => loadSelectedTenderContext(selectedTenderId)}
            />
          )}

          {resolvedTab === 'resources' && (
            <ResourceRealityCheckerPanel
              tenderId={selectedTenderId || null}
              bids={tenderBids}
              canRegisterEquipment={canSubmitBid || canCreate}
            />
          )}

          {resolvedTab === 'reputation' && <ContractorReputationPanel reputations={reputations} />}

          {resolvedTab === 'committee' && (
            <CommitteeAwardPanel
              tender={selectedTender}
              bids={tenderBids}
              canManageCommittee={canCreate || canManageAward}
              canLoadUserDirectory={hasPermission('MANAGE_USERS')}
              canEvaluateTechnical={canEvaluateTechnical}
              canOpenFinancial={canOpenFinancial}
              canEvaluateFinancial={canEvaluateFinancial}
              canManageAward={canManageAward}
              canViewAudit={canViewAudit}
              onRefresh={() => loadGlobalData(true)}
            />
          )}

          {resolvedTab === 'tracker' && (
            <ExecutionPromiseTrackerPanel
              baselines={baselines}
              canReportDeviation={canExecuteVerify}
              canInvestigateDeviation={canEvaluateTechnical || canManageAward}
              onRefresh={() => loadGlobalData(true)}
            />
          )}

          {resolvedTab === 'audit' && <SmartBidAuditPanel tender={selectedTender} />}
        </div>
      )}
    </PageContainer>
  );
};
