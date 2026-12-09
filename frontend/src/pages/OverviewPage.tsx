import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  HardHat,
  PlayCircle,
  FileCheck,
  ShieldAlert,
  RefreshCw,
  Building,
  MapPin,
  Sliders,
  Landmark,
  CheckCircle2,
  Clock,
  Users,
  UserCheck,
  AlertTriangle,
  Wrench,
  XCircle,
  Pause,
  Play,
  LayoutGrid,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { MetricCard } from '../components/dashboard/MetricCard';
import { AssignmentStatusChart } from '../components/dashboard/AssignmentStatusChart';
import { WorkZoneTable } from '../components/dashboard/WorkZoneTable';
import { DependencyMonitor } from '../components/dashboard/DependencyMonitor';
import { RecentActivityTimeline } from '../components/dashboard/RecentActivityTimeline';
import { DashboardFilters } from '../components/dashboard/DashboardFilters';
import { DashboardSkeleton } from '../components/dashboard/DashboardSkeleton';
import { WorkZoneMap, MapZoneData } from '../components/maps/WorkZoneMap';
import { CommandRoleSummaryBanner } from '../components/commandcenter/CommandRoleSummaryBanner';
import { CommandProjectPerformancePanel } from '../components/commandcenter/CommandProjectPerformancePanel';
import { CommandCenterAlertsPanel } from '../components/commandcenter/CommandCenterAlertsPanel';
import { CommandVendorPerformancePanel } from '../components/commandcenter/CommandVendorPerformancePanel';
import { useAuth } from '../auth/useAuth';
import { commandCenterService } from '../services/commandCenterService';
import { dashboardService } from '../services/dashboardService';
import { projectService } from '../services/projectService';
import { vendorService } from '../services/vendorService';
import { CommandCenterOverviewResponse } from '../types/commandCenter';
import {
  AssignmentDistributionItem,
  BlockedDependencyItem,
  ReadyDependencyItem,
  RecentActivityItem,
  DashboardFilterParams,
  WorkZoneOverviewItem,
} from '../types/dashboard';
import { CustomSelect } from '../components/common/CustomSelect';

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState<DashboardFilterParams>({});
  const [projectsList, setProjectsList] = useState<{ id: string; code: string; name: string }[]>([]);
  const [vendorsList, setVendorsList] = useState<{ id: string; code: string; name: string }[]>([]);

  const [commandData, setCommandData] = useState<CommandCenterOverviewResponse | null>(null);
  const [distribution, setDistribution] = useState<AssignmentDistributionItem[]>([]);
  const [distributionTotal, setDistributionTotal] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);
  const [selectedZoneId, setSelectedZoneId] = useState<string | undefined>(undefined);

  const [blockedDependencies, setBlockedDependencies] = useState<BlockedDependencyItem[]>([]);
  const [readyDependencies, setReadyDependencies] = useState<ReadyDependencyItem[]>([]);
  const [totalBlocked, setTotalBlocked] = useState(0);
  const [totalReady, setTotalReady] = useState(0);

  const [recentEvents, setRecentEvents] = useState<RecentActivityItem[]>([]);
  const [recentTotal, setRecentTotal] = useState(0);
  const [activityPage, setActivityPage] = useState(0);
  const [hasMoreEvents, setHasMoreEvents] = useState(false);
  const [isLoadingMoreActivity, setIsLoadingMoreActivity] = useState(false);

  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true);
  const [refreshIntervalSec, setRefreshIntervalSec] = useState(60);
  const [compactKpis, setCompactKpis] = useState(false);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  // Load filter select entities (authorized DB records)
  useEffect(() => {
    projectService.getProjects({ size: 100 })
      .then((res) => {
        const raw = res?.content || [];
        setProjectsList(raw.map((p) => ({ id: p.id, code: p.projectCode, name: p.projectName })));
      })
      .catch(() => setProjectsList([]));

    vendorService.getVendors({ size: 100 })
      .then((res) => {
        const raw = res?.content || [];
        setVendorsList(raw.map((v) => ({ id: v.id, code: v.vendorCode, name: v.companyName })));
      })
      .catch(() => setVendorsList([]));
  }, []);

  const loadCommandCenterData = useCallback(
    async (currentFilters: DashboardFilterParams, showLoading = true) => {
      if (showLoading) setIsLoading(true);
      setLoadError(null);
      try {
        const [overviewRes, distRes, depRes, activityRes] = await Promise.all([
          commandCenterService.getOverview(currentFilters),
          dashboardService.getAssignmentDistribution(currentFilters).catch(() => null),
          dashboardService
            .getDependencyMonitoring(currentFilters.projectId, currentFilters.workZoneId)
            .catch(() => null),
          dashboardService.getRecentActivity(currentFilters.projectId, 0, 10).catch(() => null),
        ]);

        setCommandData(overviewRes);

        if (!prefsLoaded && overviewRes.preferences) {
          setAutoRefreshEnabled(overviewRes.preferences.autoRefreshEnabled);
          setRefreshIntervalSec(overviewRes.preferences.refreshIntervalSeconds || 60);
          setCompactKpis(overviewRes.preferences.compactKpis);
          setPrefsLoaded(true);
        }

        if (overviewRes.mapZones.length > 0) {
          setSelectedZoneId((prev) =>
            prev && overviewRes.mapZones.some((z) => z.id === prev)
              ? prev
              : overviewRes.mapZones[0].id
          );
        } else {
          setSelectedZoneId(undefined);
        }

        setDistribution(distRes?.distribution || []);
        setDistributionTotal(distRes?.total || 0);

        setBlockedDependencies(depRes?.blockedAssignments || []);
        setReadyDependencies(depRes?.readyAssignments || []);
        setTotalBlocked(depRes?.totalBlocked || 0);
        setTotalReady(depRes?.totalReady || 0);

        if (activityRes) {
          setRecentEvents(activityRes.events || []);
          setRecentTotal(activityRes.totalElements || 0);
          setHasMoreEvents(activityRes.page + 1 < activityRes.totalPages);
        } else {
          setRecentEvents(overviewRes.recentEvents || []);
          setRecentTotal(overviewRes.recentEvents?.length || 0);
          setHasMoreEvents(false);
        }
        setActivityPage(0);
      } catch (err: any) {
        const message =
          err?.response?.data?.message ||
          err?.message ||
          'Unable to synchronize Command Center telemetry from the database.';
        setLoadError(message);
      } finally {
        if (showLoading) setIsLoading(false);
      }
    },
    [prefsLoaded]
  );

  useEffect(() => {
    loadCommandCenterData(filters, true);
  }, [loadCommandCenterData, filters]);

  // Controlled periodic polling — strictly labeled as periodic refresh, never fake streaming
  useEffect(() => {
    if (!autoRefreshEnabled || refreshIntervalSec < 15) return;
    const timer = window.setInterval(() => {
      loadCommandCenterData(filters, false);
    }, refreshIntervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [autoRefreshEnabled, refreshIntervalSec, filters, loadCommandCenterData]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadCommandCenterData(filters, false);
    setTimeout(() => setIsRefreshing(false), 350);
  };

  const handleToggleAutoRefresh = async () => {
    const next = !autoRefreshEnabled;
    setAutoRefreshEnabled(next);
    try {
      await commandCenterService.updatePreferences({
        autoRefreshEnabled: next,
        refreshIntervalSeconds: refreshIntervalSec,
      });
    } catch {
      // keep local state if offline
    }
  };

  const handleIntervalChange = async (seconds: number) => {
    setRefreshIntervalSec(seconds);
    try {
      await commandCenterService.updatePreferences({
        autoRefreshEnabled,
        refreshIntervalSeconds: seconds,
      });
    } catch {
      // keep local state if offline
    }
  };

  const handleToggleCompactKpis = async () => {
    const next = !compactKpis;
    setCompactKpis(next);
    try {
      await commandCenterService.updatePreferences({ compactKpis: next });
    } catch {
      // keep local state
    }
  };

  const handleAcknowledgeAlert = async (alertId: string, comment?: string) => {
    const updated = await commandCenterService.acknowledgeAlert(alertId, comment);
    setCommandData((prev) =>
      prev
        ? {
            ...prev,
            alerts: prev.alerts.map((a) => (a.id === updated.id ? updated : a)),
          }
        : prev
    );
  };

  const handleResolveAlert = async (alertId: string, comment: string) => {
    const updated = await commandCenterService.resolveAlert(alertId, comment);
    setCommandData((prev) =>
      prev
        ? {
            ...prev,
            alerts: prev.alerts.map((a) => (a.id === updated.id ? updated : a)),
          }
        : prev
    );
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

  const mapZones: MapZoneData[] = useMemo(() => {
    if (!commandData) return [];
    return commandData.mapZones
      .filter((z) => z.latitude !== null && z.longitude !== null)
      .map((z) => ({
        id: z.id,
        code: z.code,
        name: z.name,
        pinCode: z.pincode,
        locality: z.locality,
        district: z.district,
        state: z.state,
        projectId: z.projectId,
        projectName: z.projectName,
        status: z.visualStatus,
        currentWorkType: z.currentWorkType || undefined,
        assignedVendorName: z.assignedVendorName || undefined,
        assignedVendors: z.assignedVendors,
        activeWork: z.activeWorkCount,
        totalAssignments: z.totalAssignments,
        blockedWork: z.blockedWorkCount,
        completedWork: z.completedWorkCount,
        delayedWork: z.delayedWorkCount,
        pendingInspectionsCount: z.pendingInspectionsCount,
        openIncidentsCount: z.openIncidentsCount,
        workersOnSiteCount: z.workersOnSiteCount,
        boundaryPolygonJson: z.boundaryPolygonJson,
        geofenceRadiusMeters: z.geofenceRadiusMeters,
        dependencyStatus: z.dependencyStatus,
        blockingReason: z.blockingReason || undefined,
        lat: Number(z.latitude),
        lng: Number(z.longitude),
      }));
  }, [commandData]);

  const zoneTableItems: WorkZoneOverviewItem[] = useMemo(() => {
    if (!commandData) return [];
    return commandData.mapZones.map((z) => ({
      workZoneId: z.id,
      zoneCode: z.code,
      zoneName: z.name,
      pincode: z.pincode,
      locality: z.locality,
      district: z.district,
      state: z.state,
      projectId: z.projectId,
      projectCode: z.projectCode,
      projectName: z.projectName,
      centerLatitude: z.latitude,
      centerLongitude: z.longitude,
      totalAssignments: z.totalAssignments,
      activeWork: z.activeWorkCount,
      blockedWork: z.blockedWorkCount,
      completedWork: z.completedWorkCount,
      operationalStatus: z.visualStatus,
    }));
  }, [commandData]);

  const selectedCommandZone = useMemo(
    () => commandData?.mapZones.find((z) => z.id === selectedZoneId),
    [commandData, selectedZoneId]
  );

  const zoneOptions = useMemo(() => {
    if (!commandData) return [];
    return commandData.mapZones.map((z) => ({ id: z.id, code: z.code, name: z.name }));
  }, [commandData]);

  const activeFilterCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== '' && v !== 'ALL'
  ).length;

  const isFinance = user?.role === 'FINANCE_OFFICER';
  const kpis = commandData?.kpis;

  return (
    <PageContainer>
      {/* Command Center Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-200/90">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl md:text-2xl font-bold text-slate-900">
              InfraPulse Command Center
            </h1>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-[#1D4ED8] border border-blue-200 whitespace-nowrap shrink-0">
              Operations Intelligence
            </span>
          </div>
          <p className="text-xs text-[#718096] mt-1 font-medium">
            Centralized database-backed infrastructure operations across projects, zones, contractors, quality QA, milestones, and WorkerTrust safety.
          </p>
        </div>

        {/* Controlled Polling + Project Scope + Compact Toggle */}
        <div className="flex items-center gap-2 flex-wrap">
          {commandData?.syncMetadata && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-[11px] text-slate-700 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>
                Synced {new Date(commandData.syncMetadata.evaluatedAt).toLocaleTimeString()}
              </span>
              <button
                type="button"
                onClick={handleToggleAutoRefresh}
                className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold inline-flex items-center gap-1"
                title="Toggle controlled periodic refresh"
              >
                {autoRefreshEnabled ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {autoRefreshEnabled ? `${refreshIntervalSec}s` : 'Paused'}
              </button>
              <select
                aria-label="Polling interval seconds"
                value={refreshIntervalSec}
                onChange={(e) => handleIntervalChange(Number(e.target.value))}
                className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value={30}>30s</option>
                <option value={60}>60s</option>
                <option value={120}>120s</option>
              </select>
            </div>
          )}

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
            onClick={handleToggleCompactKpis}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:text-[#2563EB] transition-colors"
            title="Toggle KPI grid density"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{compactKpis ? 'Expanded' : 'Compact'}</span>
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:text-[#2563EB] hover:border-blue-200 transition-all shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* 7-Facet Global Filter Bar */}
      <DashboardFilters
        filters={filters}
        projects={projectsList}
        zones={zoneOptions}
        vendors={vendorsList}
        onApplyFilters={(next) => setFilters(next)}
        onClearFilters={() => setFilters({})}
        activeCount={activeFilterCount}
      />

      {loadError && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between gap-4 text-xs"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 shrink-0"
          >
            Retry Sync
          </button>
        </div>
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : commandData && kpis ? (
        <div className="space-y-6">
          {/* Role-Specific Focus Summary */}
          <CommandRoleSummaryBanner
            roleSection={commandData.roleSection}
            onNavigate={(path) => navigate(path)}
          />

          {/* 14 Real-Database Operational KPI Cards */}
          <section aria-label="Operational Key Performance Indicators">
            <div
              className={`grid gap-3.5 ${
                compactKpis
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5'
              }`}
            >
              <MetricCard
                title="Total Projects"
                value={kpis.totalProjects}
                subtitle="Authorized portfolio"
                icon={FolderKanban}
                accentColor="navy"
                onClick={() => navigate('/projects')}
              />
              <MetricCard
                title="Active Projects"
                value={kpis.activeProjects}
                subtitle="Under execution"
                icon={PlayCircle}
                accentColor="teal"
                onClick={() => navigate('/projects')}
              />
              <MetricCard
                title="Completed Projects"
                value={kpis.completedProjects}
                subtitle="Verified delivery"
                icon={CheckCircle2}
                accentColor="emerald"
                onClick={() => navigate('/projects')}
              />
              <MetricCard
                title="Delayed Projects"
                value={kpis.delayedProjects}
                subtitle="Past target schedule"
                icon={Clock}
                accentColor="rose"
                alertBadge={kpis.delayedProjects > 0 ? 'DELAYED' : undefined}
                onClick={() => navigate('/projects')}
              />
              <MetricCard
                title="Total Work Zones"
                value={kpis.totalWorkZones}
                subtitle="Geospatial corridors"
                icon={MapPin}
                accentColor="blue"
                onClick={() => navigate('/work-zones')}
              />
              <MetricCard
                title="Active Vendors"
                value={kpis.activeVendors}
                subtitle="Qualified contractors"
                icon={HardHat}
                accentColor="amber"
                onClick={() => navigate('/vendors')}
              />
              <MetricCard
                title="Approved Workers"
                value={kpis.approvedWorkers}
                subtitle={isFinance ? 'Eligible headcount' : 'WorkerTrust cleared'}
                icon={UserCheck}
                accentColor="emerald"
                onClick={() => navigate('/workertrust')}
              />
              <MetricCard
                title="Workers On Site"
                value={kpis.workersOnSite}
                subtitle={isFinance ? 'Privacy restricted' : 'Active gate check-ins'}
                icon={Users}
                accentColor="teal"
                onClick={() => !isFinance && navigate('/workertrust')}
              />
              <MetricCard
                title="Pending Inspections"
                value={kpis.pendingInspections}
                subtitle="Awaiting QA sign-off"
                icon={FileCheck}
                accentColor="purple"
                alertBadge={kpis.pendingInspections > 0 ? 'QUEUE' : undefined}
                onClick={() => navigate('/quality-inspection')}
              />
              <MetricCard
                title="Failed Inspections"
                value={kpis.failedInspections}
                subtitle="QA fail verdicts"
                icon={XCircle}
                accentColor="rose"
                onClick={() => navigate('/human-review')}
              />
              <MetricCard
                title="Blocked Assignments"
                value={kpis.blockedAssignments}
                subtitle="Dependency locks"
                icon={Sliders}
                accentColor="rose"
                alertBadge={kpis.blockedAssignments > 0 ? 'BLOCKED' : undefined}
                onClick={() => navigate('/work-dependencies')}
              />
              <MetricCard
                title="Pending Milestones"
                value={kpis.pendingMilestoneApprovals}
                subtitle="Awaiting approval"
                icon={Landmark}
                accentColor="amber"
                onClick={() => navigate('/milestones')}
              />
              <MetricCard
                title="Open Safety Incidents"
                value={kpis.openSafetyIncidents}
                subtitle={isFinance ? 'Security restricted' : 'Unresolved site reports'}
                icon={ShieldAlert}
                accentColor="rose"
                alertBadge={!isFinance && kpis.openSafetyIncidents > 0 ? 'OPEN' : undefined}
                onClick={() => !isFinance && navigate('/workertrust')}
              />
              <MetricCard
                title="Corrective Actions"
                value={kpis.outstandingCorrectiveActions}
                subtitle="Open rework items"
                icon={Wrench}
                accentColor="amber"
                onClick={() => navigate('/corrective-actions')}
              />
            </div>
          </section>

          {/* Centralized Operational Alerts Panel */}
          <CommandCenterAlertsPanel
            alerts={commandData.alerts}
            userRole={user?.role || 'VIEWER'}
            onAcknowledge={handleAcknowledgeAlert}
            onResolve={handleResolveAlert}
            onOpenProject={(id) => navigate(`/projects/${id}`)}
          />

          {/* Project Performance Matrix */}
          <CommandProjectPerformancePanel
            projects={commandData.projectPerformance}
            onOpenProject={(id) => navigate(`/projects/${id}`)}
          />

          {/* Assignment Status Donut + Dependency Readiness Monitor */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <AssignmentStatusChart
                data={distribution}
                total={distributionTotal}
                selectedStatus={selectedStatus}
                onSelectStatus={(st) => {
                  setSelectedStatus(st === selectedStatus ? undefined : st);
                  navigate(`/work-allocation?status=${st}`);
                }}
              />
            </div>
            <div className="lg:col-span-7" id="dependency-monitor-section">
              <DependencyMonitor
                blockedAssignments={blockedDependencies}
                readyAssignments={readyDependencies}
                totalBlocked={totalBlocked}
                totalReady={totalReady}
              />
            </div>
          </div>

          {/* Interactive Infrastructure Map + Spatial Zone Directory */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 flex flex-col">
              <div className="bg-white rounded-2xl p-5 border border-surface-border shadow-card flex flex-col flex-1 h-full">
                <div className="shrink-0 flex items-center justify-between pb-3 mb-3 border-b border-surface-border">
                  <div>
                    <h3 className="font-bold text-sm text-ink-primary flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-blue-600" />
                      Spatial Operational Work-Zone Grid
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      Boundaries, contractor assignments, delays, pending QA &amp; site incidents
                    </p>
                  </div>
                  {selectedCommandZone && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-navy-800 font-bold">
                      {selectedCommandZone.code}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-h-[420px] flex flex-col">
                  <WorkZoneMap
                    zones={mapZones}
                    selectedZoneId={selectedZoneId}
                    onSelectZone={(zone) => setSelectedZoneId(zone.id)}
                    height="100%"
                  />
                </div>

                {selectedCommandZone && (
                  <div className="shrink-0 mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-ink-primary">{selectedCommandZone.name}</div>
                      <div className="text-[11px] text-ink-muted">
                        PIN {selectedCommandZone.pincode} — {selectedCommandZone.locality}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-1.5 text-[11px]">
                        <span>Vendors: {selectedCommandZone.assignedVendors.join(', ') || 'Unassigned'}</span>
                        {!isFinance && <span>Workers On Site: {selectedCommandZone.workersOnSiteCount}</span>}
                        <span>QA Queue: {selectedCommandZone.pendingInspectionsCount}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          selectedCommandZone.visualStatus === 'BLOCKED'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : selectedCommandZone.visualStatus === 'DELAYED'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {selectedCommandZone.visualStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/projects/${selectedCommandZone.projectId}`)}
                        className="px-2.5 py-1 rounded-lg bg-[#2563EB] text-white font-semibold hover:bg-[#1D4ED8]"
                      >
                        View Project
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <WorkZoneTable
                workZones={zoneTableItems}
                selectedZoneId={selectedZoneId}
                onSelectZone={(zone) => setSelectedZoneId(zone.workZoneId)}
              />
            </div>
          </div>

          {/* Factual Contractor Performance Overview + Recent Activity Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7">
              <CommandVendorPerformancePanel
                vendors={commandData.vendorPerformance}
                onOpenVendor={(vendorId) => navigate(`/vendors/${vendorId}`)}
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
          </div>
        </div>
      ) : null}
    </PageContainer>
  );
};
