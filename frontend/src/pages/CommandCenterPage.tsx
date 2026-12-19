import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw,
  MapPin,
  Clock,
  AlertTriangle,
  Pause,
  Play,
  Radar,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { DashboardSkeleton } from '../components/dashboard/DashboardSkeleton';
import { WorkZoneMap, MapZoneData } from '../components/maps/WorkZoneMap';
import { CommandRoleSummaryBanner } from '../components/commandcenter/CommandRoleSummaryBanner';
import { CommandControlBar } from '../components/commandcenter/CommandControlBar';
import { CommandTelemetryPods } from '../components/commandcenter/CommandTelemetryPods';
import { CommandProjectPerformancePanel } from '../components/commandcenter/CommandProjectPerformancePanel';
import { CommandCenterAlertsPanel } from '../components/commandcenter/CommandCenterAlertsPanel';
import { CommandVendorPerformancePanel } from '../components/commandcenter/CommandVendorPerformancePanel';
import { useAuth } from '../auth/useAuth';
import { useTheme } from '../context/ThemeContext';
import { formatRadiusFromMeters, formatSiteTimeOnly } from '../utils/settingsFormatters';
import { commandCenterService } from '../services/commandCenterService';
import { projectService } from '../services/projectService';
import { vendorService } from '../services/vendorService';
import { LayoutGroup, motion } from 'framer-motion';
import { CommandCenterOverviewResponse } from '../types/commandCenter';
import { DashboardFilterParams } from '../types/dashboard';
import { buildAuthCacheScope, getRouteCache, setRouteCache } from '../utils/routeDataCache';
import { APPLE_SPRING, MotionRevealSection } from '../components/common/MotionPrimitives';

type MapLayerFilter = 'STATUS' | 'BLOCKED' | 'DELAYED' | 'ACTIVE_SITE';

