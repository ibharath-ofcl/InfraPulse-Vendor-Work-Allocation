import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  HardHat,
  PlayCircle,
  FileCheck,
  ShieldAlert,
  Award,
  RefreshCw,
  Building,
  Sliders,
  Landmark,
  Radar,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { MetricCard } from '../components/dashboard/MetricCard';
import { AssignmentStatusChart } from '../components/dashboard/AssignmentStatusChart';
import { ProjectProgressList } from '../components/dashboard/ProjectProgressList';
import { WorkZoneTable } from '../components/dashboard/WorkZoneTable';
import { DependencyMonitor } from '../components/dashboard/DependencyMonitor';
import { VendorWorkloadTable } from '../components/dashboard/VendorWorkloadTable';
import { RecentActivityTimeline } from '../components/dashboard/RecentActivityTimeline';
import { DashboardFilters } from '../components/dashboard/DashboardFilters';
import { DashboardSkeleton } from '../components/dashboard/DashboardSkeleton';
import { useAuth } from '../auth/useAuth';
import { dashboardService } from '../services/dashboardService';
import { projectService } from '../services/projectService';
import { vendorService } from '../services/vendorService';
import { milestoneService } from '../services/milestoneService';
import { ProjectMilestoneDto } from '../types/finance';
import {
  DashboardSummary,
  AssignmentDistributionItem,
  ProjectProgressItem,
  WorkZoneOverviewItem,
  BlockedDependencyItem,
  ReadyDependencyItem,
  VendorWorkloadItem,
  RecentActivityItem,
  DashboardFilterParams,
} from '../types/dashboard';
import { CustomSelect } from '../components/common/CustomSelect';
import {
  MotionRevealSection,
  MotionStaggerCard,
  MotionStaggerGrid,
} from '../components/common/MotionPrimitives';
import { useTheme } from '../context/ThemeContext';
import {
  buildAuthCacheScope,
  getRouteCache,
  setRouteCache,
} from '../utils/routeDataCache';

