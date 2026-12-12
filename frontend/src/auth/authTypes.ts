import { AuthUser, Permission, UserRole } from '../types';
import { LoginPayload } from '../services/authService';

export interface AuthTransitionState {
  phase: 'SIGNING_IN' | 'SIGNING_OUT';
  fullName: string;
  role: UserRole | string;
}

export interface AuthContextType {
  user: AuthUser | null;
  permissions: Permission[];
  isAuthenticated: boolean;
  isLoading: boolean;
  authTransition: AuthTransitionState | null;
  login: (credentials: LoginPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  hasPermission: (permission: Permission) => boolean;
  updateUser: (updated: Partial<AuthUser>) => void;
  switchRole: (role: UserRole, customName?: string, customEmail?: string) => void;
}
