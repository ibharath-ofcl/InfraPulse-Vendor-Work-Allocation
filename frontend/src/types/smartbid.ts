export type TenderStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'OPEN_FOR_BIDDING'
  | 'BID_CLOSED'
  | 'UNDER_EVALUATION'
  | 'AWARDED'
  | 'CANCELLED'
  | 'SUSPENDED'
  | 'NO_VALID_BIDS'
  | 'COMPLETED';

export type InfrastructureCategory =
  | 'ROAD_CONSTRUCTION'
  | 'ROAD_RESURFACING'
  | 'TRENCHING'
  | 'DRAINAGE_CONSTRUCTION'
  | 'WATER_PIPELINE_INSTALLATION'
  | 'BRIDGE_CONSTRUCTION'
  | 'PUBLIC_BUILDING_CONSTRUCTION'
  | 'ELECTRICAL_INFRASTRUCTURE'
  | 'UNDERGROUND_UTILITY_WORK'
  | 'OTHER';

export type EvaluationPolicyType =
  | 'QCBS'
  | 'L1_LOWEST_COST'
  | 'TECHNICAL_THRESHOLD_L1'
  | 'CUSTOM_WEIGHTED';

export type BidStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_TECHNICAL_EVALUATION'
  | 'TECHNICALLY_QUALIFIED'
  | 'TECHNICALLY_NON_QUALIFIED'
  | 'FINANCIAL_EVALUATION'
  | 'SHORTLISTED'
  | 'AWARDED'
  | 'NOT_AWARDED'
  | 'WITHDRAWN'
  | 'CLARIFICATION_REQUIRED'
  | 'REJECTED_WITH_REASON';

export type EnvelopeType = 'TECHNICAL' | 'FINANCIAL';
export type ClarificationStatus = 'SUBMITTED' | 'ANSWERED_PUBLIC' | 'ANSWERED_PRIVATE' | 'REJECTED';
export type ValidationResultStatus = 'PASS' | 'WARNING' | 'FAIL' | 'REQUIRES_REVIEW' | 'NOT_APPLICABLE';
export type ValidationSeverity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AnomalyReviewStatus = 'DETECTED' | 'UNDER_REVIEW' | 'EXPLAINED' | 'UNRESOLVED' | 'CLOSED';
export type CommitteeRole = 'TECHNICAL_EVALUATOR' | 'FINANCIAL_EVALUATOR' | 'PROCUREMENT_OFFICER' | 'CHAIRPERSON' | 'APPROVING_AUTHORITY';
export type EvaluationDecision = 'UNDER_REVIEW' | 'QUALIFIED' | 'NOT_QUALIFIED' | 'CLARIFICATION_REQUIRED' | 'SHORTLISTED' | 'RECOMMENDED';
export type AwardDecisionStatus = 'RECOMMENDED' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'CLARIFICATION_REQUESTED';
export type DeviationType = 'WORKER_SHORTAGE' | 'EQUIPMENT_SHORTAGE' | 'MILESTONE_DELAY' | 'QUALITY_REJECTION_RATE' | 'SCHEDULE_SLIPPAGE' | 'COST_VARIANCE';
export type DeviationSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface BoqItemDto {
  id: string;
  itemNumber: string;
  description: string;
  category: string;
  unit: string;
  requiredQuantity: number;
  specificationReference?: string | null;
  estimatedUnitPrice?: number | null;
  estimatedTotalPrice?: number | null;
  estimateVisible: boolean;
  mandatory: boolean;
  sortOrder: number;
}

export interface EligibilityCriterionDto {
  id: string;
  criterionName: string;
  description?: string | null;
  criterionType: string;
  mandatory: boolean;
  validationRule: string;
  minimumRequirement?: string | null;
}

export interface ResourceRequirementDto {
  id: string;
  resourceCategory: string;
  resourceType: string;
  minimumQuantity: number;
  unit: string;
  requiredDeploymentStart?: string | null;
  requiredDeploymentEnd?: string | null;
  mandatory: boolean;
  notes?: string | null;
}

export interface EvaluationCriterionDto {
  id: string;
  criterionName: string;
  criterionCategory: string;
  weight: number;
  scoringMethod: string;
  minimumScore: number;
  mandatory: boolean;
  requiredEvidence?: string | null;
  criteriaVersion: number;
}