export const CommandCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const { siteSettings } = useTheme();
  const cacheScope = buildAuthCacheScope(user?.id, user?.role);
  const initialCachedCommand = getRouteCache<CommandCenterOverviewResponse>(
    cacheScope,
    'command-center:ALL'
  );

  const [isLoading, setIsLoading] = useState(!initialCachedCommand);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState<DashboardFilterParams>({});
  const [projectsList, setProjectsList] = useState<{ id: string; code: string; name: string }[]>([]);
  const [vendorsList, setVendorsList] = useState<{ id: string; code: string; name: string }[]>([]);

  const [commandData, setCommandData] = useState<CommandCenterOverviewResponse | null>(
    initialCachedCommand
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string | undefined>(
    initialCachedCommand?.mapZones?.[0]?.id
  );
  const [mapLayer, setMapLayer] = useState<MapLayerFilter>('STATUS');

  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true);
  const [refreshIntervalSec, setRefreshIntervalSec] = useState(60);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  // Load filter dropdown entities from authorized database APIs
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
        const overviewRes = await commandCenterService.getOverview(currentFilters);
        setCommandData(overviewRes);
        const cacheKey = `command-center:${currentFilters.projectId || 'ALL'}`;
        if (Object.values(currentFilters).filter((v) => v !== undefined && v !== '' && v !== 'ALL').length <= 1) {
          setRouteCache(cacheScope, cacheKey, overviewRes);
        }

        if (!prefsLoaded && overviewRes.preferences) {
          setAutoRefreshEnabled(overviewRes.preferences.autoRefreshEnabled);
          setRefreshIntervalSec(overviewRes.preferences.refreshIntervalSeconds || 60);
          const prefLayer = overviewRes.preferences.preferredMapLayer;
          if (prefLayer === 'BLOCKED' || prefLayer === 'DELAYED' || prefLayer === 'ACTIVE_SITE' || prefLayer === 'STATUS') {
            setMapLayer(prefLayer);
          }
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
    [prefsLoaded, cacheScope]
  );

  useEffect(() => {
    const cacheKey = `command-center:${filters.projectId || 'ALL'}`;
    const cached = getRouteCache<CommandCenterOverviewResponse>(cacheScope, cacheKey);
    if (cached) {
      setCommandData(cached);
    }
    loadCommandCenterData(filters, !cached);
  }, [loadCommandCenterData, filters, cacheScope]);

  // Controlled periodic polling — explicitly labeled as periodic refresh, never fake live streaming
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
      // preserve local toggle if temporarily offline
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
      // preserve local interval if temporarily offline
    }
  };

  const handleMapLayerChange = async (layer: MapLayerFilter) => {
    setMapLayer(layer);
    try {
      await commandCenterService.updatePreferences({ preferredMapLayer: layer });
    } catch {
      // keep local filter active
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

  const isFinance = user?.role === 'FINANCE_OFFICER';

  const mapZones: MapZoneData[] = useMemo(() => {
    if (!commandData) return [];
    return commandData.mapZones
      .filter((z) => z.latitude !== null && z.longitude !== null)
      .filter((z) => {
        if (mapLayer === 'BLOCKED') return z.blockedWorkCount > 0 || z.visualStatus === 'BLOCKED';
        if (mapLayer === 'DELAYED') return z.delayedWorkCount > 0 || z.visualStatus === 'DELAYED';
        if (mapLayer === 'ACTIVE_SITE') {
          return isFinance ? z.pendingInspectionsCount > 0 : z.workersOnSiteCount > 0 || z.openIncidentsCount > 0;
        }
        return true;
      })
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
  }, [commandData, mapLayer, isFinance]);

  const selectedCommandZone = useMemo(
    () => commandData?.mapZones.find((z) => z.id === selectedZoneId),
    [commandData, selectedZoneId]
  );

  const zoneOptions = useMemo(() => {
    if (!commandData) return [];
    return commandData.mapZones.map((z) => ({ id: z.id, code: z.code, name: z.name }));
  }, [commandData]);

  const kpis = commandData?.kpis;

  return (
    <PageContainer>
      {/* Tactical Command Header */}
      <div className="liquid-glass-header-band flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Radar className="w-5 h-5 text-[#2563EB]" />
            <h1 className="text-xl md:text-2xl font-bold text-slate-900">
              InfraPulse Command Center
            </h1>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200 whitespace-nowrap shrink-0">
              Operations Intelligence
            </span>
          </div>
          <p className="text-xs text-ink-secondary mt-1 font-medium">
            Incident &amp; escalation triage, WorkerTrust safety posture, geospatial corridor boundaries, and contractor QA standing.
          </p>
        </div>

        {/* Controlled Periodic Polling + Quick Navigation */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {hasPermission('VIEW_OVERVIEW') && (
            <button
              type="button"
              onClick={() => navigate('/overview')}
              className="liquid-glass-capsule px-3.5 py-2 rounded-full text-xs font-semibold text-ink-primary hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              Operations Dashboard
            </button>
          )}

          {commandData?.syncMetadata && (
            <div className="liquid-glass-capsule flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] text-ink-primary font-medium">
              <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
              <span>
                Synced{' '}
                {formatSiteTimeOnly(
                  commandData.syncMetadata.evaluatedAt,
                  siteSettings.timeFormat,
                  siteSettings.timezone
                )}
              </span>
              <span className="liquid-glass-capsule-divider" aria-hidden="true" />
              <button
                type="button"
                onClick={handleToggleAutoRefresh}
                className="px-2 py-0.5 rounded-full bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/18 text-ink-primary font-semibold inline-flex items-center gap-1 cursor-pointer"
                title="Toggle controlled periodic refresh"
              >
                {autoRefreshEnabled ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {autoRefreshEnabled ? `${refreshIntervalSec}s` : 'Paused'}
              </button>
              <select
                aria-label="Polling interval seconds"
                value={refreshIntervalSec}
                onChange={(e) => handleIntervalChange(Number(e.target.value))}
                className="bg-transparent font-semibold text-ink-primary focus:outline-none cursor-pointer"
              >
                <option value={30}>30s</option>
                <option value={60}>60s</option>
                <option value={120}>120s</option>
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            title="Refresh Command Center"
            aria-label="Refresh Command Center"
            className="liquid-glass-circle w-9 h-9 text-ink-primary cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#2563EB] dark:text-blue-400 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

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

      {isLoading && !commandData ? (
        <DashboardSkeleton />
      ) : commandData && kpis ? (
        <div className="space-y-6">
          {/* Role Focus Banner */}
          <CommandRoleSummaryBanner
            roleSection={commandData.roleSection}
            onNavigate={(path) => navigate(path)}
          />

          {/* Compact Inline Command Filter Strip */}
          <CommandControlBar
            filters={filters}
            projects={projectsList}
            zones={zoneOptions}
            vendors={vendorsList}
            onChange={(next) => setFilters(next)}
            onReset={() => setFilters({})}
          />

          {/* 4 Grouped Command Telemetry Domain Pods (Zero repetitive MetricCards) */}
          <CommandTelemetryPods
            kpis={kpis}
            roleSection={commandData.roleSection}
            isFinance={isFinance}
            onNavigate={(path) => navigate(path)}
          />

          {/* Tactical Split Workbench: Geospatial Command Map (7 cols) + Alert Escalation Queue (5 cols) */}
          <MotionRevealSection className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-7 flex flex-col">
              <div className="bg-white rounded-2xl p-5 border border-surface-border shadow-card flex flex-col flex-1 h-full">
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-surface-border">
                  <div>
                    <h3 className="font-bold text-sm text-ink-primary flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#2563EB]" />
                      Geospatial Command Overlay
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      Zone boundaries, prerequisite locks, delays, and site presence telemetry
                    </p>
                  </div>

                  {/* Interactive Layer Optical Segmented Capsule */}
                  <LayoutGroup id="cc-map-layer-chips">
                    <div className="liquid-glass-capsule rounded-full p-1 flex flex-wrap items-center gap-1 text-[11px]">
                      {(
                        [
                          { id: 'STATUS', label: 'All Zones' },
                          { id: 'BLOCKED', label: 'Blocked' },
                          { id: 'DELAYED', label: 'Delayed' },
                          { id: 'ACTIVE_SITE', label: isFinance ? 'QA Queue' : 'Site Presence' },
                        ] as { id: MapLayerFilter; label: string }[]
                      ).map((chip) => {
                        const active = mapLayer === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => handleMapLayerChange(chip.id)}
                            className={`relative px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'text-white'
                                : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="cc-map-layer-pill"
                                transition={APPLE_SPRING}
                                className="absolute inset-0 rounded-full bg-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_10px_rgba(37,99,235,0.28)] z-0"
                              />
                            )}
                            <span className="relative z-10">{chip.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </LayoutGroup>
                </div>

                <div className="flex-1 min-h-[400px] flex flex-col">
                  <WorkZoneMap
                    zones={mapZones}
                    selectedZoneId={selectedZoneId}
                    onSelectZone={(zone) => setSelectedZoneId(zone.id)}
                    onResetFilters={() => handleMapLayerChange('STATUS')}
                    height="100%"
                  />
                </div>

                {selectedCommandZone && (
                  <div className="shrink-0 mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-ink-primary">
                        {selectedCommandZone.name} ({selectedCommandZone.code})
                      </div>
                      <div className="text-[11px] text-ink-muted">
                        PIN {selectedCommandZone.pincode} — Vendors:{' '}
                        {selectedCommandZone.assignedVendors.join(', ') || 'Unassigned'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {selectedCommandZone.geofenceRadiusMeters ? (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                          Geofence: {formatRadiusFromMeters(selectedCommandZone.geofenceRadiusMeters, siteSettings.distanceUnit)}
                        </span>
                      ) : null}
                      {!isFinance && siteSettings.enableWorkerTrustBadges && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                          On Site: {selectedCommandZone.workersOnSiteCount}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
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

            <div className="xl:col-span-5">
              <CommandCenterAlertsPanel
                alerts={commandData.alerts}
                userRole={user?.role || 'VIEWER'}
                onAcknowledge={handleAcknowledgeAlert}
                onResolve={handleResolveAlert}
                onOpenProject={(id) => navigate(`/projects/${id}`)}
              />
            </div>
          </MotionRevealSection>

          {/* Executive Intelligence Pair: Project Performance & Health Matrix + Contractor QA Ledger */}
          <MotionRevealSection delay={0.05} className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-6">
              <CommandProjectPerformancePanel
                projects={commandData.projectPerformance}
                onOpenProject={(id) => navigate(`/projects/${id}`)}
              />
            </div>

            <div className="xl:col-span-6">
              <CommandVendorPerformancePanel
                vendors={commandData.vendorPerformance}
                onOpenVendor={(vendorId) => navigate(`/vendors/${vendorId}`)}
              />
            </div>
          </MotionRevealSection>
        </div>
      ) : null}
    </PageContainer>
  );
};
