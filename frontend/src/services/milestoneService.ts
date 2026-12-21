import { backendClient } from './api';
import {
  ProjectMilestoneDto,
  VendorPaymentRequestDto,
  MilestoneEligibilityDto,
  PaymentAuthorizationDto,
} from '../types/finance';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface MilestonePageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export const milestoneService = {
  listMilestones: async (params?: {
    projectId?: string;
    page?: number;
    size?: number;
    sort?: string;
  }): Promise<MilestonePageResponse<ProjectMilestoneDto>> => {
    const query: Record<string, unknown> = {
      page: params?.page ?? 0,
      size: params?.size ?? 50,
      sort: params?.sort ?? 'sequenceNumber,asc',
    };
    if (params?.projectId && params.projectId !== 'ALL') {
      query.projectId = params.projectId;
    }
    const response = await backendClient.get<ApiResponse<MilestonePageResponse<ProjectMilestoneDto>>>(
      '/v1/milestones',
      { params: query }
    );
    return response.data.data;
  },

  getVendorMyMilestones: async (): Promise<ProjectMilestoneDto[]> => {
    const response = await backendClient.get<ApiResponse<ProjectMilestoneDto[]>>('/v1/milestones/vendor/me');
    return response.data.data;
  },

  evaluateEligibility: async (milestoneId: string): Promise<MilestoneEligibilityDto> => {
    const response = await backendClient.post<ApiResponse<MilestoneEligibilityDto>>(
      `/v1/milestones/${milestoneId}/evaluate-eligibility`
    );
    return response.data.data;
  },

  listPaymentRequests: async (params?: {
    projectId?: string;
    page?: number;
    size?: number;
  }): Promise<MilestonePageResponse<VendorPaymentRequestDto>> => {
    const query: Record<string, unknown> = {
      page: params?.page ?? 0,
      size: params?.size ?? 50,
    };
    if (params?.projectId && params.projectId !== 'ALL') {
      query.projectId = params.projectId;
    }
    const response = await backendClient.get<ApiResponse<MilestonePageResponse<VendorPaymentRequestDto>>>(
      '/v1/payment-requests',
      { params: query }
    );
    return response.data.data;
  },

  getVendorMyPaymentRequests: async (params?: {
    page?: number;
    size?: number;
  }): Promise<MilestonePageResponse<VendorPaymentRequestDto>> => {
    const query: Record<string, unknown> = {
      page: params?.page ?? 0,
      size: params?.size ?? 50,
    };
    const response = await backendClient.get<ApiResponse<MilestonePageResponse<VendorPaymentRequestDto>>>(
      '/v1/payment-requests/vendor/me',
      { params: query }
    );
    return response.data.data;
  },

  submitPaymentRequest: async (
    milestoneId: string,
    payload: {
      invoiceNumber: string;
      invoiceDate: string;
      requestedAmount: number;
      currency: string;
      notes?: string;
    }
  ): Promise<VendorPaymentRequestDto> => {
    const response = await backendClient.post<ApiResponse<VendorPaymentRequestDto>>(
      `/v1/payment-requests/milestone/${milestoneId}`,
      payload
    );
    return response.data.data;
  },

  verifyInvoice: async (
    requestId: string,
    verificationStatus: 'PASSED' | 'FAILED',
    verificationReason?: string
  ): Promise<VendorPaymentRequestDto> => {
    const response = await backendClient.post<ApiResponse<VendorPaymentRequestDto>>(
      `/v1/finance/payment-requests/${requestId}/verify-invoice`,
      { verificationStatus, verificationReason }
    );
    return response.data.data;
  },

  recordFinancialDecision: async (
    requestId: string,
    decisionType: 'APPROVE' | 'REJECT' | 'HOLD',
    decisionReason: string
  ): Promise<VendorPaymentRequestDto> => {
    const response = await backendClient.post<ApiResponse<VendorPaymentRequestDto>>(
      `/v1/finance/payment-requests/${requestId}/decisions`,
      { decisionType, decisionReason }
    );
    return response.data.data;
  },

  authorizePayment: async (
    requestId: string,
    authorizedAmount: number,
    idempotencyKey?: string,
    remarks?: string
  ): Promise<PaymentAuthorizationDto> => {
    const response = await backendClient.post<ApiResponse<PaymentAuthorizationDto>>(
      `/v1/finance/payment-requests/${requestId}/authorize`,
      {
        authorizedAmount,
        idempotencyKey: idempotencyKey || `ui-auth-${requestId}-${Date.now()}`,
        remarks: remarks || 'Authorized via Milestone Escrow Gate',
      }
    );
    return response.data.data;
  },

  simulateSettlement: async (paymentId: string): Promise<PaymentAuthorizationDto> => {
    const response = await backendClient.post<ApiResponse<PaymentAuthorizationDto>>(
      `/v1/payments/${paymentId}/simulate-settlement`
    );
    return response.data.data;
  },
};