interface CachedOverviewResolved {
  summary: DashboardSummary;
  distribution: AssignmentDistributionItem[];
  distributionTotal: number;
  projectsProgress: ProjectProgressItem[];
  workZones: WorkZoneOverviewItem[];
  blockedDependencies: BlockedDependencyItem[];
  readyDependencies: ReadyDependencyItem[];
  totalBlocked: number;
  totalReady: number;
  vendorsWorkload: VendorWorkloadItem[];
  recentEvents: RecentActivityItem[];
  recentTotal: number;
  hasMoreEvents: boolean;
  registeredVendors: number;
}

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const { siteSettings } = useTheme();
  const cacheScope = buildAuthCacheScope(user?.id, user?.role);
  const initialCached = getRouteCache<CachedOverviewResolved>(cacheScope, 'overview:resolved:ALL');
  const initialRaw = !initialCached
    ? getRouteCache<{
        summary?: DashboardSummary;
        dist?: { distribution: AssignmentDistributionItem[]; total: number };
        progress?: { projects: ProjectProgressItem[] };
        zones?: { workZones: WorkZoneOverviewItem[] };
        deps?: {
          blockedAssignments: BlockedDependencyItem[];
          readyAssignments: ReadyDependencyItem[];
          totalBlocked: number;
          totalReady: number;
        };
        workload?: { vendors: VendorWorkloadItem[] };
        activity?: { events: RecentActivityItem[]; totalElements: number; page: number; totalPages: number };
        vendorsCount?: number;
      }>(cacheScope, 'overview:ALL')
    : null;
  const hasSeedData = Boolean(initialCached || initialRaw?.summary);

  const [isLoading, setIsLoading] = useState(!hasSeedData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState<DashboardFilterParams>({});
  const [projectsList, setProjectsList] = useState<{ id: string; code: string; name: string }[]>([]);
  const [pendingMilestonesCount, setPendingMilestonesCount] = useState(0);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);

  const [summary, setSummary] = useState<DashboardSummary | null>(
    initialCached?.summary ?? initialRaw?.summary ?? null
  );
  const [distribution, setDistribution] = useState<AssignmentDistributionItem[]>(
    initialCached?.distribution ?? initialRaw?.dist?.distribution ?? []
  );
  const [distributionTotal, setDistributionTotal] = useState(
    initialCached?.distributionTotal ?? initialRaw?.dist?.total ?? 0
  );
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);
  const [projectsProgress, setProjectsProgress] = useState<ProjectProgressItem[]>(
    initialCached?.projectsProgress ?? initialRaw?.progress?.projects ?? []
  );
  const [workZones, setWorkZones] = useState<WorkZoneOverviewItem[]>(
    initialCached?.workZones ?? initialRaw?.zones?.workZones ?? []
  );
  const [selectedZone, setSelectedZone] = useState<WorkZoneOverviewItem | undefined>(
    initialCached?.workZones?.[0] ?? initialRaw?.zones?.workZones?.[0]
  );
  const [blockedDependencies, setBlockedDependencies] = useState<BlockedDependencyItem[]>(
    initialCached?.blockedDependencies ?? initialRaw?.deps?.blockedAssignments ?? []
  );
  const [readyDependencies, setReadyDependencies] = useState<ReadyDependencyItem[]>(
    initialCached?.readyDependencies ?? initialRaw?.deps?.readyAssignments ?? []
  );
  const [totalBlocked, setTotalBlocked] = useState(
    initialCached?.totalBlocked ?? initialRaw?.deps?.totalBlocked ?? 0
  );
  const [totalReady, setTotalReady] = useState(
    initialCached?.totalReady ?? initialRaw?.deps?.totalReady ?? 0
  );
  const [vendorsWorkload, setVendorsWorkload] = useState<VendorWorkloadItem[]>(
    initialCached?.vendorsWorkload ?? initialRaw?.workload?.vendors ?? []
  );
  const [recentEvents, setRecentEvents] = useState<RecentActivityItem[]>(
    initialCached?.recentEvents ?? initialRaw?.activity?.events ?? []
  );
  const [recentTotal, setRecentTotal] = useState(
    initialCached?.recentTotal ?? initialRaw?.activity?.totalElements ?? 0
  );
  const [activityPage, setActivityPage] = useState(0);
  const [hasMoreEvents, setHasMoreEvents] = useState(
    initialCached?.hasMoreEvents ??
      (initialRaw?.activity ? initialRaw.activity.page + 1 < initialRaw.activity.totalPages : false)
  );
  const [isLoadingMoreActivity, setIsLoadingMoreActivity] = useState(false);
  const [registeredVendors, setRegisteredVendors] = useState<number>(
    initialCached?.registeredVendors ?? initialRaw?.vendorsCount ?? 0
  );

  useEffect(() => {
    projectService.getProjects({ size: 100 })
      .then((res) => {
        const raw = res?.content || [];
        setProjectsList(raw.map((p) => ({
          id: p.id,
          code: p.projectCode,
          name: p.projectName,
        })));
      })
      .catch(() => {
        setProjectsList([]);
      });
  }, []);

  const loadDashboardData = useCallback(async (currentFilters: DashboardFilterParams, showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setLoadError(null);
    try {
      const [
        summaryData,
        distData,
        progressData,
        zonesData,
        depData,
        workloadData,
        activityData,
        vendorsData,
        milestonesData,
      ] = await Promise.all([
        dashboardService.getSummary(currentFilters),
        dashboardService.getAssignmentDistribution(currentFilters).catch(() => null),
        dashboardService.getProjectProgress(currentFilters.projectId).catch(() => null),
        dashboardService.getWorkZones({ ...currentFilters, size: 50 }).catch(() => null),
        dashboardService.getDependencyMonitoring(currentFilters.projectId, currentFilters.workZoneId).catch(() => null),
        dashboardService.getVendorWorkload(currentFilters.projectId).catch(() => null),
        dashboardService.getRecentActivity(currentFilters.projectId, 0, 10).catch(() => null),
        vendorService.getVendors({ size: 100 }).catch(() => ({ totalElements: 0, content: [] })),
        (user?.role === 'VENDOR'
          ? milestoneService.getVendorMyMilestones()
          : milestoneService.listMilestones({
              projectId: currentFilters.projectId && currentFilters.projectId !== 'ALL' ? currentFilters.projectId : undefined,
              size: 100,
            }).then((p) => p.content || [])
        ).catch(() => [] as ProjectMilestoneDto[]),
      ]);

      const resolvedSummary: DashboardSummary = summaryData || {
        totalProjects: 0,
        activeAssignments: 0,
        pendingAcceptance: 0,
        inProgress: 0,
        awaitingReview: 0,
        dependencyBlocked: 0,
        readyForNextStage: 0,
        completedAssignments: 0,
        totalAssignments: 0,
      };
      setSummary(resolvedSummary);

      const resolvedDist = distData?.distribution ?? [];
      const resolvedDistTotal = distData?.total ?? 0;
      setDistribution(resolvedDist);
      setDistributionTotal(resolvedDistTotal);

      const resolvedProgress = progressData?.projects ?? [];
      setProjectsProgress(resolvedProgress);

      const resolvedZones = zonesData?.workZones ?? [];
      setWorkZones(resolvedZones);
      setSelectedZone(resolvedZones.length > 0 ? resolvedZones[0] : undefined);

      const resolvedBlocked = depData?.blockedAssignments ?? [];
      const resolvedReady = depData?.readyAssignments ?? [];
      const resolvedTotalBlocked = depData?.totalBlocked ?? 0;
      const resolvedTotalReady = depData?.totalReady ?? 0;
      setBlockedDependencies(resolvedBlocked);
      setReadyDependencies(resolvedReady);
      setTotalBlocked(resolvedTotalBlocked);
      setTotalReady(resolvedTotalReady);

      const resolvedWorkload = workloadData?.vendors ?? [];
      setVendorsWorkload(resolvedWorkload);

      const resolvedRecent = activityData?.events ?? [];
      const resolvedRecentTotal = activityData?.totalElements ?? 0;
      const resolvedHasMore = activityData ? activityData.page + 1 < activityData.totalPages : false;
      const resolvedVendorsCount = vendorsData?.totalElements ?? resolvedWorkload.length;
      setRecentEvents(resolvedRecent);
      setRecentTotal(resolvedRecentTotal);
      setActivityPage(0);
      setHasMoreEvents(resolvedHasMore);
      setRegisteredVendors(resolvedVendorsCount);

      setPendingMilestonesCount(
        milestonesData.filter((m) => m.status !== 'PAID' && m.status !== 'CANCELLED').length
      );
      setPendingPaymentsCount(
        milestonesData.filter((m) => m.eligibleForPayment || m.status === 'ELIGIBLE_FOR_PAYMENT' || m.status === 'PAYMENT_REQUESTED').length
      );

      if (Object.keys(currentFilters).length === 0) {
        setRouteCache<CachedOverviewResolved>(cacheScope, 'overview:resolved:ALL', {
          summary: resolvedSummary,
          distribution: resolvedDist,
          distributionTotal: resolvedDistTotal,
          projectsProgress: resolvedProgress,
          workZones: resolvedZones,
          blockedDependencies: resolvedBlocked,
          readyDependencies: resolvedReady,
          totalBlocked: resolvedTotalBlocked,
          totalReady: resolvedTotalReady,
          vendorsWorkload: resolvedWorkload,
          recentEvents: resolvedRecent,
          recentTotal: resolvedRecentTotal,
          hasMoreEvents: resolvedHasMore,
          registeredVendors: resolvedVendorsCount,
        });
      }
    } catch {
      setLoadError('Unable to reach backend operations summary API. Displayed statistics are unavailable until reconnected.');
      setSummary(null);
      setDistribution([]);
      setDistributionTotal(0);
      setProjectsProgress([]);
      setWorkZones([]);
      setSelectedZone(undefined);
      setBlockedDependencies([]);
      setReadyDependencies([]);
      setTotalBlocked(0);
      setTotalReady(0);
      setVendorsWorkload([]);
      setRecentEvents([]);
      setRecentTotal(0);
      setRegisteredVendors(0);
      setPendingMilestonesCount(0);
      setPendingPaymentsCount(0);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [cacheScope, user?.role]);

  useEffect(() => {
    const hasFilter = Object.values(filters).some((v) => v !== undefined && v !== '' && v !== 'ALL');
    const cached = !hasFilter
      ? getRouteCache(cacheScope, 'overview:resolved:ALL') || getRouteCache(cacheScope, 'overview:ALL')
      : null;
    loadDashboardData(filters, !cached);
  }, [loadDashboardData, filters, cacheScope]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadDashboardData(filters, false);
    setTimeout(() => setIsRefreshing(false), 450);
  };

  const handleLoadMoreActivity = async () => {
    setIsLoadingMoreActivity(true);
    try {
      const nextPage = activityPage + 1;
      const data = await dashboardService.getRecentActivity(filters.projectId, nextPage, 10);
      setRecentEvents((prev) => [...prev, ...(data.events || [])]);
      setActivityPage(nextPage);
      setHasMoreEvents(nextPage + 1 < data.totalPages);
    } catch (err) {
      console.error('Failed to load more activity events', err);
    } finally {
      setIsLoadingMoreActivity(false);
    }
  };

  const activeFilterCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== '' && v !== 'ALL'
  ).length;

  const isVendorRole = user?.role === 'VENDOR';
  const isFieldEngineer = user?.role === 'FIELD_ENGINEER';

  const activeProjectsCount = projectsProgress.filter(p => p.projectStatus === 'ACTIVE').length || (summary?.totalProjects ?? 0);

  return (
    <PageContainer>
      {/* Operations Dashboard Header */}
      <div className="liquid-glass-header-band flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl md:text-2xl font-bold text-slate-900">
              Infrastructure Operations Overview
            </h1>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap shrink-0">
              Daily Execution
            </span>
          </div>
          <p className="text-xs text-ink-secondary mt-1 font-medium">
            Monitor assignments, prerequisite readiness, spatial work zones, contractor capacity, and activity logs.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => navigate('/command-center')}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-full text-xs font-semibold transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_12px_rgba(37,99,235,0.3)] cursor-pointer"
          >
            <Radar className="w-3.5 h-3.5" />
            <span>Command Center</span>
          </button>

          <div className="liquid-glass-capsule rounded-full flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-ink-primary">
            <Building className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
            <CustomSelect
              value={filters.projectId || 'ALL'}
              onChange={(e) => {
                const val = e.target.value === 'ALL' ? undefined : e.target.value;
                setFilters((prev) => ({ ...prev, projectId: val }));
              }}
              className="bg-transparent font-semibold focus:outline-none cursor-pointer max-w-[160px] truncate"
            >
              <option value="ALL">All Authorized Projects</option>
              {projectsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} - {p.name}
                </option>
              ))}
            </CustomSelect>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="liquid-glass-circle w-9 h-9 text-ink-primary cursor-pointer"
            title="Refresh operational data"
            aria-label="Refresh operational data"
          >
            <RefreshCw className={`w-4 h-4 text-[#2563EB] dark:text-blue-400 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Standard Filter Bar */}
      <DashboardFilters
        filters={filters}
        projects={projectsList}
        onApplyFilters={(next) => setFilters(next)}
        onClearFilters={() => setFilters({})}
        activeCount={activeFilterCount}
      />

      {isVendorRole && (
        <div className="mb-6 p-4 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 text-slate-900 border border-blue-200/90 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HardHat className="w-5 h-5 text-[#2563EB] shrink-0" />
            <div>
              <h3 className="font-bold text-sm text-slate-900">Contractor Work Allocation Hub</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Displaying only authorized work packages assigned directly to your organization.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/work-allocation')}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
          >
            My Work Orders
          </button>
        </div>
      )}

      {isFieldEngineer && (
        <div className="mb-6 p-4 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 text-slate-900 border border-blue-200/90 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FileCheck className="w-5 h-5 text-[#2563EB] shrink-0" />
            <div>
              <h3 className="font-bold text-sm text-slate-900">Field Engineering &amp; Prerequisite Clearance Hub</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Review submitted work assignments and authorize release clearance for downstream activities.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/work-allocation?status=SUBMITTED_FOR_REVIEW')}
            className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
          >
            Review Queue
          </button>
        </div>
      )}

      {loadError && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50/95 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => loadDashboardData(filters, false)}
            className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* 8 Executive Operations KPI Cards */}
          <MotionStaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Total Projects"
                value={summary?.totalProjects ?? 0}
                subtitle="Portfolio scope"
                icon={FolderKanban}
                accentColor="navy"
                onClick={() => navigate('/projects')}
              />
            </MotionStaggerCard>

            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Active Projects"
                value={activeProjectsCount}
                subtitle="Under execution"
                icon={PlayCircle}
                accentColor="teal"
                onClick={() => navigate('/projects')}
              />
            </MotionStaggerCard>

            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Registered Vendors"
                value={registeredVendors}
                subtitle="Qualified contractors"
                icon={HardHat}
                accentColor="amber"
                onClick={() => navigate(hasPermission('VENDOR_VIEW') ? '/vendors' : '/projects')}
              />
            </MotionStaggerCard>

            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Active Work Assignments"
                value={summary?.activeAssignments ?? 0}
                subtitle="Field work orders"
                icon={Sliders}
                accentColor="blue"
                onClick={() =>
                  navigate(
                    isVendorRole
                      ? '/my-work'
                      : hasPermission('VIEW_ASSIGNED_WORK')
                      ? '/work-allocation'
                      : '/projects'
                  )
                }
              />
            </MotionStaggerCard>

            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Work Awaiting Inspection"
                value={summary?.awaitingReview ?? 0}
                subtitle="Submitted packages"
                icon={FileCheck}
                accentColor="purple"
                alertBadge={
                  siteSettings.enableOperationalAlerts && summary && summary.awaitingReview > 0
                    ? 'Review'
                    : undefined
                }
                onClick={() =>
                  navigate(
                    hasPermission('REVIEW_EVIDENCE')
                      ? '/human-review'
                      : '/quality-inspection'
                  )
                }
              />
            </MotionStaggerCard>

            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Quality Issues"
                value={summary?.dependencyBlocked ?? 0}
                subtitle="Dependency blockers"
                icon={ShieldAlert}
                accentColor="rose"
                alertBadge={
                  siteSettings.enableOperationalAlerts && summary && summary.dependencyBlocked > 0
                    ? 'BLOCKED'
                    : undefined
                }
                onClick={() => {
                  const el = document.getElementById('dependency-monitor-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
              />
            </MotionStaggerCard>

            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Pending Milestones"
                value={pendingMilestonesCount}
                subtitle="Approval checkpoints"
                icon={Landmark}
                accentColor="amber"
                onClick={() => navigate('/milestones')}
              />
            </MotionStaggerCard>

            <MotionStaggerCard interactive={false}>
              <MetricCard
                title="Pending Payments"
                value={pendingPaymentsCount}
                subtitle="Eligible for release"
                icon={Award}
                accentColor="emerald"
                onClick={() => navigate('/milestones')}
              />
            </MotionStaggerCard>
          </MotionStaggerGrid>

          {/* Assignment Status Distribution + Project Execution & Milestone Progress */}
          <MotionRevealSection className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <AssignmentStatusChart
                data={distribution}
                total={distributionTotal}
                selectedStatus={selectedStatus}
                onSelectStatus={(status) => {
                  setSelectedStatus(status === selectedStatus ? undefined : status);
                  navigate(`/work-allocation?status=${status}`);
                }}
              />
            </div>

            <div className="lg:col-span-7">
              <ProjectProgressList projects={projectsProgress} />
            </div>
          </MotionRevealSection>

          {/* Dedicated Dependency & Work Readiness Monitor */}
          <MotionRevealSection delay={0.05}>
            <div id="dependency-monitor-section">
              <DependencyMonitor
                blockedAssignments={blockedDependencies}
                readyAssignments={readyDependencies}
                totalBlocked={totalBlocked}
                totalReady={totalReady}
              />
            </div>
          </MotionRevealSection>

          {/* Work-Zone Deployment Table + Recent Activity Timeline */}
          <MotionRevealSection delay={0.05} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7">
              <WorkZoneTable
                workZones={workZones}
                selectedZoneId={selectedZone?.workZoneId}
                onSelectZone={(zone) => {
                  setSelectedZone(zone);
                  navigate('/work-zones');
                }}
              />
            </div>

            <div className="lg:col-span-5">
              <RecentActivityTimeline
                events={recentEvents}
                totalElements={recentTotal}
                hasMore={hasMoreEvents}
                onLoadMore={handleLoadMoreActivity}
                isLoadingMore={isLoadingMoreActivity}
              />
            </div>
          </MotionRevealSection>

          {/* Vendor Capacity & Operational Workload */}
          <MotionRevealSection delay={0.05}>
            <VendorWorkloadTable vendors={vendorsWorkload} />
          </MotionRevealSection>
        </div>
      )}
    </PageContainer>
  );
};
