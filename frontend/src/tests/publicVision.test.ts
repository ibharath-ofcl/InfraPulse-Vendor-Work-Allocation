import { describe, it, expect, vi, beforeEach } from 'vitest';
import { publicVisionService } from '../services/publicVisionService';
import { backendClient, publicApiClient } from '../services/api';
import {
  formatMediaTypeLabel,
  formatPublicCategory,
  formatPublicStatus,
} from '../components/publicvision/PublicVisionBadges';
import { resolveInitialStage } from '../components/publicvision/InteractiveInfra3DViewer';

vi.mock('../services/api', () => ({
  publicApiClient: {
    get: vi.fn(),
  },
  backendClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
  },
}));

describe('InfraPulse Public Vision Client Isolation & Contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses unauthenticated publicApiClient (never backendClient) for public overview & directory calls', async () => {
    vi.mocked(publicApiClient.get).mockResolvedValue({
      data: {
        success: true,
        data: {
          stats: {
            totalPublishedProjects: 4,
            ongoingProjects: 3,
            completedProjects: 1,
            publishedWorkZones: 12,
            verifiedMilestones: 2,
            lastVerifiedAt: '2026-12-09T10:00:00Z',
          },
          featuredProjects: [],
          ongoingProjects: [],
          completedProjects: [],
          mapPreviewZones: [],
          previewMedia: [],
          availableCategories: ['FIBER_OPTIC'],
          availableCities: ['Chennai'],
          hasApproved3dModels: false,
        },
      },
    });

    const res = await publicVisionService.getOverview();
    expect(res.stats.totalPublishedProjects).toBe(4);
    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/overview');
    expect(backendClient.get).not.toHaveBeenCalled();
  });

  it('sends cleaned query parameters to /api/public/v1/projects and strips empty filters', async () => {
    vi.mocked(publicApiClient.get).mockResolvedValue({
      data: {
        success: true,
        data: { content: [], totalElements: 0, totalPages: 0, number: 0, size: 9 },
      },
    });

    await publicVisionService.listProjects({
      search: '  Chennai ',
      city: '',
      pincode: '600040',
      category: 'FIBER_OPTIC',
      phase: 'ONGOING',
      sort: 'started_desc',
      page: 1,
      size: 12,
    });

    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/projects', {
      params: {
        page: 1,
        size: 12,
        sort: 'started_desc',
        search: 'Chennai',
        pincode: '600040',
        category: 'FIBER_OPTIC',
        phase: 'ONGOING',
      },
    });
  });

  it('encodes publicId safely when requesting project detail and sub-resources', async () => {
    vi.mocked(publicApiClient.get).mockResolvedValue({
      data: { success: true, data: [] },
    });

    await publicVisionService.getProjectDetail('INF-PUB-2026-001001');
    await publicVisionService.getProjectMilestones('INF-PUB-2026-001001');
    await publicVisionService.getProjectTimeline('INF-PUB-2026-001001');
    await publicVisionService.getProjectMedia('INF-PUB-2026-001001', 'ACTUAL_SITE_PHOTO');
    await publicVisionService.getProjectModels('INF-PUB-2026-001001');
    await publicVisionService.getProjectMapZones('INF-PUB-2026-001001');

    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/projects/INF-PUB-2026-001001');
    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/projects/INF-PUB-2026-001001/milestones');
    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/projects/INF-PUB-2026-001001/timeline');
    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/projects/INF-PUB-2026-001001/media', {
      params: { mediaType: 'ACTUAL_SITE_PHOTO' },
    });
    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/projects/INF-PUB-2026-001001/models');
    expect(publicApiClient.get).toHaveBeenCalledWith('/public/v1/projects/INF-PUB-2026-001001/map');
    expect(backendClient.get).not.toHaveBeenCalled();
  });

  it('routes Admin/PM publication mutations exclusively through authenticated backendClient', async () => {
    vi.mocked(backendClient.patch).mockResolvedValue({
      data: {
        success: true,
        data: { publicationStatus: 'PUBLISHED' },
      },
    });

    await publicVisionService.transitionPublicationStatus('prj-123', 'PUBLISHED', 'Verified scope');
    expect(backendClient.patch).toHaveBeenCalledWith(
      '/v1/public-publications/project/prj-123/transition',
      { targetStatus: 'PUBLISHED', reason: 'Verified scope' }
    );
  });

  it('formats public statuses, categories, and media provenance labels consistently', () => {
    expect(formatPublicStatus('IN_PROGRESS')).toBe('In progress');
    expect(formatPublicStatus('AWAITING_INSPECTION')).toBe('Awaiting inspection');
    expect(formatPublicCategory('ROAD_INFRASTRUCTURE')).toBe('Road Infrastructure');
    expect(formatMediaTypeLabel('ACTUAL_SITE_PHOTO')).toBe('Actual site photograph');
    expect(formatMediaTypeLabel('AI_GENERATED_VISUALIZATION')).toBe('AI illustrative visualization');
    expect(formatMediaTypeLabel('APPROVED_ENGINEERING_RENDER')).toBe('Approved engineering render');
  });

  it('maps construction status and DB work-package progress accurately to 3D corridor stages', () => {
    expect(resolveInitialStage('PLANNED', 0)).toBe(1);
    expect(resolveInitialStage('NOT_STARTED', null)).toBe(1);
    expect(resolveInitialStage('IN_PROGRESS', 33.3)).toBe(2);
    expect(resolveInitialStage('IN_PROGRESS', 50)).toBe(3);
    expect(resolveInitialStage('IN_PROGRESS', 80)).toBe(4);
    expect(resolveInitialStage('COMPLETED', 100)).toBe(5);
    expect(resolveInitialStage('IN_PROGRESS', 96)).toBe(5);
  });
});
