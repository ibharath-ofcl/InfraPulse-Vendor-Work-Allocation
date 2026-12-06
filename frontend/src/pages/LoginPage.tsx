import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { UserRole } from '../types';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Network,
  MapPin,
  Cpu,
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
  iconTileClass: string;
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
    iconTileClass: 'bg-blue-600 text-white',
    spanClass: 'flex-1 basis-[138px]',
  },
  {
    id: 'PROJECT_MANAGER',
    label: 'Project Manager',
    shortTag: 'Corridors & DAG',
    email: 'pm@infrapulse.gov.in',
    password: 'Password123!',
    icon: Building,
    iconTileClass: 'bg-indigo-600 text-white',
    spanClass: 'flex-1 basis-[138px]',
  },
  {
    id: 'FINANCE_OFFICER',
    label: 'Finance Officer',
    shortTag: 'Milestones & Pay',
    email: 'finance@infrapulse.gov.in',
    password: 'Password123!',
    icon: Landmark,
    iconTileClass: 'bg-emerald-600 text-white',
    spanClass: 'flex-1 basis-[138px]',
  },
  {
    id: 'FIELD_ENGINEER',
    label: 'Field QA Engineer',
    shortTag: 'Vision & Audit QA',
    email: 'field@infrapulse.gov.in',
    password: 'Password123!',
    icon: ScanEye,
    iconTileClass: 'bg-sky-600 text-white',
    spanClass: 'flex-1 basis-[210px]',
  },
  {
    id: 'VENDOR',
    label: 'Vendor Contractor',
    shortTag: 'Field Work Orders',
    email: 'vendor@infrapulse.gov.in',
    password: 'Password123!',
    icon: HardHat,
    iconTileClass: 'bg-amber-500 text-white',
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
    <div className="min-h-screen flex bg-[#F4F6FA] text-slate-900 overflow-hidden">
      {/* Left Showcase Column: Deep Royal-Blue & Sapphire Infrastructure Architecture */}
      <div className="hidden lg:flex lg:w-[52%] bg-gradient-to-br from-[#0A1938] via-[#1542B5] to-[#2563EB] flex-col justify-between p-10 xl:p-14 relative overflow-hidden text-white border-r border-blue-800/60">
        {/* Subtle Engineering Grid Overlay */}
        <div className="absolute inset-0 blueprint-grid-dark opacity-30 pointer-events-none" />

        {/* Soft Atmospheric Glows */}
        <div className="absolute -top-24 -left-24 w-[420px] h-[420px] bg-sky-400/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-[-80px] -right-16 w-[460px] h-[460px] bg-indigo-400/20 rounded-full blur-3xl pointer-events-none" />

        {/* Top Bar: Brand Identity & Verified Session Tag */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandLogo size="lg" showText={true} showTagline={true} theme="dark" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-md text-[11px] font-mono font-semibold text-blue-100">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>SHA-256 GOVERNANCE</span>
          </div>
        </div>

        {/* Center Hero Composition & Interactive Platform Showcase Card */}
        <div className="relative z-10 space-y-7 max-w-xl my-auto py-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 border border-white/20 text-white text-xs font-semibold backdrop-blur-xs">
              <Cpu className="w-3.5 h-3.5 text-sky-200" />
              <span>AI-Driven Civil Infrastructure Governance</span>
            </div>

            <h1 className="text-4xl xl:text-[44px] font-extrabold tracking-tight text-white leading-[1.12]">
              Intelligent Infrastructure. <br />
              <span className="text-amber-300">Connected Execution.</span> <br />
              <span className="text-sky-200">Verified Quality.</span>
            </h1>

            <p className="text-sm text-blue-100/90 leading-relaxed max-w-lg">
              Centralized PIN-code contractor work allocation, sequential dependency enforcement,
              geotagged AI vision evidence inspection, and cryptographic milestone authorization.
            </p>
          </div>

          {/* Frosted Glass Command Capabilities Panel */}
          <div className="rounded-2xl bg-white/[0.08] border border-white/20 backdrop-blur-md p-5 shadow-[0_20px_50px_rgba(6,18,52,0.35)] space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/15 text-[11px] font-semibold uppercase tracking-wider text-blue-100">
              <span>Integrated Control Modules</span>
              <span className="font-mono text-sky-200">3-Engine Suite</span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-white/[0.06] border border-white/10">
                <div className="w-9 h-9 rounded-lg bg-sky-400/20 border border-sky-300/30 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-sky-200" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white">Geographic Work-Zone &amp; PIN-Code Ledger</p>
                  <p className="text-[11px] text-blue-100/80 truncate">Live spatial corridors pinned across municipal sectors</p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-white/[0.06] border border-white/10">
                <div className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
                  <Network className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white">Sequential DAG Dependency Clearance</p>
                  <p className="text-[11px] text-blue-100/80 truncate">Trenching &rarr; Cable Laying &rarr; Surface Restoration gates</p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-white/[0.06] border border-white/10">
                <div className="w-9 h-9 rounded-lg bg-emerald-400/20 border border-emerald-300/30 flex items-center justify-center shrink-0">
                  <ScanEye className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white">Computer Vision QA &amp; Barricade Audit</p>
                  <p className="text-[11px] text-blue-100/80 truncate">EXIF GPS verification, pHash tamper check &amp; rework tracking</p>
                </div>
              </div>
            </div>

            {/* Bottom Telemetry Metrics Strip */}
            <div className="grid grid-cols-3 gap-2.5 pt-2">
              <div className="rounded-xl bg-black/15 border border-white/10 px-3 py-2 text-center">
                <p className="text-base font-extrabold text-white font-mono">8+</p>
                <p className="text-[10px] text-blue-100/80 uppercase tracking-wider font-semibold">Corridors</p>
              </div>
              <div className="rounded-xl bg-black/15 border border-white/10 px-3 py-2 text-center">
                <p className="text-base font-extrabold text-amber-300 font-mono">17</p>
                <p className="text-[10px] text-blue-100/80 uppercase tracking-wider font-semibold">Geo-Zones</p>
              </div>
              <div className="rounded-xl bg-black/15 border border-white/10 px-3 py-2 text-center">
                <p className="text-base font-extrabold text-emerald-300 font-mono">100%</p>
                <p className="text-[10px] text-blue-100/80 uppercase tracking-wider font-semibold">Audited</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 pt-5 border-t border-white/15 flex items-center justify-between text-[11px] text-blue-100/90">
          <span>InfraPulse Management System &bull; Civic Works Command</span>
          <span className="font-mono px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-amber-300 font-semibold">
            v1.1.0 Release
          </span>
        </div>
      </div>

      {/* Right Column: Balanced Atmospheric Sign-In Workspace */}
      <div className="w-full lg:w-[48%] flex flex-col justify-between p-6 sm:p-10 relative blueprint-grid">
        {/* Top Utility Strip: Mobile Brand + Theme Switcher */}
        <div className="flex items-center justify-between gap-3 relative z-20">
          <div className="lg:hidden">
            <BrandLogo size="sm" showText={true} showTagline={false} theme={resolvedTheme} />
          </div>
          <div className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-2xs text-[11px] font-semibold text-slate-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Authorized Operator Access</span>
          </div>
          <ThemeSwitcher variant="pill" />
        </div>

        {/* Center Portal Card */}
        <div className="w-full max-w-[540px] mx-auto my-auto py-6 relative z-10">
          {/* Top Accent Ribbon */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_14px_40px_-10px_rgba(15,23,42,0.12)] overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#1D5CE5] via-[#2563EB] to-[#38BDF8]" />

            <div className="p-6 sm:p-8">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-[#1D4ED8] border border-blue-200 mb-2">
                    <ShieldCheck className="w-3 h-3" />
                    Operations Gateway
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    Sign In to InfraPulse
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Enter your departmental or contractor credentials to access infrastructure command workflows.
                  </p>
                </div>
              </div>

              {/* Error Banner */}
              {errorMessage && (
                <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-fadeIn">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Authentication Denied</p>
                    <p className="mt-0.5 opacity-90">{errorMessage}</p>
                  </div>
                </div>
              )}

              {/* Inline Password Recovery Guidance Banner */}
              {recoveryNotice && (
                <div className="mt-4 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs flex items-start justify-between gap-2 animate-fadeIn">
                  <div className="flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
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
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                  >
                    Official Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] transition-colors font-medium"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="password"
                      className="block text-[11px] font-bold uppercase tracking-wider text-slate-600"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setRecoveryNotice((prev) => !prev)}
                      className="text-[11px] text-[#2563EB] hover:underline font-semibold"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full pl-10 pr-10 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] transition-colors font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 bg-gradient-to-r from-[#1D5CE5] via-[#2563EB] to-[#3B82F6] hover:brightness-105 text-white font-bold text-xs rounded-xl transition-all shadow-[0_6px_18px_rgba(37,99,235,0.32)] flex items-center justify-center gap-2 disabled:opacity-50 touch-target active:scale-[0.99]"
                >
                  {loading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Verifying Credentials...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In to Platform</span>
                      <ArrowRight className="w-4 h-4 text-blue-100" />
                    </>
                  )}
                </button>
              </form>

              {/* Symmetric 3+2 Bento Grid: Quick Role Demo Selector */}
              <div className="pt-5 mt-6 border-t border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                    Quick Role Demo Selector
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-[#2563EB] border border-blue-200">
                    1-Click Auto-Fill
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
                        className={`${role.spanClass} px-2.5 py-2 text-left rounded-xl border transition-all group flex items-center gap-2 ${
                          isPicked
                            ? 'bg-blue-50/80 border-[#2563EB] ring-2 ring-blue-500/20 shadow-xs'
                            : 'bg-slate-50 hover:bg-blue-50/50 border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-lg ${role.iconTileClass} flex items-center justify-center shrink-0 shadow-xs`}>
                          <RoleIcon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-[11px] font-bold text-slate-800 whitespace-nowrap group-hover:text-[#2563EB]">
                              {role.label}
                            </p>
                            {isPicked && <Check className="w-3 h-3 text-[#2563EB] shrink-0" />}
                          </div>
                          <p className="text-[10px] text-slate-500 whitespace-nowrap">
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

        {/* Subtle Right Column Footer */}
        <div className="text-center text-[11px] text-slate-400 relative z-10">
          Stateless JWT Session &bull; Encrypted RBAC Portal
        </div>
      </div>
    </div>
  );
};
