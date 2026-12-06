export type WorkerStatus =
  | 'REGISTERED'
  | 'PENDING_REVIEW'
  | 'UNDER_VERIFICATION'
  | 'APPROVED'
  | 'ASSIGNED'
  | 'ACTIVE_ON_SITE'
  | 'COMPLETED'
  | 'REQUIRES_CORRECTION'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'INACTIVE'
  | 'EXPIRED';

export type DocumentType =
  | 'PHOTO_ID'
  | 'GOVT_ID_OFFLINE_VERIFY'
  | 'SKILL_CERTIFICATE'
  | 'SAFETY_TRAINING_RECORD'
  | 'MEDICAL_FITNESS';

export type DocumentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REQUIRES_CORRECTION';

export type VerificationMethod =
  | 'OFFLINE_UIDAI_XML_CONSENT'
  | 'MANUAL_REVIEW'
  | 'VOTER_ID'
  | 'PASSPORT'
  | 'DRIVING_LICENSE'
  | 'POLICE_CLEARANCE_CERT'
  | 'PAN_TAX_VERIFICATION';

export type VerificationStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'IN_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'REQUIRES_RESUBMISSION'
  | 'REQUIRES_CORRECTION'
  | 'UNAVAILABLE';

export type CertificationType =
  | 'GENERAL_CONSTRUCTION_SAFETY'
  | 'ELECTRICAL_SAFETY'
  | 'EXCAVATION_SAFETY'
  | 'ROADWORK_SAFETY'
  | 'PPE_TRAINING'
  | 'WORKING_AT_HEIGHT'
  | 'CONFINED_SPACE'
  | 'FIRST_AID'
  | 'HEAVY_EQUIPMENT_OPERATION';

export type CertificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';

export type ApprovalDecision = 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED';

export type AssignmentStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'SUSPENDED';

export type SiteAccessStatus = 'ALLOW_ENTRY' | 'BLOCK_ENTRY';

export type SiteBlockingReason =
  | 'WORKER_NOT_APPROVED'
  | 'WORKER_SUSPENDED'
  | 'INVALID_OR_REVOKED_QR'
  | 'NO_ACTIVE_ASSIGNMENT'
  | 'WRONG_PROJECT'
  | 'WRONG_WORK_ZONE'
  | 'CERTIFICATION_EXPIRED'
  | 'ASSIGNMENT_EXPIRED'
  | 'VENDOR_INACTIVE'
  | 'ALREADY_CHECKED_IN'
  | 'ACCESS_POLICY_VIOLATION';

export type IncidentType =
  | 'SAFETY_VIOLATION'
  | 'MISSING_PPE'
  | 'UNAUTHORIZED_ACCESS'
  | 'EQUIPMENT_MISUSE'
  | 'ACCIDENT'
  | 'NEAR_MISS'
  | 'CERTIFICATION_BREACH'
  | 'MISSING_WORKER'
  | 'EMERGENCY_EVACUATION'
  | 'EXPIRED_CERTIFICATION';

export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type IncidentStatus =
  | 'REPORTED'
  | 'ACKNOWLEDGED'
  | 'UNDER_INVESTIGATION'
  | 'ACTION_REQUIRED'
  | 'RESOLVED'
  | 'CLOSED';

export type SuspensionStatus = 'ACTIVE' | 'LIFTED';

export interface WorkerSummaryResponse {
  id: string;
  workerCode: string;
  fullName: string;
  photoReference?: string;
  mobileNumber: string;
  email?: string;
  dateOfBirth?: string;
  jobRole: string;
  currentStatus: WorkerStatus;
  vendorId?: string;
  vendorName: string;
  vendorCode?: string;
  activeProjectId?: string;
  activeProjectName?: string;
  activeWorkZoneId?: string;
  activeWorkZoneName?: string;
  activeCertificationsCount: number;
  expiredCertificationsCount: number;
  identityVerificationStatus?: VerificationStatus | null;
  safetyTrainingStatus?: string;
  documentsCount?: number;
  pendingDocumentsCount?: number;
  isCurrentlyOnSite: boolean;
  isSuspended: boolean;
  createdAt: string;
}

export interface WorkerConsentDto {
  id: string;
  consentType: string;
  purpose: string;
  consentVersion: string;
  grantedAt: string;
  recordedByName: string;
}

export interface WorkerApprovalDto {
  id: string;
  reviewerName: string;
  decision: ApprovalDecision;
  reason: string;
  decidedAt: string;
}

export interface WorkerDocumentDto {
  id: string;
  documentType: DocumentType;
  secureStorageReference: string;
  originalFilename: string;
  contentType: string;
  fileSize: number;
  documentStatus: DocumentStatus;
  reviewNotes?: string;
  uploadedAt: string;
  uploadedByName: string;
}

