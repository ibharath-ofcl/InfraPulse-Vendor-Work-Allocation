import { describe, it, expect } from 'vitest';
import {
  ROUTE_BACKDROPS,
  resolveRouteBackdrop,
} from '../config/routeBackdrops';

describe('resolveRouteBackdrop', () => {
  it('maps core command and portfolio routes to command scene', () => {
    expect(resolveRouteBackdrop('/overview').key).toBe('command');
    expect(resolveRouteBackdrop('/projects').key).toBe('command');
    expect(resolveRouteBackdrop('/projects/PRJ-CHE-101').key).toBe('command');
    expect(resolveRouteBackdrop('/vendors').key).toBe('command');
    expect(resolveRouteBackdrop('/analytics/vendor-comparison').key).toBe('command');
  });

  it('maps corridor allocation and field execution routes to field scene', () => {
    expect(resolveRouteBackdrop('/work-zones').key).toBe('field');
    expect(resolveRouteBackdrop('/work-allocation').key).toBe('field');
    expect(resolveRouteBackdrop('/work-dependencies').key).toBe('field');
    expect(resolveRouteBackdrop('/my-work').key).toBe('field');
    expect(resolveRouteBackdrop('/my-corrective-actions').key).toBe('field');
  });

  it('maps quality assurance and intelligence routes to quality scene', () => {
    expect(resolveRouteBackdrop('/quality-inspection').key).toBe('quality');
    expect(resolveRouteBackdrop('/human-review').key).toBe('quality');
    expect(resolveRouteBackdrop('/corrective-actions').key).toBe('quality');
    expect(resolveRouteBackdrop('/evidence').key).toBe('quality');
    expect(resolveRouteBackdrop('/intelligence').key).toBe('quality');
  });

  it('maps nano studio route to subsurface corridor blueprint scene', () => {
    expect(resolveRouteBackdrop('/nano-studio').key).toBe('studio');
  });

  it('maps workertrust, governance, and operator routes to safety scene', () => {
    expect(resolveRouteBackdrop('/workertrust').key).toBe('safety');
    expect(resolveRouteBackdrop('/audit-trail').key).toBe('safety');
    expect(resolveRouteBackdrop('/audit-logs').key).toBe('safety');
    expect(resolveRouteBackdrop('/users').key).toBe('safety');
    expect(resolveRouteBackdrop('/profile').key).toBe('safety');
  });

  it('maps milestone payment and analytics routes to finance scene', () => {
    expect(resolveRouteBackdrop('/milestones').key).toBe('finance');
    expect(resolveRouteBackdrop('/analytics').key).toBe('finance');
    expect(resolveRouteBackdrop('/analytics/projects').key).toBe('finance');
    expect(resolveRouteBackdrop('/reports').key).toBe('finance');
  });

  it('falls back safely and exposes non-empty image urls for all scenes', () => {
    expect(resolveRouteBackdrop('/unknown-route').key).toBe('command');
    Object.values(ROUTE_BACKDROPS).forEach((cfg) => {
      expect(cfg.imageUrl).toBeTruthy();
      expect(cfg.sceneTitle.length).toBeGreaterThan(5);
    });
  });
});
