import commandBackdrop from '../assets/backdrops/command.jpg';
import fieldBackdrop from '../assets/backdrops/field.jpg';
import qualityBackdrop from '../assets/backdrops/quality.jpg';
import safetyBackdrop from '../assets/backdrops/safety.jpg';
import financeBackdrop from '../assets/backdrops/finance.jpg';
import studioBackdrop from '../assets/nano/corridor-blueprint.jpg';

export type RouteBackdropKey =
  | 'command'
  | 'field'
  | 'quality'
  | 'studio'
  | 'safety'
  | 'finance';

export interface RouteBackdropConfig {
  key: RouteBackdropKey;
  imageUrl: string;
  sceneTitle: string;
  focalPosition: string;
}

export const ROUTE_BACKDROPS: Record<RouteBackdropKey, RouteBackdropConfig> = {
  command: {
    key: 'command',
    imageUrl: commandBackdrop,
    sceneTitle: 'Infrastructure Command Hub & Urban Transit Viaduct',
    focalPosition: 'center 42%',
  },
  field: {
    key: 'field',
    imageUrl: fieldBackdrop,
    sceneTitle: 'Elevated Arterial Viaduct & Utility Corridor',
    focalPosition: 'center 45%',
  },
  quality: {
    key: 'quality',
    imageUrl: qualityBackdrop,
    sceneTitle: 'Engineering Inspection Pavilion & QA Lab',
    focalPosition: 'center 48%',
  },
  studio: {
    key: 'studio',
    imageUrl: studioBackdrop,
    sceneTitle: 'Subsurface Ducting & Fiber Corridor Schematics',
    focalPosition: 'center center',
  },
  safety: {
    key: 'safety',
    imageUrl: safetyBackdrop,
    sceneTitle: 'Civic Skybridge Access Terminal & WorkerTrust Perimeter',
    focalPosition: 'center 45%',
  },
  finance: {
    key: 'finance',
    imageUrl: financeBackdrop,
    sceneTitle: 'Cable-Stayed Municipal Corridor & Capital Milestones',
    focalPosition: 'center 48%',
  },
};

const PREFIX_MAP: Array<{ prefixes: string[]; key: RouteBackdropKey }> = [
  {
    key: 'studio',
    prefixes: ['/nano-studio'],
  },
  {
    key: 'safety',
    prefixes: ['/workertrust', '/audit-trail', '/audit-logs', '/users', '/profile'],
  },
  {
    key: 'quality',
    prefixes: [
      '/quality-inspection',
      '/human-review',
      '/corrective-actions',
      '/evidence',
      '/intelligence',
    ],
  },
  {
    key: 'field',
    prefixes: [
      '/work-zones',
      '/work-allocation',
      '/work-dependencies',
      '/my-work',
      '/my-corrective-actions',
    ],
  },
  {
    key: 'finance',
    prefixes: ['/milestones', '/reports'],
  },
  {
    key: 'command',
    prefixes: ['/overview', '/projects', '/vendors'],
  },
];

/**
 * Resolves the twilight architectural project backdrop matching the current route.
 */
export function resolveRouteBackdrop(pathname: string): RouteBackdropConfig {
  const normalized = pathname.trim().toLowerCase() || '/overview';

  // Vendor analytics belong with command directory views; project/portfolio analytics belong with finance
  if (normalized.startsWith('/analytics/vendor')) {
    return ROUTE_BACKDROPS.command;
  }
  if (normalized.startsWith('/analytics')) {
    return ROUTE_BACKDROPS.finance;
  }

  for (const entry of PREFIX_MAP) {
    if (
      entry.prefixes.some(
        (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
      )
    ) {
      return ROUTE_BACKDROPS[entry.key];
    }
  }

  return ROUTE_BACKDROPS.command;
}
