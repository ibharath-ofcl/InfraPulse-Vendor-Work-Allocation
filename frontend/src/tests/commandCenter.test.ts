import { describe, it, expect, vi, beforeEach } from 'vitest';
import { commandCenterService } from '../services/commandCenterService';
import { backendClient } from '../services/api';
import { rolePermissionsMap } from '../services/authService';

vi.mock('../services/api', () => ({
  backendClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('Command Center Service & Role Authorization Contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends cleaned multi-dimensional filter parameters to /v1/command-center/overview', async () => {
    const mockPayload = {
      kpis: {
        totalProjects: 8,
        activeProjects: 4,
        completedProjects: 1,
        delayedProjects: 2,
        totalWorkZones: 12,
        activeVendors: 3,
        approvedWorkers: 5,
        workersOnSite: 1,
        pendingInspections: 2,
        failedInspections: 1,
        blockedAssignments: 2,
        pendingMilestoneApprovals: 2,
        openSafetyIncidents: 1,
        outstandingCorrectiveActions: 2,
      },
      projectPerformance: [],
      mapZones: [],
      vendorPerformance: [],
      alerts: [],
      totalAlertsCount: 0,
      roleSection: {
        role: 'PLATFORM_ADMIN',
        focusTitle: 'Global',
        focusDescription: 'Desc',
        pendingManagerApprovals: 1,
        securityAuditAlertsCount: 1,
        suspendedWorkersCount: 1,
        vendorAvailableWorkers: 1,
        vendorAssignedWorkers: 1,
        fieldEvidenceSubmittedCount: 3,
        milestonesAwaitingFinancialReview: 1,
        approvedPaymentAuthorizations: 1,
        authorizedExpenditureTotal: 100000,
        disbursedExpenditureTotal: 50000,
        pendingPaymentRequestsCount: 1,
      },
      recentEvents: [],
      syncMetadata: {
        evaluatedAt: '2026-12-09T12:00:00Z',
        updateMode: 'CONTROLLED_POLLING',
        recommendedPollingIntervalSeconds: 60,
        autoRefreshEnabled: true,
      },
      preferences: {
        id: 'pref-1',
        userId: 'usr-1',
        defaultProjectId: null,
        autoRefreshEnabled: true,
        refreshIntervalSeconds: 60,
        compactKpis: false,
        preferredMapLayer: 'STATUS',
        savedFiltersJson: null,
        updatedAt: '2026-12-09T12:00:00Z',
      },
    };

    (backendClient.get as any).mockResolvedValueOnce({ data: { success: true, data: mockPayload } });

    const res = await commandCenterService.getOverview({
      projectId: 'ALL',
      pincode: '600040',
      workZoneId: 'wz-1',
      vendorId: 'vnd-1',
      workType: 'TRENCHING',
      status: 'ASSIGNED',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
      search: 'Metro',
    });

    expect(backendClient.get).toHaveBeenCalledWith('/v1/command-center/overview', {
      params: {
        pincode: '600040',
        workZoneId: 'wz-1',
        vendorId: 'vnd-1',
        workType: 'TRENCHING',
        status: 'ASSIGNED',
        startDate: '2026-11-01',
        endDate: '2026-12-31',
        search: 'Metro',
      },
    });
    expect(res.kpis.totalProjects).toBe(8);
    expect(res.syncMetadata.updateMode).toBe('CONTROLLED_POLLING');
  });

  it('acknowledges and resolves operational alerts via POST endpoints', async () => {
    const ackAlert = { id: 'al-1', status: 'ACKNOWLEDGED' };
    const resolvedAlert = { id: 'al-1', status: 'RESOLVED', resolutionNotes: 'Corrected onsite' };

    (backendClient.post as any)
      .mockResolvedValueOnce({ data: { success: true, data: ackAlert } })
      .mockResolvedValueOnce({ data: { success: true, data: resolvedAlert } });

    const r1 = await commandCenterService.acknowledgeAlert('al-1', 'Reviewing delay');
    expect(backendClient.post).toHaveBeenNthCalledWith(1, '/v1/command-center/alerts/al-1/acknowledge', {
      comment: 'Reviewing delay',
    });
    expect(r1.status).toBe('ACKNOWLEDGED');

    const r2 = await commandCenterService.resolveAlert('al-1', 'Corrected onsite');
    expect(backendClient.post).toHaveBeenNthCalledWith(2, '/v1/command-center/alerts/al-1/resolve', {
      comment: 'Corrected onsite',
    });
    expect(r2.status).toBe('RESOLVED');
  });

  it('persists dashboard preferences and preserves Command Center role entry permissions across all 5 roles', async () => {
    const pref = {
      id: 'pref-1',
      userId: 'usr-1',
      defaultProjectId: null,
      autoRefreshEnabled: false,
      refreshIntervalSeconds: 120,
      compactKpis: true,
      preferredMapLayer: 'STATUS',
      savedFiltersJson: null,
      updatedAt: '2026-12-09T12:00:00Z',
    };
    (backendClient.put as any).mockResolvedValueOnce({ data: { success: true, data: pref } });

    const saved = await commandCenterService.updatePreferences({
      autoRefreshEnabled: false,
      refreshIntervalSeconds: 120,
      compactKpis: true,
    });
    expect(saved.refreshIntervalSeconds).toBe(120);
    expect(saved.compactKpis).toBe(true);

    // Verify all 5 profiles retain entry access to /overview or /command-center
    expect(rolePermissionsMap.PLATFORM_ADMIN).toContain('VIEW_OVERVIEW');
    expect(rolePermissionsMap.PROJECT_MANAGER).toContain('VIEW_OVERVIEW');
    expect(rolePermissionsMap.FIELD_ENGINEER).toContain('VIEW_OVERVIEW');
    expect(rolePermissionsMap.FINANCE_OFFICER).toContain('VIEW_OVERVIEW');
    expect(rolePermissionsMap.VENDOR).toContain('VIEW_ASSIGNED_WORK');
    expect(rolePermissionsMap.VENDOR).toContain('WORK_ASSIGNMENT_ACCEPT');
  });
});