export interface TenderDocumentDto {
  id: string;
  documentType: string;
  fileName: string;
  contentType?: string | null;
  fileSizeBytes: number;
  fileHash: string;
  uploadedByName?: string | null;
  version: number;
  createdAt: string;
}

export interface TenderClarificationDto {
  id: string;
  tenderId: string;
  contractorId?: string | null;
  contractorName?: string | null;
  boqItemRef?: string | null;
  category: string;
  question: string;
  response?: string | null;
  visibility: string;
  status: ClarificationStatus;
  rejectionReason?: string | null;
  respondedByName?: string | null;
  createdAt: string;
  respondedAt?: string | null;
}

export interface TenderAddendumDto {
  id: string;
  version: number;
  title: string;
  description: string;
  updatedDeadline?: string | null;
  documentReference?: string | null;
  requiresAcknowledgement: boolean;
  publishedByName?: string | null;
  publishedAt: string;
}

export interface EligibilityPreviewDto {
  contractorId: string;
  contractorName: string;
  status: string;
  passedChecks: string[];
  missingItems: string[];
  disqualifyingReasons: string[];
}

export interface TenderSummaryDto {
  id: string;
  tenderNumber: string;
  title: string;
  projectName: string;
  projectId?: string | null;
  departmentName: string;
  category: InfrastructureCategory;
  location: string;
  state: string;
  district: string;
  pinCode: string;
  estimatedBudget?: number | null;
  budgetPublic: boolean;
  currency: string;
  expectedDurationDays: number;
  publicationDate?: string | null;
  submissionDeadline: string;
  evaluationPolicyType: EvaluationPolicyType;
  status: TenderStatus;
  publishedVersion: number;
  financialEnvelopeOpened: boolean;
  demo: boolean;
  bidCount: number;
  boqItemCount: number;
  eligibilityPreviewStatus?: string | null;
  eligibilityReasons: string[];
  createdAt: string;
}

export interface TenderDetailDto {
  id: string;
  tenderNumber: string;
  title: string;
  projectName: string;
  description?: string | null;
  projectId?: string | null;
  projectCode?: string | null;
  departmentName: string;
  category: InfrastructureCategory;
  location: string;
  state: string;
  district: string;
  pinCode: string;
  workZoneSummary?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  projectGeometryReference?: string | null;
  estimatedBudget?: number | null;
  budgetPublic: boolean;
  currency: string;
  expectedDurationDays: number;
  publicationDate?: string | null;
  bidOpeningDate?: string | null;
  submissionDeadline: string;
  technicalOpeningDate?: string | null;
  financialOpeningDate?: string | null;
  expectedAwardDate?: string | null;
  projectStartDate?: string | null;
  scopeOfWork?: string | null;
  engineeringSpecifications?: string | null;
  technicalRequirements?: string | null;
  qualityStandards?: string | null;
  materialSpecifications?: string | null;
  workZoneRequirements?: string | null;
  safetyRequirements?: string | null;
  environmentalRequirements?: string | null;
  inspectionRequirements?: string | null;
  completionConditions?: string | null;
  requiredCertifications?: string | null;
  evaluationPolicyType: EvaluationPolicyType;
  minTechnicalQualifyingScore: number;
  status: TenderStatus;
  publishedVersion: number;
  boqLocked: boolean;
  financialEnvelopeOpened: boolean;
  financialOpenedAt?: string | null;
  publicationSnapshotHash?: string | null;
  demo: boolean;
  statusReason?: string | null;
  createdByName?: string | null;
  publishedByName?: string | null;
  createdAt: string;
  updatedAt: string;
  boqItems: BoqItemDto[];
  eligibilityCriteria: EligibilityCriterionDto[];
  resourceRequirements: ResourceRequirementDto[];
  evaluationCriteria: EvaluationCriterionDto[];
  documents: TenderDocumentDto[];
  clarifications: TenderClarificationDto[];
  addenda: TenderAddendumDto[];
  contractorEligibility?: EligibilityPreviewDto | null;
}

