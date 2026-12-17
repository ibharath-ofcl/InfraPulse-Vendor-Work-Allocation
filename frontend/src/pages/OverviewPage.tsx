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
import { mockMilestones } from '../data/mockMilestones';
import { FALLBACK_PROJECTS } from '../data/fallbackProjects';
import {
  FALLBACK_DASHBOARD_SUMMARY,
  FALLBACK_DISTRIBUTION,
  FALLBACK_PROJECT_PROGRESS,
  FALLBACK_WORK_ZONE_OVERVIEWS,
  FALLBACK_BLOCKED_DEPENDENCIES,
  FALLBACK_READY_DEPENDENCIES,
  FALLBACK_VENDORS_WORKLOAD,
  FALLBACK_RECENT_ACTIVITY,
} from '../data/fallbackDashboard';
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
  const [filters, setFilters] = useState<DashboardFilterParams>({});
  const [projectsList, setProjectsList] = useState<{ id: string; code: string; name: string }[]>([]);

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
    initialCached?.registeredVendors ?? initialRaw?.vendorsCount ?? 3
  );

  useEffect(() => {
    projectService.getProjects({ size: 100 })
      .then((res) => {
        const raw = res?.content && res.content.length > 0 ? res.content : FALLBACK_PROJECTS;
        setProjectsList(raw.map((p) => ({
          id: p.id,
          code: p.projectCode,
          name: p.projectName,
        })));
      })
      .catch(() => {
        setProjectsList(FALLBACK_PROJECTS.map((p) => ({
          id: p.id,
          code: p.projectCode,
          name: p.projectName,
        })));
      });
  }, []);

  const loadDashboardData = useCallback(async (currentFilters: DashboardFilterParams, showLoading = true) => {
    if (showLoading) setIsLoading(true);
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
      ] = await Promise.all([
        dashboardService.getSummary(currentFilters).catch(() => null),
        dashboardService.getAssignmentDistribution(currentFilters).catch(() => null),
        dashboardService.getProjectProgress(currentFilters.projectId).catch(() => null),
        dashboardService.getWorkZones({ ...currentFilters, size: 50 }).catch(() => null),
        dashboardService.getDependencyMonitoring(currentFilters.projectId, currentFilters.workZoneId).catch(() => null),
        dashboardService.getVendorWorkload(currentFilters.projectId).catch(() => null),
        dashboardService.getRecentActivity(currentFilters.projectId, 0, 10).catch(() => null),
        vendorService.getVendors({ size: 100 }).catch(() => ({ totalElements: 3, content: [] })),
      ]);

      const selectedProj = currentFilters.projectId && currentFilters.projectId !== 'ALL'
        ? currentFilters.projectId
        : undefined;

      const filteredFallbackProgress = selectedProj
        ? FALLBACK_PROJECT_PROGRESS.filter(p => p.projectId === selectedProj || p.projectCode === selectedProj)
        : FALLBACK_PROJECT_PROGRESS;

      const filteredFallbackZones = selectedProj
        ? FALLBACK_WORK_ZONE_OVERVIEWS.filter(z => z.projectId === selectedProj || z.projectCode === selectedProj)
        : FALLBACK_WORK_ZONE_OVERVIEWS;

      const filteredFallbackBlocked = selectedProj
        ? FALLBACK_BLOCKED_DEPENDENCIES.filter(d => d.projectId === selectedProj || d.projectCode === selectedProj)
        : FALLBACK_BLOCKED_DEPENDENCIES;

      const filteredFallbackReady = selectedProj
        ? FALLBACK_READY_DEPENDENCIES.filter(d => d.projectId === selectedProj || d.projectCode === selectedProj)
        : FALLBACK_READY_DEPENDENCIES;

      const resolvedSummary: DashboardSummary =
        summaryData && summaryData.totalProjects > 0
          ? summaryData
          : selectedProj
            ? (() => {
                const matchingProj = FALLBACK_PROJECTS.find(
                  (p) => p.id === selectedProj || p.projectCode === selectedProj
                );
                return {
                  totalProjects: 1,
                  activeAssignments: matchingProj?.status === 'ACTIVE' ? 3 : 1,
                  pendingAcceptance: 1,
                  inProgress: matchingProj?.status === 'ACTIVE' ? 2 : 0,
                  awaitingReview: 1,
                  dependencyBlocked: selectedProj === 'PRJ-CHE-101' ? 1 : 0,
                  readyForNextStage: 1,
                  completedAssignments: matchingProj?.status === 'COMPLETED' ? 4 : 2,
                  totalAssignments: 4,
                };
              })()
            : FALLBACK_DASHBOARD_SUMMARY;
      setSummary(resolvedSummary);

      const resolvedDist =
        distData && distData.distribution && distData.distribution.length > 0
          ? distData.distribution
          : FALLBACK_DISTRIBUTION;
      const resolvedDistTotal =
        distData && distData.distribution && distData.distribution.length > 0
          ? distData.total || 0
          : FALLBACK_DASHBOARD_SUMMARY.totalAssignments;
      setDistribution(resolvedDist);
      setDistributionTotal(resolvedDistTotal);

      const resolvedProgress =
        progressData && progressData.projects && progressData.projects.length > 0
          ? progressData.projects
          : filteredFallbackProgress;
      setProjectsProgress(resolvedProgress);

      const resolvedZones =
        zonesData && zonesData.workZones && zonesData.workZones.length > 0
          ? zonesData.workZones
          : filteredFallbackZones;
      setWorkZones(resolvedZones);
      setSelectedZone(resolvedZones.length > 0 ? resolvedZones[0] : undefined);

      const resolvedBlocked =
        depData && depData.blockedAssignments && depData.blockedAssignments.length > 0
          ? depData.blockedAssignments
          : filteredFallbackBlocked;
      const resolvedReady =
        depData && depData.readyAssignments && depData.readyAssignments.length > 0
          ? depData.readyAssignments
          : filteredFallbackReady;
      const resolvedTotalBlocked =
        depData?.totalBlocked && depData.totalBlocked > 0
          ? depData.totalBlocked
          : filteredFallbackBlocked.length;
      const resolvedTotalReady =
        depData?.totalReady && depData.totalReady > 0
          ? depData.totalReady
          : filteredFallbackReady.length;
      setBlockedDependencies(resolvedBlocked);
      setReadyDependencies(resolvedReady);
      setTotalBlocked(resolvedTotalBlocked);
      setTotalReady(resolvedTotalReady);

      const resolvedWorkload =
        workloadData && workloadData.vendors && workloadData.vendors.length > 0
          ? workloadData.vendors
          : FALLBACK_VENDORS_WORKLOAD;
      setVendorsWorkload(resolvedWorkload);

      const resolvedRecent =
        activityData && activityData.events && activityData.events.length > 0
          ? activityData.events
          : FALLBACK_RECENT_ACTIVITY;
      const resolvedRecentTotal =
        activityData?.totalElements && activityData.totalElements > 0
          ? activityData.totalElements
          : FALLBACK_RECENT_ACTIVITY.length;
      const resolvedHasMore = activityData ? activityData.page + 1 < activityData.totalPages : false;
      const resolvedVendorsCount = vendorsData?.totalElements || workloadData?.vendors?.length || 3;
      setRecentEvents(resolvedRecent);
      setRecentTotal(resolvedRecentTotal);
      setActivityPage(0);
      setHasMoreEvents(resolvedHasMore);
      setRegisteredVendors(resolvedVendorsCount);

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
      setSummary(FALLBACK_DASHBOARD_SUMMARY);
      setDistribution(FALLBACK_DISTRIBUTION);
      setDistributionTotal(FALLBACK_DASHBOARD_SUMMARY.totalAssignments);
      setProjectsProgress(FALLBACK_PROJECT_PROGRESS);
      setWorkZones(FALLBACK_WORK_ZONE_OVERVIEWS);
      setSelectedZone(FALLBACK_WORK_ZONE_OVERVIEWS[0]);
      setBlockedDependencies(FALLBACK_BLOCKED_DEPENDENCIES);
      setReadyDependencies(FALLBACK_READY_DEPENDENCIES);
      setTotalBlocked(FALLBACK_BLOCKED_DEPENDENCIES.length);
      setTotalReady(FALLBACK_READY_DEPENDENCIES.length);
      setVendorsWorkload(FALLBACK_VENDORS_WORKLOAD);
      setRecentEvents(FALLBACK_RECENT_ACTIVITY);
      setRecentTotal(FALLBACK_RECENT_ACTIVITY.length);
      setRegisteredVendors(3);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [cacheScope]);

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
  const pendingMilestonesCount = mockMilestones.filter(m => m.approvalStatus === 'ELIGIBLE' || m.approvalStatus === 'LOCKED').length;
  const pendingPaymentsCount = mockMilestones.filter(m => m.approvalStatus === 'ELIGIBLE').length;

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
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-semibold transition-colors shadow-xs"
          >
            <Radar className="w-3.5 h-3.5" />
            <span>Command Center</span>
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-surface-border rounded-xl shadow-xs text-xs text-ink-primary">
            <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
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
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:text-[#2563EB] hover:border-blue-200 transition-all shadow-xs"
            title="Refresh operational data"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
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
