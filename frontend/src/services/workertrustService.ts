import { backendClient } from './api';
import {
  WorkerSummaryResponse,
  WorkerDetailResponse,
  WorkerDocumentDto,
  WorkerVerificationDto,
  WorkerCertificationDto,
  WorkerAssignmentDto,
  WorkerSiteAccessDto,
  WorkerIncidentDto,
  WorkerQrBadgeResponse,
  SiteAccessScanResult,
  EmergencyHeadcountResponse,
  WorkforceAnalyticsResponse,
  WorkerNotificationDto,
  WorkerTrustPolicyDto,
  WorkerAuditEventDto,
  FinanceWorkforceRecordDto,
  RegisterWorkerPayload,
  UpdateWorkerPayload,
  SubmitVerificationPayload,
  AddCertificationPayload,
  WorkerApprovalPayload,
  AssignWorkerPayload,
  SiteCheckInPayload,
  ReportIncidentPayload,
  ResolveIncidentPayload,
  SuspendWorkerPayload,
  ReactivateWorkerPayload,
  WorkerStatus,
  CertificationStatus,
  IncidentStatus,
  IncidentSeverity,
  DocumentType,
  KycAuthorizationStatus,
  KycChallengeResponse,
  KycConsentNoticeResponse,
  KycConsentResponse,
  KycEligibilityResponse,
  WorkerVerifyResponse,
  VerifyWorkerPreShiftPayload,
  WorkerShiftDto,
  CreateWorkerShiftPayload,
  WorkerShiftAuthorizationDto,
  ManualKycReviewPayload,
  ValidateShiftAuthorizationPayload,
  ShiftAuthorizationValidationResponse,
  VerificationReceiptDto,
  PythonKycHealthDto,
  WorkerKycPolicyDto,
  UpdateWorkerKycPolicyPayload,
} from '../types/workertrust';
import { PageResponse } from '../types/project';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const workertrustService = {
  listWorkers: async (params?: {
    status?: WorkerStatus | 'ALL';
    search?: string;
    vendorId?: string;
    page?: number;
    size?: number;
  }): Promise<PageResponse<WorkerSummaryResponse>> => {
    const cleanParams: Record<string, unknown> = {};
    if (params?.status && params.status !== 'ALL') cleanParams.status = params.status;
    if (params?.search) cleanParams.search = params.search;
    if (params?.vendorId) cleanParams.vendorId = params.vendorId;
    cleanParams.page = params?.page ?? 0;
    cleanParams.size = params?.size ?? 15;

    const res = await backendClient.get<ApiResponse<PageResponse<WorkerSummaryResponse>>>('/v1/workertrust/workers', {
      params: cleanParams,
    });
    return res.data.data;
  },

  getWorkerDetail: async (workerId: string): Promise<WorkerDetailResponse> => {
    const res = await backendClient.get<ApiResponse<WorkerDetailResponse>>(`/v1/workertrust/workers/${workerId}`);
    return res.data.data;
  },

  registerWorker: async (payload: RegisterWorkerPayload): Promise<WorkerSummaryResponse> => {
    const res = await backendClient.post<ApiResponse<WorkerSummaryResponse>>('/v1/workertrust/workers', payload);
    return res.data.data;
  },

  updateWorker: async (workerId: string, payload: UpdateWorkerPayload): Promise<WorkerDetailResponse> => {
    const res = await backendClient.put<ApiResponse<WorkerDetailResponse>>(`/v1/workertrust/workers/${workerId}`, payload);
    return res.data.data;
  },

  uploadPhoto: async (workerId: string, file: File): Promise<WorkerDetailResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await backendClient.post<ApiResponse<WorkerDetailResponse>>(
      `/v1/workertrust/workers/${workerId}/photo`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.data;
  },

  uploadDocumentFile: async (
    workerId: string,
    documentType: DocumentType,
    file: File,
  ): Promise<WorkerDocumentDto> => {
    const formData = new FormData();
    formData.append('documentType', documentType);
    formData.append('file', file);
    const res = await backendClient.post<ApiResponse<WorkerDocumentDto>>(
      `/v1/workertrust/workers/${workerId}/documents/upload`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.data;
  },

  uploadDocument: async (
    workerId: string,
    documentType: string,
    originalFilename: string,
    contentType: string,
    fileSize: number,
    secureStorageReference?: string
  ): Promise<WorkerDocumentDto> => {
    const params = {
      documentType,
      originalFilename,
      contentType,
      fileSize,
      secureStorageReference,
    };
    const res = await backendClient.post<ApiResponse<WorkerDocumentDto>>(`/v1/workertrust/workers/${workerId}/documents`, null, {
      params,
    });
    return res.data.data;
  },

  fetchProtectedBlobUrl: async (apiRelativePath: string): Promise<string> => {
    const cleanPath = apiRelativePath.startsWith('/api')
      ? apiRelativePath.replace(/^\/api/, '')
      : apiRelativePath;
    const res = await backendClient.get(cleanPath, { responseType: 'blob' });
    return URL.createObjectURL(res.data);
  },

  reviewDocument: async (documentId: string, documentStatus: string, reviewNotes?: string): Promise<WorkerDocumentDto> => {
    const res = await backendClient.patch<ApiResponse<WorkerDocumentDto>>(`/v1/workertrust/documents/${documentId}/review`, {
      documentStatus,
      reviewNotes,
    });
    return res.data.data;
  },

  submitVerification: async (workerId: string, payload: SubmitVerificationPayload): Promise<WorkerVerificationDto> => {
    const res = await backendClient.post<ApiResponse<WorkerVerificationDto>>(
      `/v1/workertrust/workers/${workerId}/verifications`,
      payload,
    );
    return res.data.data;
  },

  reviewVerification: async (verificationId: string, verificationStatus: string, reviewNotes?: string): Promise<WorkerVerificationDto> => {
    const res = await backendClient.patch<ApiResponse<WorkerVerificationDto>>(`/v1/workertrust/verifications/${verificationId}/review`, {
      verificationStatus,
      reviewNotes,
    });
    return res.data.data;
  },

  addCertification: async (workerId: string, payload: AddCertificationPayload): Promise<WorkerCertificationDto> => {
    const res = await backendClient.post<ApiResponse<WorkerCertificationDto>>(`/v1/workertrust/workers/${workerId}/certifications`, payload);
    return res.data.data;
  },

  verifyCertification: async (certId: string, status: CertificationStatus): Promise<WorkerCertificationDto> => {
    const res = await backendClient.patch<ApiResponse<WorkerCertificationDto>>(`/v1/workertrust/certifications/${certId}/verify`, null, {
      params: { status },
    });
    return res.data.data;
  },

  approveWorker: async (workerId: string, payload: WorkerApprovalPayload): Promise<WorkerDetailResponse> => {
    const res = await backendClient.post<ApiResponse<WorkerDetailResponse>>(`/v1/workertrust/workers/${workerId}/approval`, payload);
    return res.data.data;
  },

  suspendWorker: async (workerId: string, payload: SuspendWorkerPayload): Promise<WorkerDetailResponse> => {
    const res = await backendClient.post<ApiResponse<WorkerDetailResponse>>(`/v1/workertrust/workers/${workerId}/suspend`, payload);
    return res.data.data;
  },

  reactivateWorker: async (workerId: string, payload: ReactivateWorkerPayload): Promise<WorkerDetailResponse> => {
    const res = await backendClient.post<ApiResponse<WorkerDetailResponse>>(`/v1/workertrust/workers/${workerId}/reactivate`, payload);
    return res.data.data;
  },

  getQrBadge: async (workerId: string): Promise<WorkerQrBadgeResponse> => {
    const res = await backendClient.get<ApiResponse<WorkerQrBadgeResponse>>(`/v1/workertrust/workers/${workerId}/qr-badge`);
    return res.data.data;
  },

  revokeQrBadge: async (workerId: string): Promise<WorkerQrBadgeResponse> => {
    const res = await backendClient.post<ApiResponse<WorkerQrBadgeResponse>>(`/v1/workertrust/workers/${workerId}/qr-badge/revoke`);
    return res.data.data;
  },

  regenerateQrBadge: async (workerId: string): Promise<WorkerQrBadgeResponse> => {
    const res = await backendClient.post<ApiResponse<WorkerQrBadgeResponse>>(`/v1/workertrust/workers/${workerId}/qr-badge/regenerate`);
    return res.data.data;
  },

  assignWorker: async (workerId: string, payload: AssignWorkerPayload): Promise<WorkerAssignmentDto> => {
    const res = await backendClient.post<ApiResponse<WorkerAssignmentDto>>(`/v1/workertrust/workers/${workerId}/assignments`, payload);
    return res.data.data;
  },

  cancelAssignment: async (assignmentId: string): Promise<WorkerAssignmentDto> => {
    const res = await backendClient.delete<ApiResponse<WorkerAssignmentDto>>(`/v1/workertrust/assignments/${assignmentId}`);
    return res.data.data;
  },

  validateQrAccess: async (payload: SiteCheckInPayload): Promise<SiteAccessScanResult> => {
    const res = await backendClient.post<ApiResponse<SiteAccessScanResult>>('/v1/workertrust/site-access/validate-qr', payload);
    return res.data.data;
  },

  checkIn: async (payload: SiteCheckInPayload): Promise<SiteAccessScanResult> => {
    const res = await backendClient.post<ApiResponse<SiteAccessScanResult>>('/v1/workertrust/site-access/check-in', payload);
    return res.data.data;
  },

  checkOut: async (identifier: string): Promise<SiteAccessScanResult> => {
    const res = await backendClient.post<ApiResponse<SiteAccessScanResult>>('/v1/workertrust/site-access/check-out', { identifier });
    return res.data.data;
  },

  getEmergencyHeadcount: async (projectId?: string, workZoneId?: string): Promise<EmergencyHeadcountResponse> => {
    const res = await backendClient.get<ApiResponse<EmergencyHeadcountResponse>>('/v1/workertrust/site-access/emergency-headcount', {
      params: { projectId, workZoneId },
    });
    return res.data.data;
  },

  getAttendanceHistory: async (vendorId?: string, page = 0, size = 20): Promise<PageResponse<WorkerSiteAccessDto>> => {
    const res = await backendClient.get<ApiResponse<PageResponse<WorkerSiteAccessDto>>>('/v1/workertrust/site-access/attendance', {
      params: { vendorId, page, size },
    });
    return res.data.data;
  },

  reportIncident: async (payload: ReportIncidentPayload): Promise<WorkerIncidentDto> => {
    const res = await backendClient.post<ApiResponse<WorkerIncidentDto>>('/v1/workertrust/incidents', payload);
    return res.data.data;
  },

  attachIncidentEvidence: async (incidentId: string, file: File): Promise<WorkerIncidentDto> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await backendClient.post<ApiResponse<WorkerIncidentDto>>(
      `/v1/workertrust/incidents/${incidentId}/evidence`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.data;
  },

  listIncidents: async (params?: {
    status?: IncidentStatus;
    severity?: IncidentSeverity;
    projectId?: string;
    page?: number;
    size?: number;
  }): Promise<PageResponse<WorkerIncidentDto>> => {
    const cleanParams: Record<string, unknown> = {};
    if (params?.status) cleanParams.status = params.status;
    if (params?.severity) cleanParams.severity = params.severity;
    if (params?.projectId) cleanParams.projectId = params.projectId;
    cleanParams.page = params?.page ?? 0;
    cleanParams.size = params?.size ?? 15;

    const res = await backendClient.get<ApiResponse<PageResponse<WorkerIncidentDto>>>('/v1/workertrust/incidents', {
      params: cleanParams,
    });
    return res.data.data;
  },

  resolveIncident: async (incidentId: string, payload: ResolveIncidentPayload): Promise<WorkerIncidentDto> => {
    const res = await backendClient.patch<ApiResponse<WorkerIncidentDto>>(`/v1/workertrust/incidents/${incidentId}/resolve`, payload);
    return res.data.data;
  },

  listNotifications: async (page = 0, size = 20): Promise<PageResponse<WorkerNotificationDto>> => {
    const res = await backendClient.get<ApiResponse<PageResponse<WorkerNotificationDto>>>('/v1/workertrust/notifications', {
      params: { page, size },
    });
    return res.data.data;
  },

  getUnreadNotificationCount: async (): Promise<number> => {
    const res = await backendClient.get<ApiResponse<{ unreadCount: number }>>('/v1/workertrust/notifications/unread-count');
    return res.data.data.unreadCount;
  },

  markNotificationRead: async (notificationId: string): Promise<WorkerNotificationDto> => {
    const res = await backendClient.patch<ApiResponse<WorkerNotificationDto>>(`/v1/workertrust/notifications/${notificationId}/read`);
    return res.data.data;
  },

  listAuditEvents: async (workerId?: string, page = 0, size = 25): Promise<PageResponse<WorkerAuditEventDto>> => {
    const res = await backendClient.get<ApiResponse<PageResponse<WorkerAuditEventDto>>>('/v1/workertrust/audit', {
      params: { workerId: workerId || undefined, page, size },
    });
    return res.data.data;
  },

  getPolicies: async (): Promise<WorkerTrustPolicyDto> => {
    const res = await backendClient.get<ApiResponse<WorkerTrustPolicyDto>>('/v1/workertrust/admin/policies');
    return res.data.data;
  },

  updatePolicies: async (payload: Omit<WorkerTrustPolicyDto, 'id' | 'policyKey' | 'updatedByName' | 'updatedAt'>): Promise<WorkerTrustPolicyDto> => {
    const res = await backendClient.put<ApiResponse<WorkerTrustPolicyDto>>('/v1/workertrust/admin/policies', payload);
    return res.data.data;
  },

  getFinanceWorkforceRecords: async (vendorId?: string, projectId?: string): Promise<FinanceWorkforceRecordDto[]> => {
    const res = await backendClient.get<ApiResponse<FinanceWorkforceRecordDto[]>>('/v1/workertrust/finance/workforce-records', {
      params: { vendorId: vendorId || undefined, projectId: projectId || undefined },
    });
    return res.data.data;
  },

  getAnalytics: async (projectId?: string, vendorId?: string): Promise<WorkforceAnalyticsResponse> => {
    const res = await backendClient.get<ApiResponse<WorkforceAnalyticsResponse>>('/v1/workertrust/analytics', {
      params: { projectId, vendorId },
    });
    return res.data.data;
  },

  // ---- Stage 3-5: Pre-Shift Video KYC, Authorizations, Receipts & Policy ----

  checkKycEligibility: async (
    workerId: string,
    projectId: string,
    workZoneId: string,
    shiftId: string,
  ): Promise<KycEligibilityResponse> => {
    const res = await backendClient.get<ApiResponse<KycEligibilityResponse>>(
      `/v1/workertrust/workers/${workerId}/kyc/eligibility`,
      { params: { projectId, workZoneId, shiftId } },
    );
    return res.data.data;
  },

  getKycConsentNotice: async (workerId?: string): Promise<KycConsentNoticeResponse> => {
    const res = await backendClient.get<ApiResponse<KycConsentNoticeResponse>>(
      '/v1/workertrust/kyc/consent-notice',
      { params: workerId ? { workerId } : undefined },
    );
    return res.data.data;
  },

  recordKycConsent: async (
    workerId: string,
    consentConfirmed: boolean,
    policyVersion?: string,
  ): Promise<KycConsentResponse> => {
    const res = await backendClient.post<ApiResponse<KycConsentResponse>>(
      `/v1/workertrust/workers/${workerId}/kyc/consent`,
      { consentConfirmed, policyVersion },
    );
    return res.data.data;
  },

  withdrawKycConsent: async (workerId: string): Promise<KycConsentResponse> => {
    const res = await backendClient.post<ApiResponse<KycConsentResponse>>(
      `/v1/workertrust/workers/${workerId}/kyc/consent/withdraw`,
    );
    return res.data.data;
  },

  issueKycChallenge: async (
    workerId: string,
    projectId: string,
    workZoneId: string,
    shiftId: string,
  ): Promise<KycChallengeResponse> => {
    const res = await backendClient.post<ApiResponse<KycChallengeResponse>>(
      `/v1/workertrust/workers/${workerId}/kyc/challenge`,
      { projectId, workZoneId, shiftId },
    );
    return res.data.data;
  },

  verifyWorkerPreShift: async (payload: VerifyWorkerPreShiftPayload): Promise<WorkerVerifyResponse> => {
    const formData = new FormData();
    formData.append('worker_id', payload.workerId);
    formData.append('assigned_project_id', payload.projectId);
    formData.append('zone_id', payload.workZoneId);
    formData.append('shift_id', payload.shiftId);
    formData.append('challenge_id', payload.challengeId);
    formData.append('document_type', payload.documentType);
    formData.append('consent_confirmed', String(payload.consentConfirmed));
    if (payload.gpsLat !== undefined) formData.append('gps_lat', String(payload.gpsLat));
    if (payload.gpsLng !== undefined) formData.append('gps_lng', String(payload.gpsLng));
    if (payload.gpsAccuracy !== undefined) formData.append('gps_accuracy', String(payload.gpsAccuracy));
    if (payload.captureMetadata) formData.append('capture_metadata', payload.captureMetadata);
    formData.append('id_image', payload.idImage);
    payload.selfieFrames.forEach((blob, idx) => {
      const filename = blob instanceof File && blob.name ? blob.name : `selfie_frame_${idx + 1}.jpg`;
      formData.append('selfie_frames', blob, filename);
    });

    const res = await backendClient.post<ApiResponse<WorkerVerifyResponse>>(
      '/workers/verify',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 65000,
      },
    );
    return res.data.data;
  },

  getWorkerKycHistory: async (workerId: string): Promise<WorkerVerifyResponse[]> => {
    const res = await backendClient.get<ApiResponse<WorkerVerifyResponse[]>>(
      `/v1/workertrust/workers/${workerId}/kyc/sessions`,
    );
    return res.data.data;
  },

  getKycSessionById: async (sessionId: string): Promise<WorkerVerifyResponse> => {
    const res = await backendClient.get<ApiResponse<WorkerVerifyResponse>>(
      `/v1/workertrust/kyc/sessions/${sessionId}`,
    );
    return res.data.data;
  },

  listKycSessions: async (params?: {
    projectId?: string;
    status?: KycAuthorizationStatus | 'ALL';
    page?: number;
    size?: number;
  }): Promise<PageResponse<WorkerVerifyResponse>> => {
    const cleanParams: Record<string, unknown> = {
      page: params?.page ?? 0,
      size: params?.size ?? 15,
    };
    if (params?.projectId) cleanParams.projectId = params.projectId;
    if (params?.status && params.status !== 'ALL') cleanParams.status = params.status;
    const res = await backendClient.get<ApiResponse<PageResponse<WorkerVerifyResponse>>>(
      '/v1/workertrust/kyc/sessions',
      { params: cleanParams },
    );
    return res.data.data;
  },

  listKycShifts: async (params?: {
    projectId?: string;
    workZoneId?: string;
    activeOnly?: boolean;
  }): Promise<WorkerShiftDto[]> => {
    const res = await backendClient.get<ApiResponse<WorkerShiftDto[]>>(
      '/v1/workertrust/kyc/shifts',
      { params },
    );
    return res.data.data;
  },

  createKycShift: async (payload: CreateWorkerShiftPayload): Promise<WorkerShiftDto> => {
    const res = await backendClient.post<ApiResponse<WorkerShiftDto>>(
      '/v1/workertrust/kyc/shifts',
      payload,
    );
    return res.data.data;
  },

  getKycServiceHealth: async (): Promise<PythonKycHealthDto> => {
    const res = await backendClient.get<ApiResponse<PythonKycHealthDto>>('/v1/workertrust/kyc/health');
    return res.data.data;
  },

  submitManualKycDecision: async (
    sessionId: string,
    payload: ManualKycReviewPayload,
  ): Promise<WorkerShiftAuthorizationDto | null> => {
    const res = await backendClient.post<ApiResponse<WorkerShiftAuthorizationDto | null>>(
      `/v1/workertrust/kyc/sessions/${sessionId}/manual-decision`,
      payload,
    );
    return res.data.data;
  },

  revokeShiftAuthorization: async (
    referenceOrId: string,
    reason: string,
  ): Promise<WorkerShiftAuthorizationDto> => {
    const res = await backendClient.post<ApiResponse<WorkerShiftAuthorizationDto>>(
      `/v1/workertrust/kyc/authorizations/${referenceOrId}/revoke`,
      { reason },
    );
    return res.data.data;
  },

  validateShiftAuthorization: async (
    payload: ValidateShiftAuthorizationPayload,
  ): Promise<ShiftAuthorizationValidationResponse> => {
    const res = await backendClient.post<ApiResponse<ShiftAuthorizationValidationResponse>>(
      '/v1/workertrust/kyc/authorizations/validate',
      payload,
    );
    return res.data.data;
  },

  getShiftAuthorization: async (referenceOrId: string): Promise<WorkerShiftAuthorizationDto> => {
    const res = await backendClient.get<ApiResponse<WorkerShiftAuthorizationDto>>(
      `/v1/workertrust/kyc/authorizations/${referenceOrId}`,
    );
    return res.data.data;
  },

  listWorkerShiftAuthorizations: async (workerId: string): Promise<WorkerShiftAuthorizationDto[]> => {
    const res = await backendClient.get<ApiResponse<WorkerShiftAuthorizationDto[]>>(
      `/v1/workertrust/workers/${workerId}/kyc/authorizations`,
    );
    return res.data.data;
  },

  listShiftAuthorizations: async (params?: {
    projectId?: string;
    status?: KycAuthorizationStatus | 'ALL';
    page?: number;
    size?: number;
  }): Promise<PageResponse<WorkerShiftAuthorizationDto>> => {
    const cleanParams: Record<string, unknown> = {
      page: params?.page ?? 0,
      size: params?.size ?? 15,
    };
    if (params?.projectId) cleanParams.projectId = params.projectId;
    if (params?.status && params.status !== 'ALL') cleanParams.status = params.status;
    const res = await backendClient.get<ApiResponse<PageResponse<WorkerShiftAuthorizationDto>>>(
      '/v1/workertrust/kyc/authorizations',
      { params: cleanParams },
    );
    return res.data.data;
  },

  getKycVerificationReceipt: async (sessionOrAuthRef: string): Promise<VerificationReceiptDto> => {
    const res = await backendClient.get<ApiResponse<VerificationReceiptDto>>(
      `/v1/workertrust/kyc/receipts/${sessionOrAuthRef}`,
    );
    return res.data.data;
  },

  getKycPolicy: async (): Promise<WorkerKycPolicyDto> => {
    const res = await backendClient.get<ApiResponse<WorkerKycPolicyDto>>('/v1/workertrust/kyc/policy');
    return res.data.data;
  },

  updateKycPolicy: async (payload: UpdateWorkerKycPolicyPayload): Promise<WorkerKycPolicyDto> => {
    const res = await backendClient.put<ApiResponse<WorkerKycPolicyDto>>(
      '/v1/workertrust/kyc/policy',
      payload,
    );
    return res.data.data;
  },
};
