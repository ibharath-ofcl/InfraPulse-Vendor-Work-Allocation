import { backendClient, publicApiClient } from './api';
import {
  PublicDirectoryPage,
  PublicMapZone,
  PublicMediaItem,
  PublicMediaType,
  PublicMilestone,
  PublicModelSummary,
  PublicOverviewResponse,
  PublicProgress,
  PublicProjectDetail,
  PublicProjectStatus,
  PublicPublicationConfig,
  PublicPublicationStatus,
  PublicTimelineEvent,
  PublicTimelineEventType,
  SubmitCitizenReportPayload,
  PublicCitizenReport,
  CitizenReportPage,
  CitizenReportCategory,
  CitizenReportStatus,
} from '../types/publicVision';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface PublicDirectoryQuery {
  search?: string;
  city?: string;
  pincode?: string;
  category?: string;
  status?: PublicProjectStatus | '';
  phase?: 'ONGOING' | 'COMPLETED' | '';
  sort?: 'updated_desc' | 'started_desc' | 'completion_asc' | 'name_asc';
  page?: number;
  size?: number;
}

export const publicVisionService = {
  // ---- Public Read-Only Portal API (/api/public/v1) ----

  async getOverview(): Promise<PublicOverviewResponse> {
    const res = await publicApiClient.get<ApiEnvelope<PublicOverviewResponse>>('/public/v1/overview');
    return res.data.data;
  },

  async listProjects(query: PublicDirectoryQuery = {}): Promise<PublicDirectoryPage> {
    const params: Record<string, string | number> = {
      page: query.page ?? 0,
      size: query.size ?? 9,
      sort: query.sort ?? 'updated_desc',
    };
    if (query.search?.trim()) params.search = query.search.trim();
    if (query.city?.trim()) params.city = query.city.trim();
    if (query.pincode?.trim()) params.pincode = query.pincode.trim();
    if (query.category?.trim()) params.category = query.category.trim();
    if (query.status) params.status = query.status;
    if (query.phase) params.phase = query.phase;

    const res = await publicApiClient.get<ApiEnvelope<PublicDirectoryPage>>('/public/v1/projects', { params });
    return res.data.data;
  },

  async getProjectDetail(publicId: string): Promise<PublicProjectDetail> {
    const res = await publicApiClient.get<ApiEnvelope<PublicProjectDetail>>(
      `/public/v1/projects/${encodeURIComponent(publicId)}`
    );
    return res.data.data;
  },

  async getProjectProgress(publicId: string): Promise<PublicProgress> {
    const res = await publicApiClient.get<ApiEnvelope<PublicProgress>>(
      `/public/v1/projects/${encodeURIComponent(publicId)}/progress`
    );
    return res.data.data;
  },

  async getProjectMilestones(publicId: string): Promise<PublicMilestone[]> {
    const res = await publicApiClient.get<ApiEnvelope<PublicMilestone[]>>(
      `/public/v1/projects/${encodeURIComponent(publicId)}/milestones`
    );
    return res.data.data;
  },

  async getProjectTimeline(publicId: string): Promise<PublicTimelineEvent[]> {
    const res = await publicApiClient.get<ApiEnvelope<PublicTimelineEvent[]>>(
      `/public/v1/projects/${encodeURIComponent(publicId)}/timeline`
    );
    return res.data.data;
  },

  async getProjectMedia(publicId: string, mediaType?: PublicMediaType): Promise<PublicMediaItem[]> {
    const params = mediaType ? { mediaType } : undefined;
    const res = await publicApiClient.get<ApiEnvelope<PublicMediaItem[]>>(
      `/public/v1/projects/${encodeURIComponent(publicId)}/media`,
      { params }
    );
    return res.data.data;
  },

  async getProjectModels(publicId: string): Promise<PublicModelSummary[]> {
    const res = await publicApiClient.get<ApiEnvelope<PublicModelSummary[]>>(
      `/public/v1/projects/${encodeURIComponent(publicId)}/models`
    );
    return res.data.data;
  },

  async getProjectMapZones(publicId: string): Promise<PublicMapZone[]> {
    const res = await publicApiClient.get<ApiEnvelope<PublicMapZone[]>>(
      `/public/v1/projects/${encodeURIComponent(publicId)}/map`
    );
    return res.data.data;
  },

  // ---- Internal Admin & Assigned PM Curation API (/api/v1/public-publications) ----

  async getPublicationConfig(projectId: string): Promise<PublicPublicationConfig> {
    const res = await backendClient.get<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}`
    );
    return res.data.data;
  },

  async upsertPublicationProfile(
    projectId: string,
    payload: {
      publicTitle: string;
      publicSummary: string;
      publicAuthority?: string;
      cityLocality: string;
      publicCategory: string;
      publicStatusOverride?: PublicProjectStatus | null;
      featured?: boolean;
      featuredRank?: number | null;
      showBudget?: boolean;
      progressDisclosureNote?: string;
      heroMediaCode?: string;
    }
  ): Promise<PublicPublicationConfig> {
    const res = await backendClient.put<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}`,
      payload
    );
    return res.data.data;
  },

  async initializeProjectDemonstration(
    projectId: string,
    publish = false
  ): Promise<PublicPublicationConfig> {
    const res = await backendClient.post<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}/initialize-demo`,
      null,
      { params: { publish } }
    );
    return res.data.data;
  },

  async transitionPublicationStatus(
    projectId: string,
    targetStatus: PublicPublicationStatus,
    reason?: string
  ): Promise<PublicPublicationConfig> {
    const res = await backendClient.patch<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}/transition`,
      { targetStatus, reason }
    );
    return res.data.data;
  },

  async curateMilestone(
    projectId: string,
    milestoneId: string,
    payload: {
      published: boolean;
      publicTitle?: string;
      publicDescription?: string;
      publicStatusOverride?: PublicProjectStatus | null;
      displayOrder?: number;
    }
  ): Promise<PublicPublicationConfig> {
    const res = await backendClient.put<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
      payload
    );
    return res.data.data;
  },

  async addTimelineEvent(
    projectId: string,
    payload: {
      eventType: PublicTimelineEventType;
      eventDate?: string;
      title: string;
      description?: string;
      sourceLabel?: string;
      published?: boolean;
    }
  ): Promise<PublicPublicationConfig> {
    const res = await backendClient.post<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}/timeline`,
      payload
    );
    return res.data.data;
  },

  async toggleTimelineEventVisibility(eventId: string, published: boolean): Promise<PublicPublicationConfig> {
    const res = await backendClient.patch<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/timeline/${encodeURIComponent(eventId)}/visibility`,
      null,
      { params: { published } }
    );
    return res.data.data;
  },

  async promoteEvidenceMedia(
    projectId: string,
    evidenceId: string,
    title?: string,
    caption?: string
  ): Promise<PublicPublicationConfig> {
    const res = await backendClient.post<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}/media/from-evidence/${encodeURIComponent(evidenceId)}`,
      null,
      { params: { title, caption } }
    );
    return res.data.data;
  },

  async uploadPublicMedia(
    projectId: string,
    file: File,
    mediaType: PublicMediaType,
    title: string,
    caption: string
  ): Promise<PublicPublicationConfig> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mediaType', mediaType);
    formData.append('title', title);
    formData.append('caption', caption);
    const res = await backendClient.post<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/project/${encodeURIComponent(projectId)}/media/upload`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data.data;
  },

  async transitionMediaStatus(
    mediaId: string,
    targetStatus: 'APPROVED' | 'REJECTED' | 'PUBLISHED' | 'PENDING_REVIEW',
    reason?: string
  ): Promise<PublicPublicationConfig> {
    const res = await backendClient.patch<ApiEnvelope<PublicPublicationConfig>>(
      `/v1/public-publications/media/${encodeURIComponent(mediaId)}/transition`,
      { targetStatus, reason }
    );
    return res.data.data;
  },

  // ---- Citizen Connect Public Reporting & Tracking (/api/public/v1/citizen-reports) ----

  async submitCitizenReport(payload: SubmitCitizenReportPayload): Promise<PublicCitizenReport> {
    const res = await publicApiClient.post<ApiEnvelope<PublicCitizenReport>>(
      '/public/v1/citizen-reports',
      payload
    );
    return res.data.data;
  },

  async listCitizenReports(params?: {
    publicProjectId?: string;
    status?: CitizenReportStatus | '';
    category?: CitizenReportCategory | '';
    pinCode?: string;
    page?: number;
    size?: number;
  }): Promise<CitizenReportPage> {
    const query: Record<string, string | number> = {
      page: params?.page ?? 0,
      size: params?.size ?? 10,
    };
    if (params?.publicProjectId) query.publicProjectId = params.publicProjectId;
    if (params?.status) query.status = params.status;
    if (params?.category) query.category = params.category;
    if (params?.pinCode) query.pinCode = params.pinCode;
    const res = await publicApiClient.get<ApiEnvelope<CitizenReportPage>>(
      '/public/v1/citizen-reports',
      { params: query }
    );
    return res.data.data;
  },

  async trackCitizenReport(reportCode: string): Promise<PublicCitizenReport> {
    const res = await publicApiClient.get<ApiEnvelope<PublicCitizenReport>>(
      `/public/v1/citizen-reports/${encodeURIComponent(reportCode.trim())}`
    );
    return res.data.data;
  },
};