export interface WorkerCertificationDto {
  id: string;
  certificationType: CertificationType;
  issuingAuthority: string;
  certificateNumber?: string;
  issueDate: string;
  expiryDate?: string;
  verificationStatus: CertificationStatus;
  documentReference?: string;
  isExpired: boolean;
  verifiedAt?: string;
  verifiedByName?: string;
}

export interface WorkerVerificationDto {
  id: string;
  verificationMethod: VerificationMethod;
  verificationReference?: string;
  verificationStatus: VerificationStatus;
  purposeExplanation?: string;
  expiryDate?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  reviewNotes?: string;
  createdAt: string;
}

export interface WorkerAssignmentDto {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  workZoneId: string;
  workZoneCode: string;
  workZoneName: string;
  vendorId: string;
  vendorName: string;
  startDate: string;
  endDate: string;
  assignmentStatus: AssignmentStatus;
  requiredRole?: string;
  assignedByName: string;
  createdAt: string;
}

export interface WorkerSiteAccessDto {
  id: string;
  workerId: string;
  workerCode: string;
  workerName: string;
  workerRole: string;
  vendorName: string;
  projectId?: string;
  projectCode?: string;
  projectName?: string;
  workZoneId?: string;
  workZoneName?: string;
  entryTime: string;
  exitTime?: string;
  accessStatus: SiteAccessStatus;
  actionType?: string;
  blockingReason?: string;
  recordingOfficerName?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  locationSource?: string;
  isCurrentlyOnSite: boolean;
}

export interface WorkerIncidentDto {
  id: string;
  incidentReference: string;
  projectId?: string;
  projectCode?: string;
  projectName?: string;
  workZoneId?: string;
  workZoneName?: string;
  workerId?: string;
  workerCode?: string;
  workerName?: string;
  incidentType: IncidentType;
  severity: IncidentSeverity;
  description: string;
  immediateActionTaken?: string;
  evidenceReference?: string;
  involvedWorkerIds?: string;
  incidentStatus: IncidentStatus;
  reportedByName: string;
  assignedInvestigatorName?: string;
  resolution?: string;
  reportedAt: string;
  resolvedAt?: string;
}

export interface WorkerSuspensionDto {
  id: string;
  reason: string;
  imposedByName: string;
  startTime: string;
  reviewDate?: string;
  endTime?: string;
  suspensionStatus: SuspensionStatus;
  resolutionNotes?: string;
  isActive: boolean;
}

export interface WorkerQrBadgeResponse {
  credentialId: string;
  workerId: string;
  workerCode: string;
  fullName: string;
  jobRole: string;
  photoReference?: string;
  vendorName: string;
  vendorCode?: string;
  activeProjectName?: string;
  activeWorkZoneName?: string;
  tokenHash: string;
  opaqueToken: string;
  credentialStatus: string;
  issuedAt: string;
  expiresAt: string;
  isValid: boolean;
}

export interface WorkerDetailResponse {
  id: string;
  workerCode: string;
  fullName: string;
  photoReference?: string;
  mobileNumber: string;
  email?: string;
  dateOfBirth?: string;
  jobRole: string;
  skillsExperience?: string;
  addressSummary?: string;
  experienceYears?: number;
  qualifications?: string;
  safetyTrainingDetails?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  currentStatus: WorkerStatus;
  identityVerificationStatus?: VerificationStatus | null;
  vendorId?: string;
  vendorName: string;
  vendorCode?: string;
  activeProjectId?: string;
  activeProjectName?: string;
  activeWorkZoneId?: string;
  activeWorkZoneName?: string;
  isCurrentlyOnSite: boolean;
  isSuspended: boolean;
  archived?: boolean;
  consents?: WorkerConsentDto[];
  documents: WorkerDocumentDto[];
  verifications: WorkerVerificationDto[];
  certifications: WorkerCertificationDto[];
  approvals?: WorkerApprovalDto[];
  assignments: WorkerAssignmentDto[];
  recentSiteAccess: WorkerSiteAccessDto[];
  incidents: WorkerIncidentDto[];
  suspensions: WorkerSuspensionDto[];
  qrBadge?: WorkerQrBadgeResponse;
  createdAt: string;
  updatedAt: string;
}

export interface SiteAccessScanResult {
  allowed: boolean;
  accessStatus: SiteAccessStatus;
  blockingReason?: SiteBlockingReason;
  humanReadableReason: string;
  siteAccessId?: string;
  workerId?: string;
  workerCode: string;
  fullName: string;
  jobRole: string;
  vendorName: string;
  projectId?: string;
  projectName?: string;
  workZoneId?: string;
  workZoneName?: string;
  photoReference?: string;
  timestamp: string;
}

