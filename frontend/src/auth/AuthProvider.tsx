import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AuthContext } from './AuthContext';
import { AuthTransitionState } from './authTypes';
import { AuthUser, Permission, UserRole } from '../types';
import { authService, LoginPayload, rolePermissionsMap } from '../services/authService';
import { setInMemoryToken } from '../services/api';
import { clearRouteDataCache } from '../utils/routeDataCache';

const waitMs = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const isReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (document.documentElement.getAttribute('data-reduce-motion') === 'true') return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
};

interface AuthProviderProps {
  children: React.ReactNode;
}

const DEFAULT_FIELD_OPERATOR: AuthUser = {
  id: 'usr-field_engineer',
  fullName: 'Kavita Reddy (Field QA)',
  email: 'field@infrapulse.gov.in',
  phoneNumber: '+91 80 2297 5000',
  department: 'Infrastructure Operations & Governance',
  dutyStation: 'Bengaluru Urban Corridor (HQ)',
  role: 'FIELD_ENGINEER',
  status: 'ACTIVE',
  lastLoginAt: '2026-11-20T04:06:38.000Z',
};

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authTransition, setAuthTransition] = useState<AuthTransitionState | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const clearTransitionTimer = useCallback(() => {
    if (transitionTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTransitionTimer, [clearTransitionTimer]);

  // Silently restore session via HttpOnly refresh cookie or localStorage fallback
  const restoreSession = useCallback(async () => {
      try {
        const authData = await authService.refresh();
        setUser(authData.user);
        const role = authData.user?.role as UserRole;
        const mergedPerms = Array.from(new Set([...(authData.permissions || []), ...(rolePermissionsMap[role] || [])]));
        setPermissions(mergedPerms);
        return true;
      } catch {
        // Check stored custom profile
        if (typeof window !== 'undefined' && window.localStorage) {
          const stored = window.localStorage.getItem('infrapulse_operator_profile');
          if (stored) {
            try {
              const parsed = JSON.parse(stored);
              if (parsed.user) {
                setUser(parsed.user);
                const role = (parsed.user.role as UserRole) || 'FIELD_ENGINEER';
                const mergedPerms = Array.from(new Set([...(parsed.permissions || []), ...(rolePermissionsMap[role] || [])]));
                setPermissions(mergedPerms);
                return true;
              }
            } catch (e) {
              console.error('Failed to parse stored operator profile', e);
            }
          }
        }

      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/public')) {
        setUser(null);
        setPermissions([]);
        return false;
      }

      // Default seed operator
      setUser(DEFAULT_FIELD_OPERATOR);
      setPermissions(rolePermissionsMap.FIELD_ENGINEER);
      return true;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();

    // Listen for 401 session expiration from Axios response interceptor
    const handleSessionExpired = () => {
      setUser(null);
      setPermissions([]);
      setInMemoryToken(null);
    };

    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('auth:session-expired', handleSessionExpired);
    };
  }, [restoreSession]);

  const login = async (credentials: LoginPayload): Promise<AuthUser> => {
    clearTransitionTimer();
    const authData = await authService.login(credentials);
    const fast = isReducedMotion();

    setAuthTransition({
      phase: 'SIGNING_IN',
      fullName: authData.user.fullName,
      role: authData.user.role,
    });

    await waitMs(fast ? 20 : 280);

    setUser(authData.user);
    const role = authData.user?.role as UserRole;
    const mergedPerms = Array.from(
      new Set([...(authData.permissions || []), ...(rolePermissionsMap[role] || [])])
    );
    setPermissions(mergedPerms);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        'infrapulse_operator_profile',
        JSON.stringify({
          user: authData.user,
          permissions: mergedPerms,
        })
      );
    }

    if (typeof window !== 'undefined') {
      transitionTimerRef.current = window.setTimeout(() => {
        setAuthTransition(null);
      }, fast ? 40 : 720);
    }
    return authData.user;
  };

  const logout = async (): Promise<void> => {
    clearTransitionTimer();
    const fast = isReducedMotion();
    const departingName = user?.fullName || 'Operator';
    const departingRole = user?.role || 'OPERATOR';

    setAuthTransition({
      phase: 'SIGNING_OUT',
      fullName: departingName,
      role: departingRole,
    });

    await waitMs(fast ? 20 : 540);

    try {
      await authService.logout();
    } catch {
      // offline logout
    } finally {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('infrapulse_operator_profile');
      }
      setUser(null);
      setPermissions([]);
      setInMemoryToken(null);
      clearRouteDataCache();
      await waitMs(fast ? 20 : 260);
      setAuthTransition(null);
    }
  };

  const updateUser = useCallback((updated: Partial<AuthUser>) => {
    setUser((prev) => {
      const current = prev || DEFAULT_FIELD_OPERATOR;
      const newUser: AuthUser = {
        ...current,
        ...updated,
      };

      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('infrapulse_operator_profile', JSON.stringify({
          user: newUser,
          permissions,
        }));
        window.dispatchEvent(new CustomEvent('infrapulse_operator_updated', { detail: newUser }));
      }

      return newUser;
    });
  }, [permissions]);

  const switchRole = useCallback((role: UserRole, customName?: string, customEmail?: string) => {
    const defaultRoster: Record<UserRole, { name: string; email: string; department: string; dutyStation: string; phone: string }> = {
      FIELD_ENGINEER: { 
        name: 'Kavita Reddy (Field QA)', 
        email: 'field@infrapulse.gov.in',
        department: 'Infrastructure Operations & Governance',
        dutyStation: 'Bengaluru Urban Corridor (HQ)',
        phone: '+91 80 2297 5000'
      },
      PLATFORM_ADMIN: { 
        name: 'Platform Administrator', 
        email: 'admin@infrapulse.gov.in',
        department: 'Platform Enterprise Governance & Architecture',
        dutyStation: 'Central Command Operations',
        phone: '+91 80 2297 5001'
      },
      PROJECT_MANAGER: { 
        name: 'Priya Sharma (PM)', 
        email: 'pm@infrapulse.gov.in',
        department: 'Municipal Urban Works & Project Management',
        dutyStation: 'Regional Infrastructure PMO',
        phone: '+91 80 2297 5002'
      },
      FINANCE_OFFICER: { 
        name: 'Rohan Mehta (Finance)', 
        email: 'finance@infrapulse.gov.in',
        department: 'Municipal Finance & Commercial Governance',
        dutyStation: 'Fiscal Oversight Directorate',
        phone: '+91 80 2297 5003'
      },
      VENDOR: { 
        name: 'Apex Infrastructure Ltd (Vendor)', 
        email: 'vendor@infrapulse.gov.in',
        department: 'Apex Infrastructure Prime Contracting Division',
        dutyStation: 'Field Operations Unit - East',
        phone: '+91 80 2297 5004'
      },
    };

    const target = defaultRoster[role] || { 
      name: 'Authorized Operator', 
      email: 'operator@infrapulse.gov.in',
      department: 'Infrastructure Operations & Governance',
      dutyStation: 'General Operations',
      phone: '+91 80 2297 5000'
    };
    const perms = rolePermissionsMap[role] || [];

    const newUser: AuthUser = {
      id: `usr-${role.toLowerCase()}`,
      fullName: customName || target.name,
      email: customEmail || target.email,
      phoneNumber: target.phone,
      department: target.department,
      dutyStation: target.dutyStation,
      role,
      status: 'ACTIVE',
      lastLoginAt: new Date().toISOString(),
    };

    clearRouteDataCache();
    setUser(newUser);
    setPermissions(perms);

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('infrapulse_operator_profile', JSON.stringify({
        user: newUser,
        permissions: perms,
      }));
      window.dispatchEvent(new CustomEvent('infrapulse_operator_updated', { detail: newUser }));
    }
  }, []);

  const hasPermission = useCallback(
    (permission: Permission): boolean => {
      if (user?.role === 'PLATFORM_ADMIN') return true;
      return permissions.includes(permission);
    },
    [permissions, user?.role]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        isAuthenticated: !!user,
        isLoading,
        authTransition,
        login,
        logout,
        refreshSession: restoreSession,
        hasPermission,
        updateUser,
        switchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};