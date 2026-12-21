import { dashboardService } from '../services/dashboardService';
import { commandCenterService } from '../services/commandCenterService';
import { projectService } from '../services/projectService';
import { vendorService } from '../services/vendorService';
import { workZoneService } from '../services/workZoneService';
import { workAssignmentService } from '../services/workAssignmentService';
import { workDependencyService } from '../services/workDependencyService';
import { analyticsService } from '../services/analyticsService';
import { workertrustService } from '../services/workertrustService';
import { smartbidService } from '../services/smartbidService';

interface CacheEntry<T> {
  value: T;
  updatedAt: number;
}

const DEFAULT_TTL_MS = 120_000;
const routeCacheStore = new Map<string, CacheEntry<unknown>>();
const inflightPrefetches = new Map<string, Promise<void>>();
let warmedScopeKey: string | null = null;

const makeKey = (scopeKey: string, cacheKey: string) => `${scopeKey}::${cacheKey}`;

export const buildAuthCacheScope = (userId?: string | null, role?: string | null): string => {
  return `${userId || 'anon'}:${role || 'GUEST'}`;
};

export function getRouteCache<T>(
  scopeKey: string,
  cacheKey: string,
  ttlMs: number = DEFAULT_TTL_MS
): T | null {
  const entry = routeCacheStore.get(makeKey(scopeKey, cacheKey));
  if (!entry) return null;
  if (Date.now() - entry.updatedAt > ttlMs) {
    routeCacheStore.delete(makeKey(scopeKey, cacheKey));
    return null;
  }
  return entry.value as T;
}

export function setRouteCache<T>(scopeKey: string, cacheKey: string, value: T): void {
  routeCacheStore.set(makeKey(scopeKey, cacheKey), {
    value,
    updatedAt: Date.now(),
  });
}

export function invalidateRouteCachePrefix(prefix: string): void {
  for (const key of routeCacheStore.keys()) {
    if (key.includes(prefix)) {
      routeCacheStore.delete(key);
    }
  }
}

export function clearRouteDataCache(): void {
  routeCacheStore.clear();
  inflightPrefetches.clear();
  warmedScopeKey = null;
}

const isTestEnvironment = (): boolean => {
  return (
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test')
  );
};

async function runDeduplicatedPrefetch(dedupeKey: string, fn: () => Promise<void>): Promise<void> {
  if (isTestEnvironment()) return;
  const existing = inflightPrefetches.get(dedupeKey);
  if (existing) return existing;

  const task = fn()
    .catch(() => {
      // Prefetch failures are silent; foreground views handle retries & fallbacks cleanly
    })
    .finally(() => {
      inflightPrefetches.delete(dedupeKey);
    });

  inflightPrefetches.set(dedupeKey, task);
  return task;
}

/**
 * Prefetches core route data on sidebar hover/focus so target views hydrate
 * synchronously from memory without flashing blank skeletons.
 */
