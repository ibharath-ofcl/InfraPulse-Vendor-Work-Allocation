import { describe, it, expect, vi, beforeEach } from 'vitest';
import { backendClient, publicApiClient } from '../services/api';
import { milestoneService } from '../services/milestoneService';
import { evidenceService } from '../services/evidenceService';
import { qualityService } from '../services/qualityService';
import { publicVisionService } from '../services/publicVisionService';

vi.mock('../services/api', () => ({
  backendClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  publicApiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Phase 2 Persistent API Wiring Contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls backend /v1/milestones with projectId query filter cleanly', async () => {
    (backendClient.get as any).mockResolvedValueOnce({
      data: { success: true, data: { content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 } },
    });

    await milestoneService.listMilestones({ projectId: 'prj-123', size: 50 });

    expect(backendClient.get).toHaveBeenCalledWith('/v1/milestones', {
      params: { projectId: 'prj-123', page: 0, size: 50, sort: 'sequenceNumber,asc' },
    });
  });

  it('lists persisted evidence through GET /v1/evidence without local mocks', async () => {
    (backendClient.get as any).mockResolvedValueOnce({
      data: { success: true, data: { evidence: [], page: 0, size: 36, totalElements: 0, totalPages: 0 } },
    });

    const result = await evidenceService.listEvidence({ category: 'BEFORE_WORK', search: 'EVD-1', page: 0, size: 36 });

    expect(backendClient.get).toHaveBeenCalledWith('/v1/evidence', {
      params: { category: 'BEFORE_WORK', search: 'EVD-1', page: 0, size: 36 },
    });
    expect(result.evidence).toEqual([]);
  });

  it('queries persisted quality assessments through GET /v1/quality/assessments', async () => {
    (backendClient.get as any).mockResolvedValueOnce({
      data: { success: true, data: { content: [], totalElements: 0, totalPages: 0, size: 30, number: 0 } },
    });

    await qualityService.listAssessments({ status: 'REQUIRES_HUMAN_REVIEW', page: 0, size: 30 });

    expect(backendClient.get).toHaveBeenCalledWith('/v1/quality/assessments', {
      params: { status: 'REQUIRES_HUMAN_REVIEW', page: 0, size: 30 },
    });
  });

  it('submits and tracks persistent Citizen Connect civic reports via public API', async () => {
    (publicApiClient.post as any).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cr-1',
          reportCode: 'CIT-2026-001001',
          status: 'SUBMITTED',
          title: 'Exposed manhole near Ward 12',
        },
      },
    });
    (publicApiClient.get as any).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 'cr-1',
          reportCode: 'CIT-2026-001001',
          status: 'RESOLVED',
        },
      },
    });

    const receipt = await publicVisionService.submitCitizenReport({
      category: 'SAFETY_HAZARD',
      title: 'Exposed manhole near Ward 12',
      description: 'Steel chamber lid missing since early morning shift.',
      pinCode: '560001',
    });
    expect(publicApiClient.post).toHaveBeenCalledWith('/public/v1/citizen-reports', expect.objectContaining({
      category: 'SAFETY_HAZARD',
      pinCode: '560001',
    }));
    expect(receipt.reportCode).toBe('CIT-2026-001001');

    const tracked = await publicVisionService.trackCitizenReport('CIT-2026-001001');
    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/citizen-reports/CIT-2026-001001');
    expect(tracked.status).toBe('RESOLVED');
  });
});
