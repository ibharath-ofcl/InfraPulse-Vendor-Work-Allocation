import axios from 'axios';
import { getInMemoryToken } from './api';
import {
  CreateFacilityPayload,
  CreateGovernmentSchemePayload,
  CreateWorksiteChecklistPayload,
  DiscoverFacilitiesQuery,
  DiscoverSchemesQuery,
  EligibilityTier,
  FacilityDirectionsResponse,
  FacilityIssueReportItem,
  FacilityIssueStatus,
  FacilityItem,
  GovernmentSchemeItem,
  GovernmentSchemeVersionItem,
  LocationSearchCandidate,
  NearbyFacilitiesResponse,
  ReportFacilityIssuePayload,
  ResolveFacilityIssuePayload,
  SchemeCatalogueResponse,
  SchemeInteractionItem,
  SchemeInteractionType,
  SchemeStatus,
  UpdateGovernmentSchemePayload,
  UpdateWorkerSupportProfilePayload,
  VerifyFacilityPayload,
  WelfareAssistantLogItem,
  WelfareAssistantQueryPayload,
  WelfareAssistantQueryResponse,
  WorkerIdentitySummary,
  WorkerRecommendationsResponse,
  WorkerSupportAuthResponse,
  WorkerSupportHomeResponse,
  WorkerSupportProfileResponse,
  WorkerWelfareNotificationItem,
  WorksiteWelfareChecklistItem,
} from '../types/workerSupport';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
const WORKER_SESSION_STORAGE_KEY = 'infrapulse.worker_support.token';
const WORKER_IDENTITY_STORAGE_KEY = 'infrapulse.worker_support.worker';

let inMemoryWorkerSupportToken: string | null = null;

function readSessionStorage(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(key);
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

function writeSessionStorage(key: string, value: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (value === null) {
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, value);
      }
    }
  } catch {
    // Ignore restricted storage environments
  }
}

export const getWorkerSupportToken = (): string | null => {
  if (inMemoryWorkerSupportToken) {
    return inMemoryWorkerSupportToken;
  }
  const restored = readSessionStorage(WORKER_SESSION_STORAGE_KEY);
  if (restored) {
    inMemoryWorkerSupportToken = restored;
  }
  return inMemoryWorkerSupportToken;
};

export const getStoredWorkerSummary = (): WorkerIdentitySummary | null => {
  const raw = readSessionStorage(WORKER_IDENTITY_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkerIdentitySummary;
  } catch {
    return null;
  }
};

export const setWorkerSupportSession = (token: string | null, worker: WorkerIdentitySummary | null): void => {
  inMemoryWorkerSupportToken = token;
  writeSessionStorage(WORKER_SESSION_STORAGE_KEY, token);
  writeSessionStorage(WORKER_IDENTITY_STORAGE_KEY, worker ? JSON.stringify(worker) : null);
};

/**
 * Isolated Axios client for Worker Support endpoints.
 * Prefers the scoped WORKER_SUPPORT token when signed in as a worker,
 * otherwise uses the active operator token without triggering operator /auth/refresh loops.
 */
export const workerSupportClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
  },
});

workerSupportClient.interceptors.request.use((config) => {
  const workerToken = getWorkerSupportToken();
  const operatorToken = getInMemoryToken();
  const activeToken = workerToken || operatorToken;
  if (activeToken && config.headers) {
    config.headers.Authorization = `Bearer ${activeToken}`;
  }
  return config;
});

function withWorkerParam(workerId?: string): Record<string, string> | undefined {
  if (workerId && workerId.trim()) {
    return { workerId: workerId.trim() };
  }
  return undefined;
}

