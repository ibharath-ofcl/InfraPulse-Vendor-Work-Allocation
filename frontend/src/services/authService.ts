import { backendClient, setInMemoryToken } from './api';
import { AuthResponse, CurrentUserResponse, AuthUser, UserRole, Permission } from '../types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phoneNumber?: string;
}

export interface ApiResponseWrapper<T> {
  success: boolean;
  message?: string;
  data: T;
  timestamp?: string;
}

export const rolePermissionsMap: Record<UserRole, Permission[]> = {
  PLATFORM_ADMIN: [
    'VIEW_OVERVIEW', 'MANAGE_USERS', 'MANAGE_PROJECTS', 'VIEW_PROJECTS',
    'VIEW_WORK_ZONES', 'ALLOCATE_WORK', 'VIEW_ASSIGNED_WORK', 'SUBMIT_EVIDENCE',
    'REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'VIEW_MILESTONES', 'AUTHORIZE_PAYMENTS', 'VIEW_AUDIT_TRAIL',
    'PROJECT_CREATE', 'PROJECT_UPDATE', 'PROJECT_STATUS_MANAGE', 'PROJECT_MANAGER_ASSIGN', 'PROJECT_VENDOR_ASSOCIATE',
    'VENDOR_VIEW', 'VENDOR_CREATE', 'VENDOR_UPDATE', 'VENDOR_STATUS_MANAGE', 'VENDOR_PROJECT_ASSOCIATE',
    'WORK_ZONE_VIEW', 'WORK_ZONE_CREATE', 'WORK_ZONE_UPDATE', 'WORK_ZONE_STATUS_MANAGE',
    'WORK_ASSIGNMENT_VIEW', 'WORK_ASSIGNMENT_CREATE', 'WORK_ASSIGNMENT_UPDATE', 'WORK_ASSIGNMENT_CANCEL', 'WORK_ASSIGNMENT_RELEASE',
    'DEPENDENCY_VIEW', 'DEPENDENCY_MANAGE', 'VIEW_ANALYTICS', 'EXPORT_REPORTS', 'VERIFY_AUDIT_INTEGRITY',
    'WORKER_VIEW', 'WORKER_REGISTER', 'WORKER_VERIFY', 'WORKER_APPROVE', 'WORKER_ASSIGN',
    'WORKER_SITE_ACCESS', 'WORKER_SAFETY', 'WORKER_HEADCOUNT', 'WORKER_ANALYTICS',
    'INTELLIGENCE_VIEW', 'CONTRACT_VIEW', 'CONTRACT_MANAGE', 'DEFECT_VIEW', 'DEFECT_MANAGE', 'RISK_VIEW', 'RISK_MANAGE',
    'SMARTBID_VIEW', 'SMARTBID_TENDER_CREATE', 'SMARTBID_TENDER_PUBLISH', 'SMARTBID_BID_SUBMIT',
    'SMARTBID_EVALUATE_TECHNICAL', 'SMARTBID_OPEN_FINANCIAL', 'SMARTBID_EVALUATE_FINANCIAL',
    'SMARTBID_AWARD_MANAGE', 'SMARTBID_EXECUTION_VERIFY', 'SMARTBID_AUDIT_VIEW'
  ],
  PROJECT_MANAGER: [
    'VIEW_OVERVIEW', 'MANAGE_PROJECTS', 'VIEW_PROJECTS', 'VIEW_WORK_ZONES',
    'ALLOCATE_WORK', 'VIEW_ASSIGNED_WORK', 'VIEW_MILESTONES', 'VIEW_AUDIT_TRAIL',
    'PROJECT_CREATE', 'PROJECT_UPDATE', 'PROJECT_VENDOR_ASSOCIATE', 'VENDOR_VIEW', 'VENDOR_PROJECT_ASSOCIATE',
    'WORK_ZONE_VIEW', 'WORK_ZONE_CREATE', 'WORK_ZONE_UPDATE', 'WORK_ZONE_STATUS_MANAGE',
    'WORK_ASSIGNMENT_VIEW', 'WORK_ASSIGNMENT_CREATE', 'WORK_ASSIGNMENT_UPDATE', 'WORK_ASSIGNMENT_CANCEL', 'WORK_ASSIGNMENT_RELEASE',
    'DEPENDENCY_VIEW', 'DEPENDENCY_MANAGE', 'VIEW_ANALYTICS', 'EXPORT_REPORTS',
    'WORKER_VIEW', 'WORKER_REGISTER', 'WORKER_VERIFY', 'WORKER_APPROVE', 'WORKER_ASSIGN', 'WORKER_SITE_ACCESS', 'WORKER_SAFETY', 'WORKER_HEADCOUNT', 'WORKER_ANALYTICS',
    'INTELLIGENCE_VIEW', 'CONTRACT_VIEW', 'CONTRACT_MANAGE', 'DEFECT_VIEW', 'DEFECT_MANAGE', 'RISK_VIEW', 'RISK_MANAGE',
    'SMARTBID_VIEW', 'SMARTBID_TENDER_CREATE', 'SMARTBID_EVALUATE_TECHNICAL', 'SMARTBID_EXECUTION_VERIFY', 'SMARTBID_AUDIT_VIEW'
  ],
  VENDOR: [
    'VIEW_ASSIGNED_WORK', 'SUBMIT_EVIDENCE', 'VIEW_MILESTONES', 'VIEW_PROJECTS',
    'VENDOR_VIEW', 'WORK_ZONE_VIEW', 'DEPENDENCY_VIEW',
    'WORK_ASSIGNMENT_VIEW', 'WORK_ASSIGNMENT_ACCEPT', 'WORK_ASSIGNMENT_REJECT',
    'WORK_ASSIGNMENT_START', 'WORK_ASSIGNMENT_COMPLETE',
    'WORKER_VIEW', 'WORKER_REGISTER', 'WORKER_VERIFY', 'WORKER_ASSIGN', 'WORKER_SAFETY',
    'INTELLIGENCE_VIEW', 'CONTRACT_VIEW', 'DEFECT_VIEW', 'RISK_VIEW',
    'SMARTBID_VIEW', 'SMARTBID_BID_SUBMIT', 'SMARTBID_EXECUTION_VERIFY'
  ],
  FIELD_ENGINEER: [
    'VIEW_OVERVIEW', 'VIEW_PROJECTS', 'VIEW_WORK_ZONES', 'VIEW_ASSIGNED_WORK',
    'REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'VIEW_MILESTONES', 'VIEW_AUDIT_TRAIL',
    'VENDOR_VIEW', 'WORK_ZONE_VIEW', 'WORK_ASSIGNMENT_VIEW', 'WORK_ASSIGNMENT_RELEASE',
    'DEPENDENCY_VIEW', 'VIEW_ANALYTICS', 'EXPORT_REPORTS',
    'WORKER_VIEW', 'WORKER_SITE_ACCESS', 'WORKER_SAFETY', 'WORKER_HEADCOUNT', 'WORKER_ANALYTICS',
    'INTELLIGENCE_VIEW', 'CONTRACT_VIEW', 'DEFECT_VIEW', 'DEFECT_MANAGE', 'RISK_VIEW',
    'SMARTBID_VIEW', 'SMARTBID_EXECUTION_VERIFY', 'SMARTBID_AUDIT_VIEW'
  ],
  FINANCE_OFFICER: [
    'VIEW_OVERVIEW', 'VIEW_PROJECTS', 'VIEW_WORK_ZONES', 'VIEW_MILESTONES',
    'AUTHORIZE_PAYMENTS', 'VIEW_AUDIT_TRAIL', 'VENDOR_VIEW',
    'VIEW_ANALYTICS', 'EXPORT_REPORTS', 'WORKER_VIEW', 'WORKER_HEADCOUNT', 'WORKER_ANALYTICS',
    'INTELLIGENCE_VIEW', 'CONTRACT_VIEW', 'DEFECT_VIEW', 'RISK_VIEW',
    'SMARTBID_VIEW', 'SMARTBID_OPEN_FINANCIAL', 'SMARTBID_EVALUATE_FINANCIAL', 'SMARTBID_AUDIT_VIEW'
  ],
};

