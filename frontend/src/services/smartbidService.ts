import { backendClient } from './api';
import { ApiResponseWrapper } from './authService';
import type {
  TenderSummaryDto,
  TenderDetailDto,
  BoqItemDto,
  TenderDocumentDto,
  TenderClarificationDto,
  TenderAddendumDto,
  ContractorBidDto,
  BidDocumentDto,
  BidValidationResultDto,
  BidIntelligenceSummaryDto,
  BidAnomalyDto,
  ResourceRealityReportDto,
  ResourceConflictDto,
  VendorEquipmentAssetDto,
  ContractorReputationDto,
  CommitteeMemberDto,
  BidEvaluationDto,
  TenderAwardDto,
  ExecutionPromiseTrackerDto,
  ExecutionDeviationDto,
  SmartBidDashboardOverviewDto,
  SmartBidAnalyticsDto,
  TenderAuditEventDto,
  EnvelopeType,
  InfrastructureCategory,
  TenderStatus,
  CommitteeRole,
  EvaluationDecision,
  AwardDecisionStatus,
  AnomalyReviewStatus,
  DeviationType,
  DeviationSeverity,
} from '../types/smartbid';

export const smartbidService = {
  // Dashboard & Analytics
  getOverview: async (): Promise<SmartBidDashboardOverviewDto> => {
    const res = await backendClient.get<ApiResponseWrapper<SmartBidDashboardOverviewDto>>('/smartbid/dashboard/overview');
    return res.data.data;
  },

  getAnalytics: async (): Promise<SmartBidAnalyticsDto> => {
    const res = await backendClient.get<ApiResponseWrapper<SmartBidAnalyticsDto>>('/smartbid/dashboard/analytics');
    return res.data.data;
  },

  resetDemoDataset: async (): Promise<string> => {
    const res = await backendClient.post<ApiResponseWrapper<string>>('/smartbid/demo/reset');
    return res.data.data;
  },

  // Tenders
  createTender: async (payload: Record<string, unknown>): Promise<TenderDetailDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderDetailDto>>('/smartbid/tenders', payload);
    return res.data.data;
  },

  updateTender: async (tenderId: string, payload: Record<string, unknown>): Promise<TenderDetailDto> => {
    const res = await backendClient.put<ApiResponseWrapper<TenderDetailDto>>(`/smartbid/tenders/${tenderId}`, payload);
    return res.data.data;
  },

  listTenders: async (params?: { status?: TenderStatus; category?: InfrastructureCategory; search?: string }): Promise<TenderSummaryDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<TenderSummaryDto[]>>('/smartbid/tenders', { params });
    return res.data.data;
  },

  getTenderDetail: async (tenderId: string): Promise<TenderDetailDto> => {
    const res = await backendClient.get<ApiResponseWrapper<TenderDetailDto>>(`/smartbid/tenders/${tenderId}`);
    return res.data.data;
  },

  publishTender: async (tenderId: string): Promise<TenderDetailDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderDetailDto>>(`/smartbid/tenders/${tenderId}/publish`);
    return res.data.data;
  },

  transitionTenderStatus: async (tenderId: string, status: TenderStatus, reason: string): Promise<TenderDetailDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderDetailDto>>(`/smartbid/tenders/${tenderId}/status`, { status, reason });
    return res.data.data;
  },

  uploadTenderDocument: async (tenderId: string, documentType: string, file: File): Promise<TenderDocumentDto> => {
    const fd = new FormData();
    fd.append('documentType', documentType);
    fd.append('file', file);
    const res = await backendClient.post<ApiResponseWrapper<TenderDocumentDto>>(`/smartbid/tenders/${tenderId}/documents`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  importBoqCsv: async (tenderId: string, file: File): Promise<BoqItemDto[]> => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await backendClient.post<ApiResponseWrapper<BoqItemDto[]>>(`/smartbid/tenders/${tenderId}/boq/import`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  extractBoqViaAi: async (params: { textContent?: string; file?: File }): Promise<Record<string, unknown>> => {
    const fd = new FormData();
    if (params.textContent) fd.append('textContent', params.textContent);
    if (params.file) fd.append('file', params.file);
    const res = await backendClient.post<ApiResponseWrapper<Record<string, unknown>>>('/smartbid/tenders/extract-boq', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  downloadBoqCsv: async (tenderId: string): Promise<Blob> => {
    const res = await backendClient.get(`/smartbid/tenders/${tenderId}/boq/export`, { responseType: 'blob' });
    return res.data;
  },

  publishAddendum: async (
    tenderId: string,
    payload: { title: string; description: string; updatedDeadline?: string; documentReference?: string; requiresAcknowledgement?: boolean }
  ): Promise<TenderAddendumDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderAddendumDto>>(`/smartbid/tenders/${tenderId}/addenda`, payload);
    return res.data.data;
  },

  // Marketplace & Clarifications
  browseMarketplace: async (params?: {
    category?: string;
    location?: string;
    status?: string;
    maxBudget?: number;
    eligibility?: string;
    sortBy?: string;
    search?: string;
  }): Promise<TenderSummaryDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<TenderSummaryDto[]>>('/smartbid/marketplace', { params });
    return res.data.data;
  },

  askClarification: async (
    tenderId: string,
    payload: { boqItemRef?: string; category: string; question: string }
  ): Promise<TenderClarificationDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderClarificationDto>>(`/smartbid/tenders/${tenderId}/clarifications`, payload);
    return res.data.data;
  },

  respondClarification: async (
    clarificationId: string,
    payload: { response?: string; visibility?: string; reject: boolean; rejectionReason?: string }
  ): Promise<TenderClarificationDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderClarificationDto>>(`/smartbid/clarifications/${clarificationId}/respond`, payload);
    return res.data.data;
  },

  // Two-Envelope Bidding
  saveBidDraft: async (tenderId: string, payload: Record<string, unknown>): Promise<ContractorBidDto> => {
    const res = await backendClient.post<ApiResponseWrapper<ContractorBidDto>>(`/smartbid/tenders/${tenderId}/bids/draft`, payload);
    return res.data.data;
  },

  submitBid: async (bidId: string, declarationAccepted: boolean, acknowledgedTenderVersion?: number): Promise<ContractorBidDto> => {
    const res = await backendClient.post<ApiResponseWrapper<ContractorBidDto>>(`/smartbid/bids/${bidId}/submit`, {
      declarationAccepted,
      acknowledgedTenderVersion,
    });
    return res.data.data;
  },

  withdrawBid: async (bidId: string, reason: string): Promise<ContractorBidDto> => {
    const res = await backendClient.post<ApiResponseWrapper<ContractorBidDto>>(`/smartbid/bids/${bidId}/withdraw`, { reason });
    return res.data.data;
  },

  getBidDetail: async (bidId: string): Promise<ContractorBidDto> => {
    const res = await backendClient.get<ApiResponseWrapper<ContractorBidDto>>(`/smartbid/bids/${bidId}`);
    return res.data.data;
  },

  listTenderBids: async (tenderId: string): Promise<ContractorBidDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<ContractorBidDto[]>>(`/smartbid/tenders/${tenderId}/bids`);
    return res.data.data;
  },

  listMyBids: async (): Promise<ContractorBidDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<ContractorBidDto[]>>('/smartbid/my-bids');
    return res.data.data;
  },

  uploadBidDocument: async (bidId: string, envelopeType: EnvelopeType, documentType: string, file: File): Promise<BidDocumentDto> => {
    const fd = new FormData();
    fd.append('envelopeType', envelopeType);
    fd.append('documentType', documentType);
    fd.append('file', file);
    const res = await backendClient.post<ApiResponseWrapper<BidDocumentDto>>(`/smartbid/bids/${bidId}/documents`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  downloadBidAcknowledgementPdf: async (bidId: string): Promise<Blob> => {
    const res = await backendClient.get(`/smartbid/bids/${bidId}/acknowledgement-pdf`, { responseType: 'blob' });
    return res.data;
  },

  // Validation, Intelligence, Resources & Reputation
  validateBid: async (bidId: string): Promise<BidValidationResultDto[]> => {
    const res = await backendClient.post<ApiResponseWrapper<BidValidationResultDto[]>>(`/smartbid/bids/${bidId}/validate`);
    return res.data.data;
  },

  getTenderIntelligence: async (tenderId: string): Promise<BidIntelligenceSummaryDto> => {
    const res = await backendClient.get<ApiResponseWrapper<BidIntelligenceSummaryDto>>(`/smartbid/tenders/${tenderId}/intelligence`);
    return res.data.data;
  },

  reviewAnomaly: async (
    anomalyId: string,
    payload: { reviewStatus?: AnomalyReviewStatus; officerRemarks?: string; contractorExplanation?: string }
  ): Promise<BidAnomalyDto> => {
    const res = await backendClient.post<ApiResponseWrapper<BidAnomalyDto>>(`/smartbid/anomalies/${anomalyId}/review`, payload);
    return res.data.data;
  },

  analyzeBidResources: async (bidId: string): Promise<ResourceRealityReportDto> => {
    const res = await backendClient.get<ApiResponseWrapper<ResourceRealityReportDto>>(`/smartbid/bids/${bidId}/resource-analysis`);
    return res.data.data;
  },

  listTenderResourceConflicts: async (tenderId: string): Promise<ResourceConflictDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<ResourceConflictDto[]>>(`/smartbid/tenders/${tenderId}/resource-conflicts`);
    return res.data.data;
  },

  registerEquipment: async (payload: {
    vendorId?: string;
    equipmentName: string;
    equipmentCategory: string;
    registrationOrSerial?: string;
    ownershipType: 'OWNED' | 'LEASED';
    ownershipVerified?: boolean;
    verificationDocumentRef?: string;
  }): Promise<VendorEquipmentAssetDto> => {
    const res = await backendClient.post<ApiResponseWrapper<VendorEquipmentAssetDto>>('/smartbid/equipment', payload);
    return res.data.data;
  },

  listVendorEquipment: async (vendorId: string): Promise<VendorEquipmentAssetDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<VendorEquipmentAssetDto[]>>(`/smartbid/vendors/${vendorId}/equipment`);
    return res.data.data;
  },

  listContractorReputations: async (): Promise<ContractorReputationDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<ContractorReputationDto[]>>('/smartbid/contractors/reputation');
    return res.data.data;
  },

  // Evaluation Committee & Awards
  assignCommitteeMember: async (tenderId: string, userId: string, committeeRole: CommitteeRole): Promise<CommitteeMemberDto> => {
    const res = await backendClient.post<ApiResponseWrapper<CommitteeMemberDto>>(`/smartbid/tenders/${tenderId}/committee`, {
      userId,
      committeeRole,
    });
    return res.data.data;
  },

  declareCoi: async (tenderId: string, conflictOfInterestDeclared: boolean, coiDeclarationNotes: string): Promise<CommitteeMemberDto> => {
    const res = await backendClient.post<ApiResponseWrapper<CommitteeMemberDto>>(`/smartbid/tenders/${tenderId}/committee/coi`, {
      conflictOfInterestDeclared,
      coiDeclarationNotes,
    });
    return res.data.data;
  },

  listCommittee: async (tenderId: string): Promise<CommitteeMemberDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<CommitteeMemberDto[]>>(`/smartbid/tenders/${tenderId}/committee`);
    return res.data.data;
  },

  recordTechnicalEvaluation: async (
    bidId: string,
    payload: {
      decision: EvaluationDecision;
      remarks?: string;
      overrideApplied: boolean;
      overrideReason?: string;
      criterionOverrides?: Array<{ criterionId: string; evaluatorScore: number; remarks?: string; evidenceReference?: string }>;
    }
  ): Promise<BidEvaluationDto> => {
    const res = await backendClient.post<ApiResponseWrapper<BidEvaluationDto>>(`/smartbid/bids/${bidId}/technical-evaluation`, payload);
    return res.data.data;
  },

  openFinancialEnvelope: async (tenderId: string, remarks: string): Promise<Record<string, unknown>> => {
    const res = await backendClient.post<ApiResponseWrapper<Record<string, unknown>>>(`/smartbid/tenders/${tenderId}/financial-opening`, { remarks });
    return res.data.data;
  },

  recordFinancialEvaluation: async (
    bidId: string,
    payload: { decision: EvaluationDecision; remarks?: string; overrideFinancialScore?: number; overrideReason?: string }
  ): Promise<BidEvaluationDto> => {
    const res = await backendClient.post<ApiResponseWrapper<BidEvaluationDto>>(`/smartbid/bids/${bidId}/financial-evaluation`, payload);
    return res.data.data;
  },

  getBidEvaluations: async (bidId: string): Promise<BidEvaluationDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<BidEvaluationDto[]>>(`/smartbid/bids/${bidId}/evaluations`);
    return res.data.data;
  },

  recommendAward: async (tenderId: string, recommendedBidId: string, justification: string): Promise<TenderAwardDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderAwardDto>>(`/smartbid/tenders/${tenderId}/award-recommendation`, {
      recommendedBidId,
      justification,
    });
    return res.data.data;
  },

  finalizeAward: async (
    tenderId: string,
    payload: { selectedBidId: string; decision: AwardDecisionStatus; justification: string; linkExistingProjectId?: string }
  ): Promise<TenderAwardDto> => {
    const res = await backendClient.post<ApiResponseWrapper<TenderAwardDto>>(`/smartbid/tenders/${tenderId}/award`, payload);
    return res.data.data;
  },

  getAward: async (tenderId: string): Promise<TenderAwardDto> => {
    const res = await backendClient.get<ApiResponseWrapper<TenderAwardDto>>(`/smartbid/tenders/${tenderId}/award`);
    return res.data.data;
  },

  downloadAwardSummaryPdf: async (tenderId: string): Promise<Blob> => {
    const res = await backendClient.get(`/smartbid/tenders/${tenderId}/award/summary-pdf`, { responseType: 'blob' });
    return res.data;
  },

  // Execution Promise Tracker
  listExecutionBaselines: async (): Promise<ExecutionPromiseTrackerDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<ExecutionPromiseTrackerDto[]>>('/smartbid/execution-baselines');
    return res.data.data;
  },

  getTrackerByProject: async (projectId: string): Promise<ExecutionPromiseTrackerDto> => {
    const res = await backendClient.get<ApiResponseWrapper<ExecutionPromiseTrackerDto>>(`/smartbid/projects/${projectId}/commitment-tracking`);
    return res.data.data;
  },

  recordDeviation: async (
    projectId: string,
    payload: {
      deviationType: DeviationType;
      promisedValue: string;
      actualValue: string;
      severity: DeviationSeverity;
      evidenceReference?: string;
      explanation: string;
    }
  ): Promise<ExecutionDeviationDto> => {
    const res = await backendClient.post<ApiResponseWrapper<ExecutionDeviationDto>>(`/smartbid/projects/${projectId}/deviations`, payload);
    return res.data.data;
  },

  investigateDeviation: async (
    deviationId: string,
    reviewStatus: string,
    pmInvestigationNotes: string
  ): Promise<ExecutionDeviationDto> => {
    const res = await backendClient.post<ApiResponseWrapper<ExecutionDeviationDto>>(`/smartbid/deviations/${deviationId}/investigate`, {
      reviewStatus,
      pmInvestigationNotes,
    });
    return res.data.data;
  },

  // Audit
  listAuditEvents: async (tenderId?: string): Promise<TenderAuditEventDto[]> => {
    const res = await backendClient.get<ApiResponseWrapper<TenderAuditEventDto[]>>('/smartbid/audit-events', {
      params: tenderId ? { tenderId } : undefined,
    });
    return res.data.data;
  },

  verifyAuditChain: async (tenderId: string): Promise<Record<string, unknown>> => {
    const res = await backendClient.get<ApiResponseWrapper<Record<string, unknown>>>(`/smartbid/tenders/${tenderId}/audit/verify`);
    return res.data.data;
  },
};