export const workerSupportService = {
  async createSession(workerCode: string, mobileNumber: string): Promise<WorkerSupportAuthResponse> {
    const res = await workerSupportClient.post<ApiEnvelope<WorkerSupportAuthResponse>>(
      '/v1/worker-support/auth/session',
      { workerCode: workerCode.trim(), mobileNumber: mobileNumber.trim() }
    );
    const payload = res.data.data;
    setWorkerSupportSession(payload.accessToken, payload.worker);
    return payload;
  },

  async createQrSession(qrPayload: string): Promise<WorkerSupportAuthResponse> {
    const res = await workerSupportClient.post<ApiEnvelope<WorkerSupportAuthResponse>>(
      '/v1/worker-support/auth/qr-session',
      { qrPayload: qrPayload.trim() }
    );
    const payload = res.data.data;
    setWorkerSupportSession(payload.accessToken, payload.worker);
    return payload;
  },

  clearSession(): void {
    setWorkerSupportSession(null, null);
  },

  async getMe(workerId?: string): Promise<WorkerIdentitySummary> {
    const res = await workerSupportClient.get<ApiEnvelope<WorkerIdentitySummary>>('/v1/worker-support/me', {
      params: withWorkerParam(workerId),
    });
    return res.data.data;
  },

  async listEligibleWorkersForOperator(): Promise<WorkerIdentitySummary[]> {
    const res = await workerSupportClient.get<ApiEnvelope<WorkerIdentitySummary[]>>(
      '/v1/worker-support/workers/eligible'
    );
    return res.data.data;
  },

  async getHome(workerId?: string): Promise<WorkerSupportHomeResponse> {
    const res = await workerSupportClient.get<ApiEnvelope<WorkerSupportHomeResponse>>('/v1/worker-support/home', {
      params: withWorkerParam(workerId),
    });
    return res.data.data;
  },

  async selectActiveSite(projectId: string, workZoneId: string, workerId?: string): Promise<WorkerSupportHomeResponse> {
    const res = await workerSupportClient.post<ApiEnvelope<WorkerSupportHomeResponse>>(
      '/v1/worker-support/home/active-site',
      { projectId, workZoneId },
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async getNotifications(workerId?: string): Promise<WorkerWelfareNotificationItem[]> {
    const res = await workerSupportClient.get<ApiEnvelope<WorkerWelfareNotificationItem[]>>(
      '/v1/worker-support/notifications',
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async markNotificationRead(notificationId: string, workerId?: string): Promise<WorkerWelfareNotificationItem> {
    const res = await workerSupportClient.put<ApiEnvelope<WorkerWelfareNotificationItem>>(
      `/v1/worker-support/notifications/${encodeURIComponent(notificationId)}/read`,
      {},
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async discoverFacilities(query: DiscoverFacilitiesQuery = {}): Promise<NearbyFacilitiesResponse> {
    const params: Record<string, string | number | boolean> = {};
    if (query.workerId) params.workerId = query.workerId;
    if (typeof query.lat === 'number' && !Number.isNaN(query.lat)) params.lat = query.lat;
    if (typeof query.lng === 'number' && !Number.isNaN(query.lng)) params.lng = query.lng;
    if (typeof query.radiusKm === 'number' && query.radiusKm > 0) params.radiusKm = query.radiusKm;
    if (query.category) params.category = query.category;
    if (query.search?.trim()) params.search = query.search.trim();
    if (query.ownershipType) params.ownershipType = query.ownershipType;
    if (typeof query.maxPriceInr === 'number' && query.maxPriceInr >= 0) params.maxPriceInr = query.maxPriceInr;
    if (typeof query.minRating === 'number' && query.minRating > 0) params.minRating = query.minRating;
    if (typeof query.vegetarianOnly === 'boolean') params.vegetarianOnly = query.vegetarianOnly;
    if (typeof query.verifiedOnly === 'boolean') params.verifiedOnly = query.verifiedOnly;
    if (query.syncOsm) params.syncOsm = true;

    const res = await workerSupportClient.get<ApiEnvelope<NearbyFacilitiesResponse>>(
      '/v1/worker-support/facilities',
      { params }
    );
    return res.data.data;
  },

  async getFacilityDetail(facilityId: string, workerId?: string): Promise<FacilityItem> {
    const res = await workerSupportClient.get<ApiEnvelope<FacilityItem>>(
      `/v1/worker-support/facilities/${encodeURIComponent(facilityId)}`,
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async createFacility(payload: CreateFacilityPayload): Promise<FacilityItem> {
    const res = await workerSupportClient.post<ApiEnvelope<FacilityItem>>(
      '/v1/worker-support/facilities',
      payload
    );
    return res.data.data;
  },

  async verifyFacility(facilityId: string, payload: VerifyFacilityPayload): Promise<FacilityItem> {
    const res = await workerSupportClient.patch<ApiEnvelope<FacilityItem>>(
      `/v1/worker-support/facilities/${encodeURIComponent(facilityId)}/verify`,
      payload
    );
    return res.data.data;
  },

  async getDirections(
    facilityId: string,
    options: {
      workerId?: string;
      originLat?: number;
      originLng?: number;
      travelMode?: 'WALKING' | 'DRIVING';
    } = {}
  ): Promise<FacilityDirectionsResponse> {
    const params: Record<string, string | number> = {
      travelMode: options.travelMode ?? 'WALKING',
    };
    if (options.workerId) params.workerId = options.workerId;
    if (typeof options.originLat === 'number') params.originLat = options.originLat;
    if (typeof options.originLng === 'number') params.originLng = options.originLng;

    const res = await workerSupportClient.get<ApiEnvelope<FacilityDirectionsResponse>>(
      `/v1/worker-support/facilities/${encodeURIComponent(facilityId)}/directions`,
      { params }
    );
    return res.data.data;
  },

  async searchLocations(query: string): Promise<LocationSearchCandidate[]> {
    if (!query.trim()) return [];
    const res = await workerSupportClient.get<ApiEnvelope<LocationSearchCandidate[]>>(
      '/v1/worker-support/locations/search',
      { params: { q: query.trim() } }
    );
    return res.data.data;
  },

  async listSavedFacilities(workerId?: string): Promise<FacilityItem[]> {
    const res = await workerSupportClient.get<ApiEnvelope<FacilityItem[]>>(
      '/v1/worker-support/saved-facilities',
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async saveFacility(facilityId: string, customLabel?: string, workerId?: string): Promise<FacilityItem> {
    const res = await workerSupportClient.post<ApiEnvelope<FacilityItem>>(
      `/v1/worker-support/saved-facilities/${encodeURIComponent(facilityId)}`,
      customLabel ? { customLabel } : {},
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async unsaveFacility(facilityId: string, workerId?: string): Promise<void> {
    await workerSupportClient.delete(
      `/v1/worker-support/saved-facilities/${encodeURIComponent(facilityId)}`,
      { params: withWorkerParam(workerId) }
    );
  },

  async reportFacilityIssue(
    facilityId: string,
    payload: ReportFacilityIssuePayload,
    workerId?: string
  ): Promise<FacilityIssueReportItem> {
    const res = await workerSupportClient.post<ApiEnvelope<FacilityIssueReportItem>>(
      `/v1/worker-support/facilities/${encodeURIComponent(facilityId)}/issues`,
      payload,
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async listMyIssues(workerId?: string): Promise<FacilityIssueReportItem[]> {
    const res = await workerSupportClient.get<ApiEnvelope<FacilityIssueReportItem[]>>(
      '/v1/worker-support/issues/my',
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async listChecklists(projectId?: string, workZoneId?: string): Promise<WorksiteWelfareChecklistItem[]> {
    const params: Record<string, string> = {};
    if (projectId) params.projectId = projectId;
    if (workZoneId) params.workZoneId = workZoneId;
    const res = await workerSupportClient.get<ApiEnvelope<WorksiteWelfareChecklistItem[]>>(
      '/v1/worker-support/checklists',
      { params }
    );
    return res.data.data;
  },

  async discoverSchemes(query: DiscoverSchemesQuery = {}): Promise<SchemeCatalogueResponse> {
    const params: Record<string, string | boolean> = {};
    if (query.workerId) params.workerId = query.workerId;
    if (query.governmentLevel) params.governmentLevel = query.governmentLevel;
    if (query.stateCode) params.stateCode = query.stateCode;
    if (query.category) params.category = query.category;
    if (query.status) params.status = query.status;
    if (query.search?.trim()) params.search = query.search.trim();
    if (query.bookmarkedOnly) params.bookmarkedOnly = true;
    if (query.languageCode) params.languageCode = query.languageCode;

    const res = await workerSupportClient.get<ApiEnvelope<SchemeCatalogueResponse>>(
      '/v1/worker-support/schemes',
      { params }
    );
    return res.data.data;
  },

  async getSchemeDetail(
    schemeId: string,
    languageCode = 'en',
    workerId?: string
  ): Promise<GovernmentSchemeItem> {
    const params: Record<string, string> = { languageCode };
    if (workerId) params.workerId = workerId;
    const res = await workerSupportClient.get<ApiEnvelope<GovernmentSchemeItem>>(
      `/v1/worker-support/schemes/${encodeURIComponent(schemeId)}`,
      { params }
    );
    return res.data.data;
  },

  async getSchemeVersions(schemeId: string): Promise<GovernmentSchemeVersionItem[]> {
    const res = await workerSupportClient.get<ApiEnvelope<GovernmentSchemeVersionItem[]>>(
      `/v1/worker-support/schemes/${encodeURIComponent(schemeId)}/versions`
    );
    return res.data.data;
  },

  async recordSchemeInteraction(
    schemeId: string,
    payload: {
      interactionType: SchemeInteractionType;
      officialUrlVisited?: string;
      notes?: string;
    },
    workerId?: string
  ): Promise<SchemeInteractionItem> {
    const res = await workerSupportClient.post<ApiEnvelope<SchemeInteractionItem>>(
      `/v1/worker-support/schemes/${encodeURIComponent(schemeId)}/interactions`,
      payload,
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async listMySchemeInteractions(workerId?: string): Promise<SchemeInteractionItem[]> {
    const res = await workerSupportClient.get<ApiEnvelope<SchemeInteractionItem[]>>(
      '/v1/worker-support/schemes/interactions/my',
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async createScheme(payload: CreateGovernmentSchemePayload): Promise<GovernmentSchemeItem> {
    const res = await workerSupportClient.post<ApiEnvelope<GovernmentSchemeItem>>(
      '/v1/worker-support/schemes',
      payload
    );
    return res.data.data;
  },

  async updateScheme(
    schemeId: string,
    payload: UpdateGovernmentSchemePayload
  ): Promise<GovernmentSchemeItem> {
    const res = await workerSupportClient.put<ApiEnvelope<GovernmentSchemeItem>>(
      `/v1/worker-support/schemes/${encodeURIComponent(schemeId)}`,
      payload
    );
    return res.data.data;
  },

  async updateSchemeStatus(
    schemeId: string,
    targetStatus: SchemeStatus,
    changeSummary: string
  ): Promise<GovernmentSchemeItem> {
    const res = await workerSupportClient.patch<ApiEnvelope<GovernmentSchemeItem>>(
      `/v1/worker-support/schemes/${encodeURIComponent(schemeId)}/status`,
      { targetStatus, changeSummary }
    );
    return res.data.data;
  },

  async getProfile(workerId?: string): Promise<WorkerSupportProfileResponse> {
    const res = await workerSupportClient.get<ApiEnvelope<WorkerSupportProfileResponse>>(
      '/v1/worker-support/profile',
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async updateProfile(
    payload: UpdateWorkerSupportProfilePayload,
    workerId?: string
  ): Promise<WorkerSupportProfileResponse> {
    const res = await workerSupportClient.put<ApiEnvelope<WorkerSupportProfileResponse>>(
      '/v1/worker-support/profile',
      payload,
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async getRecommendations(
    options: { workerId?: string; tier?: EligibilityTier; languageCode?: string } = {}
  ): Promise<WorkerRecommendationsResponse> {
    const params: Record<string, string> = {
      languageCode: options.languageCode ?? 'en',
    };
    if (options.workerId) params.workerId = options.workerId;
    if (options.tier) params.tier = options.tier;

    const res = await workerSupportClient.get<ApiEnvelope<WorkerRecommendationsResponse>>(
      '/v1/worker-support/recommendations',
      { params }
    );
    return res.data.data;
  },

  async recomputeRecommendations(
    languageCode = 'en',
    workerId?: string
  ): Promise<WorkerRecommendationsResponse> {
    const params: Record<string, string> = { languageCode };
    if (workerId) params.workerId = workerId;
    const res = await workerSupportClient.post<ApiEnvelope<WorkerRecommendationsResponse>>(
      '/v1/worker-support/recommendations/recompute',
      {},
      { params }
    );
    return res.data.data;
  },

  async queryAssistant(
    payload: WelfareAssistantQueryPayload,
    workerId?: string
  ): Promise<WelfareAssistantQueryResponse> {
    const res = await workerSupportClient.post<ApiEnvelope<WelfareAssistantQueryResponse>>(
      '/v1/worker-support/assistant/query',
      payload,
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async getAssistantHistory(workerId?: string): Promise<WelfareAssistantLogItem[]> {
    const res = await workerSupportClient.get<ApiEnvelope<WelfareAssistantLogItem[]>>(
      '/v1/worker-support/assistant/history',
      { params: withWorkerParam(workerId) }
    );
    return res.data.data;
  },

  async submitChecklist(payload: CreateWorksiteChecklistPayload): Promise<WorksiteWelfareChecklistItem> {
    const res = await workerSupportClient.post<ApiEnvelope<WorksiteWelfareChecklistItem>>(
      '/v1/worker-support/checklists',
      payload
    );
    return res.data.data;
  },

  async listOperatorIssues(
    status?: FacilityIssueStatus,
    projectId?: string
  ): Promise<FacilityIssueReportItem[]> {
    const params: Record<string, string> = {};
    if (status) params.status = status;
    if (projectId) params.projectId = projectId;
    const res = await workerSupportClient.get<ApiEnvelope<FacilityIssueReportItem[]>>(
      '/v1/worker-support/issues',
      { params }
    );
    return res.data.data;
  },

  async resolveOperatorIssue(
    issueId: string,
    payload: ResolveFacilityIssuePayload
  ): Promise<FacilityIssueReportItem> {
    const res = await workerSupportClient.patch<ApiEnvelope<FacilityIssueReportItem>>(
      `/v1/worker-support/issues/${encodeURIComponent(issueId)}/resolve`,
      payload
    );
    return res.data.data;
  },
};