export const demoRoleAccounts: Array<{ role: UserRole; name: string; email: string; password: string }> = [
  { role: 'PLATFORM_ADMIN', name: 'Platform Administrator', email: 'admin@infrapulse.gov.in', password: 'Admin@InfraPulse2025!' },
  { role: 'PROJECT_MANAGER', name: 'Priya Sharma (PM)', email: 'pm@infrapulse.gov.in', password: 'Password123!' },
  { role: 'VENDOR', name: 'Apex Infrastructure Ltd (Vendor)', email: 'vendor@infrapulse.gov.in', password: 'Password123!' },
  { role: 'FIELD_ENGINEER', name: 'Kavita Reddy (Field QA)', email: 'field@infrapulse.gov.in', password: 'Password123!' },
  { role: 'FINANCE_OFFICER', name: 'Rohan Mehta (Finance)', email: 'finance@infrapulse.gov.in', password: 'Password123!' },
];

export const authService = {
  login: async (credentials: LoginPayload): Promise<AuthResponse> => {
    try {
      const response = await backendClient.post<ApiResponseWrapper<AuthResponse>>(
        '/auth/login',
        credentials
      );
      const authData = response.data.data;
      setInMemoryToken(authData.accessToken);
      return authData;
    } catch (err: unknown) {
      // If backend network error occurs during offline frontend development, provide fallback for seed demo roles
      const normalizedEmail = credentials.email.toLowerCase().trim();
      const demoAccount = demoRoleAccounts.find((a) => a.email === normalizedEmail);

      if (demoAccount && demoAccount.password === credentials.password) {
        const simulatedToken = `simulated-jwt-${demoAccount.role.toLowerCase()}-${Date.now()}`;
        setInMemoryToken(simulatedToken);
        return {
          accessToken: simulatedToken,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: {
            id: `usr-${demoAccount.role.toLowerCase()}`,
            fullName: demoAccount.name,
            email: normalizedEmail,
            role: demoAccount.role,
            status: 'ACTIVE',
            lastLoginAt: new Date().toISOString(),
          },
          permissions: rolePermissionsMap[demoAccount.role],
        };
      }
      throw err;
    }
  },

  refresh: async (): Promise<AuthResponse> => {
    const response = await backendClient.post<ApiResponseWrapper<AuthResponse>>(
      '/auth/refresh'
    );
    const authData = response.data.data;
    setInMemoryToken(authData.accessToken);
    return authData;
  },

  logout: async (): Promise<void> => {
    try {
      await backendClient.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      setInMemoryToken(null);
    }
  },

  getCurrentUser: async (): Promise<CurrentUserResponse> => {
    const response = await backendClient.get<ApiResponseWrapper<CurrentUserResponse>>(
      '/auth/me'
    );
    return response.data.data;
  },

  register: async (payload: RegisterPayload): Promise<AuthUser> => {
    const response = await backendClient.post<ApiResponseWrapper<AuthUser>>(
      '/auth/register',
      payload
    );
    return response.data.data;
  },
};