export interface TechnicalProposalDto {
  representativeName?: string | null;
  representativeContact?: string | null;
  methodology?: string | null;
  workBreakdown?: string | null;
  executionPlan?: string | null;
  qualityPlan?: string | null;
  safetyPlan?: string | null;
  environmentalPlan?: string | null;
  relevantExperienceYears: number;
  similarProjectsCount: number;
  similarProjectsSummary?: string | null;
  certificationsSummary?: string | null;
  proposedDurationDays: number;
  proposedStartDate?: string | null;
  proposedEndDate?: string | null;
  milestonesJson?: string | null;
  phasesJson?: string | null;
}

export interface BidBoqItemDto {
  id: string;
  tenderBoqItemId: string;
  itemNumber: string;
  description: string;
  unit: string;
  requiredQuantity: number;
  estimatedUnitPrice?: number | null;
  quotedUnitPrice: number;
  quotedQuantity: number;
  quotedTotal: number;
  varianceFromEstimatePct?: number | null;
  notes?: string | null;
}

export interface FinancialProposalDto {
  boqSubtotal: number;
  labourCost: number;
  materialCost: number;
  equipmentCost: number;
  transportationCost: number;
  otherPermittedCosts: number;
  contingencyAmount: number;
  taxPercentage: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  financialDeclarations?: string | null;
  financialSnapshotHash?: string | null;
  boqItems: BidBoqItemDto[];
}

export interface ResourceCommitmentDto {
  id: string;
  resourceCategory: string;
  resourceType: string;
  resourceReference?: string | null;
  equipmentAssetId?: string | null;
  equipmentCode?: string | null;
  proposedQuantity: number;
  unit?: string | null;
  deploymentStart?: string | null;
  deploymentEnd?: string | null;
  verificationStatus: string;
  ownershipOrAvailabilityNote?: string | null;
}

export interface BidDocumentDto {
  id: string;
  envelopeType: EnvelopeType;
  documentType: string;
  fileName: string;
  contentType?: string | null;
  fileSizeBytes: number;
  fileHash: string;
  createdAt: string;
}

export interface BidValidationResultDto {
  id: string;
  validationCode: string;
  category: string;
  severity: ValidationSeverity;
  status: ValidationResultStatus;
  ruleName: string;
  explanation: string;
  evidenceReference?: string | null;
  recommendedAction?: string | null;
  createdAt: string;
}

export interface ContractorBidDto {
  id: string;
  bidNumber: string;
  tenderId: string;
  tenderNumber: string;
  tenderTitle: string;
  contractorId: string;
  contractorName: string;
  contractorCode: string;
  status: BidStatus;
  submissionVersion: number;
  tenderVersionAcknowledged?: number | null;
  declarationAccepted: boolean;
  financialEnvelopeAccessible: boolean;
  financialAccessRestrictionReason?: string | null;
  submittedAt?: string | null;
  withdrawnReason?: string | null;
  withdrawnAt?: string | null;
  snapshotReference?: string | null;
  snapshotHash?: string | null;
  weightedTotalScore?: number | null;
  technicalTotalScore?: number | null;
  financialScore?: number | null;
  demo: boolean;
  technicalProposal?: TechnicalProposalDto | null;
  financialProposal?: FinancialProposalDto | null;
  resourceCommitments: ResourceCommitmentDto[];
  documents: BidDocumentDto[];
  validationResults: BidValidationResultDto[];
}

export interface ExplainableCriterionDto {
  criterionId: string;
  criterionName: string;
  criterionCategory: string;
  weight: number;
  scoringMethod: string;
  calculatedScore: number;
  evaluatorScore: number;
  weightedContribution: number;
  explanation: string;
  evidenceReference?: string | null;
  missingEvidence?: string | null;
}

export interface BidComparisonRowDto {
  bidId: string;
  bidNumber: string;
  contractorId: string;
  contractorName: string;
  status: BidStatus;
  quotedTotalAmount?: number | null;
  estimateVariancePct?: number | null;
  financialVisible: boolean;
  financialRedactionReason?: string | null;
  proposedDurationDays?: number | null;
  technicalScore?: number | null;
  financialScore?: number | null;
  weightedTotalScore?: number | null;
  resourceAdequacyStatus: string;
  validationFailCount: number;
  validationWarningCount: number;
  anomalyCount: number;
  resourceConflictCount: number;
  relevantExperienceYears: number;
  historicalCompletedProjects: number;
  rankingBasisNote: string;
  criteriaBreakdown: ExplainableCriterionDto[];
}

