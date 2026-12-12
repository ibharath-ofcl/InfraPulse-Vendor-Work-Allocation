import { backendClient } from './api';
import { ApiResponseWrapper } from './authService';
import { DashboardFilterParams } from '../types/dashboard';
import {
  AlertFilterParams,
  CommandCenterOverviewResponse,
  DashboardPreference,
  OperationalAlertItem,
  UpdateDashboardPreferencePayload,
} from '../types/commandCenter';

const cleanParams = (raw: Record<string, string | undefined>) => {
  const cleaned: Record<string, string> = {};
  Object.entries(raw).forEach(([key, val]) => {
    if (val !== undefined && val !== '' && val !== 'ALL') {
      cleaned[key] = val;
    }
  });
  return cleaned;
};

export const commandCenterService = {
  getOverview: async (
    filters: DashboardFilterParams = {}
  ): Promise<CommandCenterOverviewResponse> => {
    const params = cleanParams({
      projectId: filters.projectId,
      pincode: filters.pincode,
      workZoneId: filters.workZoneId,
      vendorId: filters.vendorId,
      workType: filters.workType,
      status: filters.status,
      startDate: filters.startDate,
      endDate: filters.endDate,
      search: filters.search,
    });
    const res = await backendClient.get<ApiResponseWrapper<CommandCenterOverviewResponse>>(
      '/v1/command-center/overview',
      { params }
    );
    return res.data.data;
  },

  getAlerts: async (params: AlertFilterParams = {}): Promise<OperationalAlertItem[]> => {
    const res = await backendClient.get<ApiResponseWrapper<OperationalAlertItem[]>>(
      '/v1/command-center/alerts',
      {
        params: cleanParams({
          projectId: params.projectId,
          workZoneId: params.workZoneId,
          vendorId: params.vendorId,
          severity: params.severity,
          category: params.category,
          status: params.status,
          search: params.search,
        }),
      }
    );
    return res.data.data;
  },

  acknowledgeAlert: async (
    alertId: string,
    comment?: string
  ): Promise<OperationalAlertItem> => {
    const res = await backendClient.post<ApiResponseWrapper<OperationalAlertItem>>(
      `/v1/command-center/alerts/${alertId}/acknowledge`,
      { comment: comment || '' }
    );
    return res.data.data;
  },

  resolveAlert: async (
    alertId: string,
    comment: string
  ): Promise<OperationalAlertItem> => {
    const res = await backendClient.post<ApiResponseWrapper<OperationalAlertItem>>(
      `/v1/command-center/alerts/${alertId}/resolve`,
      { comment }
    );
    return res.data.data;
  },

  getPreferences: async (): Promise<DashboardPreference> => {
    const res = await backendClient.get<ApiResponseWrapper<DashboardPreference>>(
      '/v1/command-center/preferences'
    );
    return res.data.data;
  },

  updatePreferences: async (
    payload: UpdateDashboardPreferencePayload
  ): Promise<DashboardPreference> => {
    const res = await backendClient.put<ApiResponseWrapper<DashboardPreference>>(
      '/v1/command-center/preferences',
      payload
    );
    return res.data.data;
  },
};
