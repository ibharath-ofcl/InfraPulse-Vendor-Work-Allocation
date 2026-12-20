import { backendClient } from './api';
import { QualityFindingDto } from '../types/humanReview';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface QualityAssessmentDto {
  id: string;
  assessmentCode: string;
  assignmentId: string;
  assignmentCode: string;
  workType: string;
  projectId: string;
  projectName: string;
  workZoneId: string;
  workZoneName: string;
  pinCode: string;
  vendorId: string;
  vendorName: string;
  templateId?: string;
  templateCode?: string;
  templateName?: string;
  templateVersion?: string;
  status: 'PASS' | 'FAIL' | 'REQUIRES_HUMAN_REVIEW' | 'INCONCLUSIVE';
  evidenceCompletenessScore?: number;
  totalCriteriaEvaluated: number;
  passedCriteriaCount: number;
  flaggedCriteriaCount: number;
  failedCriteriaCount: number;
  findingsCount: number;
  predecessorAssessmentId?: string;
  revisionNumber: number;
  evaluationSummary?: string;
  createdById?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
  findings: QualityFindingDto[];
}

export interface QualityAssessmentPageResponse {
  content: QualityAssessmentDto[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export const qualityService = {
  listAssessments: async (params?: {
    projectId?: string;
    status?: string;
    search?: string;
    page?: number;
    size?: number;
  }): Promise<QualityAssessmentPageResponse> => {
    const query: Record<string, unknown> = {
      page: params?.page ?? 0,
      size: params?.size ?? 30,
    };
    if (params?.projectId && params.projectId !== 'ALL') query.projectId = params.projectId;
    if (params?.status && params.status !== 'ALL') query.status = params.status;
    if (params?.search?.trim()) query.search = params.search.trim();

    const response = await backendClient.get<ApiResponse<QualityAssessmentPageResponse>>(
      '/v1/quality/assessments',
      { params: query }
    );
    return response.data.data;
  },

  getAssessmentById: async (assessmentId: string): Promise<QualityAssessmentDto> => {
    const response = await backendClient.get<ApiResponse<QualityAssessmentDto>>(
      `/v1/quality/assessments/${assessmentId}`
    );
    return response.data.data;
  },

  reassessAssessment: async (assessmentId: string): Promise<QualityAssessmentDto> => {
    const response = await backendClient.post<ApiResponse<QualityAssessmentDto>>(
      `/v1/quality/assessments/${assessmentId}/reassess`
    );
    return response.data.data;
  },

  triggerAssignmentAssessment: async (assignmentId: string): Promise<QualityAssessmentDto> => {
    const response = await backendClient.post<ApiResponse<QualityAssessmentDto>>(
      `/v1/work-assignments/${assignmentId}/quality-assessments`
    );
    return response.data.data;
  },
};