export interface BidAnomalyDto {
  id: string;
  anomalyCode: string;
  bidId: string;
  bidNumber: string;
  contractorName: string;
  anomalyType: string;
  severity: ValidationSeverity;
  observedValue?: string | null;
  baselineValue?: string | null;
  deviationPercentage?: number | null;
  explanation: string;
  evidenceReference?: string | null;
  reviewStatus: AnomalyReviewStatus;
  officerRemarks?: string | null;
  contractorExplanation?: string | null;
  createdAt: string;
}

export interface BidInsightItemDto {
  bidId: string;
  bidNumber: string;
  contractorName: string;
  summary: string;
  strengthsCited: string[];
  gapsOrWarningsCited: string[];
  sourceReferences: string[];
}

export interface AiInsightsReportDto {
  source: string;
  providerNote: string;
  manualReviewRequired: boolean;
  evidenceGroundedFindings: string[];
  perBidInsights: BidInsightItemDto[];
}

export interface BidIntelligenceSummaryDto {
  tenderId: string;
  tenderNumber: string;
  tenderTitle: string;
  evaluationPolicyType: EvaluationPolicyType;
  estimatedBudget?: number | null;
  financialOpened: boolean;
  scoringMethodologyNote: string;
  bidComparisons: BidComparisonRowDto[];
  anomalies: BidAnomalyDto[];
  aiInsights: AiInsightsReportDto;
}

export interface ResourceAdequacyItemDto {
  resourceCategory: string;
  resourceType: string;
  requiredMinimum: number;
  proposedQuantity: number;
  verifiedAvailableQuantity: number;
  unit: string;
  adequacyStatus: string;
  explanation: string;
}

export interface ResourceConflictDto {
  id: string;
  bidId: string;
  bidNumber: string;
  contractorName: string;
  resourceReference: string;
  resourceCategory: string;
  conflictingProjectId?: string | null;
  conflictingBidId?: string | null;
  conflictingReferenceLabel?: string | null;
  conflictStart?: string | null;
  conflictEnd?: string | null;
  severity: ValidationSeverity;
  status: string;
  explanation: string;
}

export interface VendorEquipmentAssetDto {
  id: string;
  vendorId: string;
  equipmentCode: string;
  equipmentName: string;
  equipmentCategory: string;
  registrationOrSerial?: string | null;
  ownershipType: 'OWNED' | 'LEASED';
  ownershipVerified: boolean;
  verificationDocumentRef?: string | null;
  availabilityStatus: 'AVAILABLE' | 'COMMITTED' | 'IN_MAINTENANCE' | 'RETIRED';
  currentProjectId?: string | null;
  currentProjectName?: string | null;
  committedFrom?: string | null;
  committedUntil?: string | null;
}

export interface ResourceRealityReportDto {
  bidId: string;
  bidNumber: string;
  contractorId: string;
  contractorName: string;
  overallStatus: string;
  satisfiesMinimumRequirements: boolean;
  verifiedApprovedWorkersCount: number;
  assignedWorkersOverlapCount: number;
  availableVerifiedWorkersCount: number;
  verifiedOwnedOrLeasedEquipmentCount: number;
  adequacyBreakdown: ResourceAdequacyItemDto[];
  conflicts: ResourceConflictDto[];
  equipmentAssets: VendorEquipmentAssetDto[];
  privacyNotice: string;
}

export interface HistoricalProjectRecordDto {
  projectId: string;
  projectCode: string;
  projectName: string;
  projectStatus: string;
  assignmentsTotal: number;
  assignmentsCompleted: number;
  reworkCount: number;
  latestQualityScore?: number | null;
}

export interface ContractorReputationDto {
  contractorId: string;
  contractorCode: string;
  companyName: string;
  vendorStatus: string;
  historyAvailabilityStatus: string;
  totalAssociatedProjects: number;
  totalWorkAssignments: number;
  completedAssignments: number;
  onTimeCompletionRatePct?: number | null;
  completedQualityAssessments: number;
  passedQualityAssessments: number;
  averageQualityScorePct?: number | null;
  totalCorrectiveActions: number;
  openCorrectiveActions: number;
  recordedWorkerIncidents: number;
  verifiedApprovedWorkers: number;
  verifiedEquipmentAssets: number;
  supportingProjectRecords: HistoricalProjectRecordDto[];
  explainableSummary: string;
}