export interface EmergencyHeadcountResponse {
  totalCheckedIn: number;
  workersByProject: Record<string, number>;
  workersByWorkZone: Record<string, number>;
  workersByVendor: Record<string, number>;
  activePersonnel: WorkerSiteAccessDto[];
  generatedAt: string;
}

export interface WorkforceAnalyticsResponse {
  totalRegisteredWorkers: number;
  approvedWorkers: number;
  pendingVerification: number;
  underVerification: number;
  rejectedWorkers: number;
  suspendedWorkers: number;
  activeOnSiteWorkers: number;
  activeAssignmentsCount: number;
  certificationComplianceRate: number;
  expiredCertificationsCount: number;
  expiringWithin30DaysCertificationsCount: number;
  openSafetyIncidents: number;
  totalSafetyIncidents: number;
  workersByStatus: Record<string, number>;
  workersByVendor: Record<string, number>;
  workersByProject: Record<string, number>;
  dailyAttendanceTrend: { date: string; count: number }[];
}

export interface WorkerNotificationDto {
  id: string;
  notificationType: string;
  message: string;
  referenceType?: string;
  referenceId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface WorkerTrustPolicyDto {
  id: string;
  policyKey: string;
  requireInformedConsent: boolean;
  requireIdentityVerification: boolean;
  allowAadhaarOffline: boolean;
  allowPanTaxOnly: boolean;
  requireValidSafetyTraining: boolean;
  enforceStrictQrOnly: boolean;
  qrValidityDays: number;
  qrRotationDays: number;
  maxDocumentSizeMb: number;
  updatedByName?: string;
  updatedAt?: string;
}

export interface WorkerAuditEventDto {
  id: string;
  actorId?: string;
  eventType: string;
  entityType: string;
  entityId: string;
  summary: string;
  reason?: string;
  createdAt: string;
}

export interface FinanceWorkforceRecordDto {
  workerId: string;
  workerCode: string;
  fullName: string;
  jobRole: string;
  currentStatus: WorkerStatus;
  vendorId: string;
  vendorCode?: string;
  vendorName: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  workZoneName: string;
  assignmentStatus: AssignmentStatus;
  assignmentStartDate: string;
  assignmentEndDate: string;
  verifiedAttendanceSessions: number;
  latestPaymentRequestCode: string;
  latestPaymentStatus: string;
}

export interface RegisterWorkerPayload {
  fullName: string;
  mobileNumber: string;
  email?: string;
  dateOfBirth?: string;
  jobRole: string;
  skillsExperience?: string;
  addressSummary?: string;
  experienceYears?: number;
  qualifications?: string;
  safetyTrainingDetails?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  vendorId?: string;
  consentGranted: boolean;
  verificationMethod?: VerificationMethod;
  verificationReference?: string;
}

export interface UpdateWorkerPayload {
  fullName: string;
  mobileNumber: string;
  email?: string;
  dateOfBirth?: string;
  jobRole?: string;
  skillsExperience?: string;
  addressSummary?: string;
  experienceYears?: number;
  qualifications?: string;
  safetyTrainingDetails?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export interface SubmitVerificationPayload {
  verificationMethod: VerificationMethod;
  verificationReference: string;
  purposeExplanation?: string;
  consentGranted: boolean;
  expiryDate?: string;
}

export interface AddCertificationPayload {
  certificationType: CertificationType;
  issuingAuthority: string;
  certificateNumber?: string;
  issueDate: string;
  expiryDate?: string;
  documentReference?: string;
}

export interface WorkerApprovalPayload {
  decision: ApprovalDecision;
  reason: string;
}

export interface AssignWorkerPayload {
  projectId: string;
  workZoneId: string;
  startDate: string;
  endDate: string;
  requiredRole?: string;
}

export interface SiteCheckInPayload {
  tokenOrWorkerCode: string;
  projectId: string;
  workZoneId?: string;
  deviceReference?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  locationSource?: 'DEVICE_REPORTED' | 'INDEPENDENTLY_VERIFIED' | 'NOT_PROVIDED';
}

export interface ReportIncidentPayload {
  projectId?: string;
  workZoneId?: string;
  workerId?: string;
  incidentType: IncidentType;
  severity: IncidentSeverity;
  description: string;
  immediateActionTaken?: string;
  evidenceReference?: string;
  involvedWorkerIds?: string;
}

export interface ResolveIncidentPayload {
  resolution: string;
  incidentStatus: IncidentStatus;
}

export interface SuspendWorkerPayload {
  reason: string;
  reviewDate?: string;
}

export interface ReactivateWorkerPayload {
  resolutionNotes: string;
}