export function prefetchSidebarRoute(path: string, scopeKey: string): void {
  if (isTestEnvironment() || !path) return;
  const normalizedPath = path.split('?')[0];

  switch (normalizedPath) {
    case '/overview': {
      const key = 'overview:ALL';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const [summary, dist, progress, zones, deps, workload, activity, vendors] = await Promise.all([
          dashboardService.getSummary({}).catch(() => null),
          dashboardService.getAssignmentDistribution({}).catch(() => null),
          dashboardService.getProjectProgress(undefined).catch(() => null),
          dashboardService.getWorkZones({ size: 50 }).catch(() => null),
          dashboardService.getDependencyMonitoring(undefined, undefined).catch(() => null),
          dashboardService.getVendorWorkload(undefined).catch(() => null),
          dashboardService.getRecentActivity(undefined, 0, 10).catch(() => null),
          vendorService.getVendors({ size: 100 }).catch(() => null),
        ]);
        if (summary || dist || progress || zones) {
          setRouteCache(scopeKey, key, {
            summary,
            dist,
            progress,
            zones,
            deps,
            workload,
            activity,
            vendorsCount: vendors?.totalElements ?? 0,
          });
        }
      });
      break;
    }

    case '/command-center': {
      const key = 'command-center:ALL';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const overview = await commandCenterService.getOverview({});
        if (overview) {
          setRouteCache(scopeKey, key, overview);
        }
      });
      break;
    }

    case '/projects': {
      const key = 'projects:ALL:ALL::0';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const res = await projectService.getProjects({ page: 0, size: 8 });
        if (res?.content?.length) {
          setRouteCache(scopeKey, key, {
            content: res.content,
            totalElements: res.totalElements,
            totalPages: res.totalPages,
          });
        }
      });
      break;
    }

    case '/vendors': {
      const key = 'vendors:ALL:ALL::0';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const res = await vendorService.getVendors({ page: 0, size: 8 });
        if (res?.content) {
          setRouteCache(scopeKey, key, {
            content: res.content,
            totalElements: res.totalElements,
            totalPages: res.totalPages,
          });
        }
      });
      break;
    }

    case '/work-zones': {
      const key = 'work-zones:master';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const [zonesRes, assignmentsRes, projectsRes] = await Promise.all([
          workZoneService.getWorkZones({ size: 100 }).catch(() => ({ content: [] })),
          workAssignmentService.getAssignments({ size: 100 }).catch(() => ({ content: [] })),
          projectService.getProjects({ size: 100 }).catch(() => ({ content: [] })),
        ]);
        if (zonesRes?.content?.length) {
          setRouteCache(scopeKey, key, {
            zones: zonesRes.content,
            assignments: assignmentsRes?.content || [],
            projects: projectsRes?.content || [],
          });
        }
      });
      break;
    }

    case '/work-dependencies': {
      const key = 'work-deps:ALL:ALL';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const res = await workDependencyService.getAllRules({ size: 50 });
        if (res?.content) {
          setRouteCache(scopeKey, key, res.content);
        }
      });
      break;
    }

    case '/analytics': {
      const key = 'analytics:dashboard';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const [dashData, configs, activeConf] = await Promise.all([
          analyticsService.getOperationalDashboard(),
          analyticsService.getScoringConfigurations(),
          analyticsService.getActiveScoringConfiguration().catch(() => null),
        ]);
        setRouteCache(scopeKey, key, { dashData, configs, activeConf });
      });
      break;
    }

    case '/workertrust': {
      const key = 'workertrust:overview';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      const role = scopeKey.split(':')[1] || '';
      const canHeadcount =
        role === 'PLATFORM_ADMIN' ||
        role === 'PROJECT_MANAGER' ||
        role === 'FIELD_ENGINEER' ||
        role === 'FINANCE_OFFICER';
      const canSafety =
        role === 'PLATFORM_ADMIN' ||
        role === 'PROJECT_MANAGER' ||
        role === 'FIELD_ENGINEER' ||
        role === 'VENDOR';
      const canAttendance =
        role === 'PLATFORM_ADMIN' ||
        role === 'PROJECT_MANAGER' ||
        role === 'FIELD_ENGINEER';
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const [analytics, workersRes, headcount, incidentsRes, attendanceRes] = await Promise.all([
          workertrustService.getAnalytics(),
          workertrustService.listWorkers({ page: 0, size: 8 }).catch(() => null),
          canHeadcount ? workertrustService.getEmergencyHeadcount().catch(() => null) : Promise.resolve(null),
          canSafety ? workertrustService.listIncidents({ page: 0, size: 5 }).catch(() => null) : Promise.resolve(null),
          canAttendance ? workertrustService.getAttendanceHistory(undefined, 0, 6).catch(() => null) : Promise.resolve(null),
        ]);
        setRouteCache(scopeKey, key, {
          analytics,
          workers: workersRes?.content || [],
          headcount,
          incidents: incidentsRes?.content || [],
          attendanceLogs: attendanceRes?.content || [],
        });
      });
      break;
    }

    case '/smartbid': {
      const key = 'smartbid:overview';
      if (getRouteCache(scopeKey, key, 30_000)) return;
      void runDeduplicatedPrefetch(`${scopeKey}:${key}`, async () => {
        const [overview, analytics, tenders] = await Promise.all([
          smartbidService.getOverview().catch(() => null),
          smartbidService.getAnalytics().catch(() => null),
          smartbidService.listTenders().catch(() => []),
        ]);
        setRouteCache(scopeKey, key, { overview, analytics, tenders });
      });
      break;
    }

    default:
      break;
  }
}

/**
 * Quietly pre-warms primary workspace destinations once per authenticated session
 * so switching sidebar sections feels instantaneous from the very first click.
 */
export function warmPrimaryRoutesOnce(scopeKey: string, allowedPaths: string[]): () => void {
  if (isTestEnvironment() || warmedScopeKey === scopeKey) {
    return () => {};
  }
  warmedScopeKey = scopeKey;
  const timer = window.setTimeout(() => {
    for (const p of allowedPaths.slice(0, 6)) {
      prefetchSidebarRoute(p, scopeKey);
    }
  }, 450);
  return () => window.clearTimeout(timer);
}
