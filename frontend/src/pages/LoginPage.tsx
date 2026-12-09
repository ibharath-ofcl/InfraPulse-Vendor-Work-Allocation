import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { UserRole } from '../types';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  Network,
  MapPin,
  ShieldCheck,
  Building,
  HardHat,
  Landmark,
  ScanEye,
  Info,
  Check
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { ThemeSwitcher } from '../components/common/ThemeSwitcher';
import { useTheme } from '../context/ThemeContext';

interface DemoRoleOption {
  id: UserRole;
  label: string;
  shortTag: string;
  email: string;
  password: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColorClass: string;
  spanClass: string;
}

const DEMO_ROLES: DemoRoleOption[] = [
  {
    id: 'PLATFORM_ADMIN',
    label: 'Platform Admin',
    shortTag: 'Full Command',
    email: 'admin@infrapulse.gov.in',
    password: 'Admin@InfraPulse2025!',
    icon: ShieldCheck,
    iconColorClass: 'text-blue-600 dark:text-blue-400',
    spanClass: 'flex-1 basis-[138px]',
  },
  {
    id: 'PROJECT_MANAGER',
    label: 'Project Manager',
    shortTag: 'Corridors & DAG',
    email: 'pm@infrapulse.gov.in',
    password: 'Password123!',
    icon: Building,
    iconColorClass: 'text-indigo-600 dark:text-indigo-400',
    spanClass: 'flex-1 basis-[138px]',
  },
  {
    id: 'FINANCE_OFFICER',
    label: 'Finance Officer',
    shortTag: 'Milestones & Pay',
    email: 'finance@infrapulse.gov.in',
    password: 'Password123!',
    icon: Landmark,
    iconColorClass: 'text-emerald-600 dark:text-emerald-400',
    spanClass: 'flex-1 basis-[138px]',
  },
  {
    id: 'FIELD_ENGINEER',
    label: 'Field QA Engineer',
    shortTag: 'Vision & Audit QA',
    email: 'field@infrapulse.gov.in',
    password: 'Password123!',
    icon: ScanEye,
    iconColorClass: 'text-sky-600 dark:text-sky-400',
    spanClass: 'flex-1 basis-[210px]',
  },
  {
    id: 'VENDOR',
    label: 'Vendor Contractor',
    shortTag: 'Field Work Orders',
    email: 'vendor@infrapulse.gov.in',
    password: 'Password123!',
    icon: HardHat,
    iconColorClass: 'text-amber-600 dark:text-amber-400',
    spanClass: 'flex-1 basis-[210px]',
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState(false);
  const [selectedDemoRole, setSelectedDemoRole] = useState<UserRole | null>(null);

  const getRoleLandingRoute = (role: UserRole): string => {
    switch (role) {
      case 'PLATFORM_ADMIN': return '/overview';
      case 'PROJECT_MANAGER': return '/overview';
      case 'VENDOR': return '/my-work';
      case 'FIELD_ENGINEER': return '/quality-inspection';
      case 'FINANCE_OFFICER': return '/milestones';
      default: return '/overview';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please provide both your registered email and password.');
      return;
    }

    setLoading(true);
    try {
      const authenticatedUser = await login({ email, password });

      const fromPath = (location.state as { from?: { pathname?: string } })?.from?.pathname;
      const landing = getRoleLandingRoute(authenticatedUser.role);
      const destination =
        !fromPath ||
        fromPath === '/' ||
        fromPath === '/unauthorized' ||
        (fromPath === '/overview' && authenticatedUser.role === 'VENDOR')
          ? landing
          : fromPath;

      navigate(destination, { replace: true });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosError = err as { response?: { data?: { message?: string } } };
        setErrorMessage(axiosError.response?.data?.message || 'Authentication failed. Please verify credentials.');
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Authentication service temporarily unavailable. Please retry.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (role: DemoRoleOption) => {
    setEmail(role.email);
    setPassword(role.password);
    setSelectedDemoRole(role.id);
    setErrorMessage(null);
    setRecoveryNotice(false);
  };

  return (
    <div className="min-h-screen flex bg-canvas text-ink-primary overflow-hidden">
      {/* Left Architectural Panel */}
      <div className="hidden lg:flex lg:w-[50%] bg-[#0F172A] flex-col justify-between p-10 xl:p-14 relative overflow-hidden text-white border-r border-slate-800">
        <div className="absolute inset-0 blueprint-grid-dark opacity-25 pointer-events-none" />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandLogo size="lg" showText={true} showTagline={true} theme="dark" />
          <span className="text-xs font-medium text-slate-300">
            Cryptographic Audit Ledger
          </span>
        </div>

        {/* Center Overview */}
        <div className="relative z-10 space-y-8 max-w-xl my-auto py-8">
          <div className="space-y-4">
            <h1 className="text-4xl xl:text-[42px] font-bold text-white leading-[1.18]">
              Municipal Infrastructure Coordination &amp; Field Assurance
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
              Centralized PIN-code contractor allocation, sequential prerequisite clearance,
              geotagged evidence inspection, and verified milestone disbursement.
            </p>
          </div>

          {/* Core Modules Summary */}
          <div className="border-t border-slate-800 divide-y divide-slate-800/90">
            <div className="flex items-start gap-3.5 py-3.5">
              <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Geographic Work-Zone &amp; PIN-Code Ledger</p>
                <p className="text-xs text-slate-400 mt-0.5">Spatial sector partitioning for municipal corridor contracts</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-3.5">
              <Network className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Sequential Dependency Enforcement</p>
                <p className="text-xs text-slate-400 mt-0.5">Trenching, conduit laying, and surface restoration gates</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-3.5">
              <ScanEye className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">Inspection QA &amp; Site Worker Security</p>
                <p className="text-xs text-slate-400 mt-0.5">EXIF GPS verification, tamper checks, and WorkerTrust QR entry logs</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 pt-5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>InfraPulse Management System — Civic Works Command</span>
          <span className="text-slate-300 font-medium">Release 1.1.0</span>
        </div>
      </div>

      {/* Right Column: Sign-In Workspace */}
      <div className="w-full lg:w-[50%] flex flex-col justify-between p-6 sm:p-10 relative">
        <div className="flex items-center justify-between gap-3 relative z-20">
          <div className="lg:hidden">
            <BrandLogo size="sm" showText={true} showTagline={false} theme={resolvedTheme} />
          </div>
          <div className="hidden lg:block text-xs font-medium text-ink-secondary">
            Authorized Operator Portal
          </div>
          <ThemeSwitcher variant="pill" />
        </div>

        <div className="w-full max-w-[520px] mx-auto my-auto py-6 relative z-10">
          <div className="bg-card rounded-xl border border-line border-t-4 border-t-[#2563EB] shadow-[0_12px_36px_-12px_rgba(15,23,42,0.12)] overflow-hidden">
            <div className="p-6 sm:p-8">
              <div>
                <h2 className="text-2xl font-bold text-ink-primary">
                  Sign In to InfraPulse
                </h2>
                <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                  Enter your departmental or contractor credentials to open your assigned workspace.
                </p>
              </div>

              {/* Error Banner */}
              {errorMessage && (
                <div className="mt-4 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5 animate-fadeIn">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Authentication Denied</p>
                    <p className="mt-0.5 opacity-90">{errorMessage}</p>
                  </div>
                </div>
              )}

              {/* Password Recovery Notice */}
              {recoveryNotice && (
                <div className="mt-4 p-3.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-800 dark:text-blue-200 text-xs flex items-start justify-between gap-2 animate-fadeIn">
                  <div className="flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB] dark:text-blue-400" />
                    <p className="leading-relaxed">
                      Credential recovery is managed by your departmental <strong>Platform Administrator</strong>, or pick any demo role below.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRecoveryNotice(false)}
                    className="text-[11px] font-bold underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Sign-In Form */}
              <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-ink-secondary mb-1.5"
                  >
                    Official Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      spellCheck={false}
                      enterKeyHint="next"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@infrapulse.gov.in"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-canvas border border-line rounded-lg text-ink-primary placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] transition-colors font-medium"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="password"
                      className="block text-xs font-semibold text-ink-secondary"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setRecoveryNotice((prev) => !prev)}
                      className="text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline font-semibold"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      enterKeyHint="done"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      required
                      className="w-full pl-10 pr-10 py-2.5 text-xs bg-canvas border border-line rounded-lg text-ink-primary placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] transition-colors font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary p-1 rounded-md"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs rounded-lg transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 touch-target"
                >
                  {loading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Verifying Credentials...</span>
                    </>
                  ) : (
                    <span>Sign In to Platform</span>
                  )}
                </button>
              </form>

              {/* Quick Role Selector */}
              <div className="pt-5 mt-6 border-t border-line">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-ink-secondary">
                    Role Access Presets
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    Select a profile to fill credentials
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {DEMO_ROLES.map((role) => {
                    const RoleIcon = role.icon;
                    const isPicked = selectedDemoRole === role.id;

                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => handleQuickFill(role)}
                        className={`${role.spanClass} px-3 py-2 text-left rounded-lg border transition-colors group flex items-center gap-2.5 ${
                          isPicked
                            ? 'bg-blue-50 dark:bg-blue-500/15 border-[#2563EB] text-ink-primary'
                            : 'bg-canvas hover:bg-hover border-line hover:border-blue-400/70 text-ink-primary'
                        }`}
                      >
                        <RoleIcon className={`w-4 h-4 shrink-0 ${role.iconColorClass}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-[11.5px] font-semibold text-ink-primary whitespace-nowrap group-hover:text-[#2563EB] dark:group-hover:text-blue-400">
                              {role.label}
                            </p>
                            {isPicked && <Check className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />}
                          </div>
                          <p className="text-[10.5px] text-ink-secondary whitespace-nowrap">
                            {role.shortTag}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-ink-muted relative z-10">
          Stateless JWT Session — Role-Based Access Portal
        </div>
      </div>
    </div>
  );
};
