export type MilestoneStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'PENDING_VERIFICATION'
  | 'VERIFICATION_FAILED'
  | 'ELIGIBLE_FOR_PAYMENT'
  | 'PAYMENT_REQUESTED'
  | 'PAYMENT_APPROVED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'ON_HOLD'
  | 'CANCELLED';

export type PaymentRequestStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_FINANCIAL_REVIEW'
  | 'CLARIFICATION_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'PAID'
  | 'CANCELLED';

export type PaymentAuthorizationStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'SETTLED'
  | 'FAILED'
  | 'CANCELLED';

export interface ProjectMilestoneDto {
  id: string;
  milestoneCode: string;
  projectId: string;
  projectName: string;
  agreementId: string;
  agreementCode: string;
  vendorId: string;
  vendorCode: string;
  vendorName: string;
  name: string;
  description?: string;
  sequenceNumber: number;
  milestoneType?: string;
  milestoneValue: number;
  currency: string;
  percentageOfContract?: number;
  plannedStartDate?: string;
  plannedEndDate?: string;
  actualCompletionDate?: string;
  status: MilestoneStatus;
  paymentPolicy: string;
  authorizedAmount: number;
  settledAmount: number;
  remainingBalance: number;
  eligibleForPayment: boolean;
  assignmentCount: number;
  assignments?: Array<{
    id: string;
    assignmentCode: string;
    title: string;
    workType?: string;
    zoneName?: string;
    status?: string;
    releaseStatus?: string;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface MilestoneEligibilityDto {
  milestoneId: string;
  milestoneCode: string;
  milestoneName: string;
  eligible: boolean;
  reason: string;
  blockingConditions: string[];
  checklist: Record<string, boolean>;
  milestoneValue: number;
  remainingPayableAmount: number;
  currency: string;
}

export interface VendorPaymentRequestDto {
  id: string;
  paymentRequestCode: string;
  projectId: string;
  projectName: string;
  agreementId: string;
  agreementCode: string;
  milestoneId: string;
  milestoneCode: string;
  milestoneName: string;
  vendorId: string;
  vendorCode: string;
  vendorName: string;
  invoiceNumber: string;
  invoiceDate: string;
  requestedAmount: number;
  currency: string;
  description?: string;
  status: PaymentRequestStatus;
  submittedAt?: string;
  financeReviewerId?: string;
  financeReviewerName?: string;
  decisionReason?: string;
}

export interface PaymentAuthorizationDto {
  id: string;
  paymentCode: string;
  paymentRequestId: string;
  paymentRequestCode: string;
  projectId: string;
  projectName: string;
  milestoneId: string;
  milestoneCode: string;
  milestoneName: string;
  vendorId: string;
  vendorName: string;
  authorizedAmount: number;
  currency: string;
  authorizationReference: string;
  status: PaymentAuthorizationStatus;
  simulationDisclaimer?: string;
  authorizedByName?: string;
  authorizedAt?: string;
  settledAt?: string;
}