export interface CommitteeMemberDto {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  committeeRole: CommitteeRole;
  conflictOfInterestDeclared: boolean;
  coiDeclarationNotes?: string | null;
  coiDeclaredAt?: string | null;
  assignedAt: string;
}

export interface BidEvaluationDto {
  id: string;
  bidId: string;
  evaluationStage: EnvelopeType;
  evaluatorId: string;
  evaluatorName: string;
  evaluatorRole: string;
  totalScore: number;
  decision: EvaluationDecision;
  remarks?: string | null;
  overrideApplied: boolean;
  overrideReason?: string | null;
  evaluatedAt: string;
  criterionScores: ExplainableCriterionDto[];
}

export interface TenderAwardDto {
  id: string;
  awardNumber: string;
  tenderId: string;
  tenderNumber: string;
  tenderTitle: string;
  winningBidId: string;
  winningBidNumber: string;
  recommendedBidId?: string | null;
  contractorId: string;
  contractorName: string;
  approvedAmount: number;
  currency: string;
  approvingAuthorityId?: string | null;
  approvingAuthorityName?: string | null;
  differsFromRecommendation: boolean;
  justification: string;
  status: AwardDecisionStatus;
  recommendedAt: string;
  awardedAt?: string | null;
  executionBaselineId?: string | null;
  linkedProjectId?: string | null;
  linkedAgreementId?: string | null;
}

export interface ExecutionDeviationDto {
  id: string;
  deviationCode: string;
  projectId: string;
  baselineId: string;
  deviationType: DeviationType;
  promisedValue: string;
  actualValue: string;
  variancePct?: number | null;
  severity: DeviationSeverity;
  evidenceReference?: string | null;
  explanation: string;
  reviewStatus: string;
  pmInvestigationNotes?: string | null;
  reviewedByName?: string | null;
  recordedAt: string;
}

export interface ExecutionPromiseTrackerDto {
  baselineId: string;
  awardId: string;
  awardNumber: string;
  tenderId: string;
  tenderNumber: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  contractorId: string;
  contractorName: string;
  vendorAgreementId?: string | null;
  vendorAgreementCode?: string | null;
  promisedAmount: number;
  contractAgreementValue: number;
  promisedDurationDays: number;
  actualElapsedDays: number;
  promisedWorkers: number;
  actualVerifiedAssignedWorkers: number;
  promisedEngineers: number;
  promisedSupervisors: number;
  promisedExcavators: number;
  actualCommittedExcavators: number;
  promisedEquipmentTotal: number;
  actualCommittedEquipmentTotal: number;
  promisedMilestones: number;
  actualProjectMilestones: number;
  completedProjectMilestones: number;
  totalQualityAssessments: number;
  passedQualityAssessments: number;
  openCorrectiveActions: number;
  deviations: ExecutionDeviationDto[];
  approvedAt: string;
}

export interface ChartPointDto {
  label: string;
  value: number;
  category: string;
}

export interface SmartBidDashboardOverviewDto {
  totalTenders: number;
  draftTenders: number;
  openTenders: number;
  closedTenders: number;
  underEvaluationTenders: number;
  awardedTenders: number;
  totalSubmittedBids: number;
  averageBidsPerTender: number;
  totalAwardedContractValue: number;
  pendingTechnicalEvaluations: number;
  resourceConflictsCount: number;
  openClarificationsCount: number;
  openAnomaliesCount: number;
  activeBaselinesCount: number;
  openDeviationsCount: number;
  recentActivity: Array<Record<string, unknown>>;
  procurementInsights: string[];
}

export interface SmartBidAnalyticsDto {
  tenderStatusDistribution: ChartPointDto[];
  bidsOverTime: ChartPointDto[];
  contractorParticipation: ChartPointDto[];
  priceComparison: Array<Record<string, unknown>>;
  technicalQualificationDistribution: ChartPointDto[];
  resourceAvailabilitySummary: ChartPointDto[];
  tenderAwardDistribution: ChartPointDto[];
  plannedVsActualExecution: Array<Record<string, unknown>>;
}

export interface TenderAuditEventDto {
  id: string;
  tenderId: string;
  bidId?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  eventData: string;
  previousHash: string;
  currentHash: string;
  sequenceNumber: number;
  createdAt: string;
}
