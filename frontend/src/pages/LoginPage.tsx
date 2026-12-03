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
  CheckCircle2,
  Network,
  MapPin,
  Cpu
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { ThemeSwitcher } from '../components/common/ThemeSwitcher';
import { useTheme } from '../context/ThemeContext';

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
      
      const destination = (location.state as { from?: { pathname?: string } })?.from?.pathname 
        || getRoleLandingRoute(authenticatedUser.role);
        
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

  const handleQuickFill = (roleEmail: string, rolePass: string) => {
    setEmail(roleEmail);
    setPassword(rolePass);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6FA] text-slate-900">
      {/* Left Column: Infrastructure Command Visual & Brand Showcase (Desktop Only) */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-[#3B82F6] flex-col justify-between p-12 relative overflow-hidden text-white border-r border-blue-700">
        {/* Subtle Engineering Grid Overlay */}
        <div className="absolute inset-0 blueprint-grid-dark opacity-20 pointer-events-none" />

        {/* Subtle Ambient Radial Lighting */}
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-sky-300/20 rounded-full blur-3xl pointer-events-none" />

        {/* Top Header: Brand Logo */}
        <div className="relative z-10">
          <BrandLogo size="lg" showText={true} showTagline={true} theme="dark" />
        </div>

        {/* Middle: Civil Infrastructure & AI Vision Value Proposition */}
        <div className="relative z-10 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white text-xs font-semibold backdrop-blur-xs">
            <Cpu className="w-3.5 h-3.5 text-sky-200" />
            <span>AI-Driven Civil Infrastructure Governance</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white leading-tight">
            Intelligent Infrastructure. <br />
            <span className="text-amber-300">Connected Execution.</span> <br />
            <span className="text-sky-200">Verified Quality.</span>
          </h1>

          <p className="text-sm text-blue-100 leading-relaxed">
            Centralized PIN-code based contractor work allocation, sequential dependency conflict prevention, 
            geotagged AI vision evidence verification, and cryptographic milestone authorization.
          </p>

          {/* Infrastructure System Features */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3 text-xs text-white">
              <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5 text-sky-200" />
              </div>
              <span>Geographic Work-Zone &amp; PIN-Code Allocation Ledger</span>
            </div>

            <div className="flex items-center gap-3 text-xs text-white">
              <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Network className="w-3.5 h-3.5 text-amber-300" />
              </div>
              <span>Sequential DAG Dependency Clearance (Trenching &rarr; Cable &rarr; Resurfacing)</span>
            </div>

            <div className="flex items-center gap-3 text-xs text-white">
              <div className="w-7 h-7 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
              </div>
              <span>Computer Vision Excavation Quality &amp; Barricade Detection</span>
            </div>
          </div>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 pt-6 border-t border-white/20 flex items-center justify-between text-[11px] text-blue-100">
          <span>InfraPulse Management System</span>
          <span className="font-mono text-amber-300 font-semibold">v1.1.0 Release</span>
        </div>
      </div>

      {/* Right Column: Authentication Card */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-6 sm:p-12 relative">
        <div className="absolute top-5 right-6 z-20">
          <ThemeSwitcher variant="pill" />
        </div>
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Header Branding */}
          <div className="lg:hidden flex items-center justify-center mb-4">
            <BrandLogo size="md" showText={true} showTagline={true} theme={resolvedTheme} />
          </div>

          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Sign In to Management Portal</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your official departmental or contractor credentials to access assigned infrastructure operations.
              </p>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div className="mt-4 p-3.5 rounded-lg bg-[#FFEBEE] border border-[#D64545]/30 text-[#D64545] text-xs flex items-start gap-2.5 animate-fadeIn">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Authentication Denied</p>
                  <p className="mt-0.5 opacity-90">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4 mt-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#718096] mb-1.5">
                  Official Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@infrapulse.gov.in"
                    required
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] transition-colors font-medium"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => alert('Password recovery is managed by your departmental Platform Administrator.')}
                    className="text-[11px] text-[#2563EB] hover:underline font-semibold"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    required
                    className="w-full pl-9 pr-10 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2563EB] transition-colors font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs rounded-xl transition-colors shadow-[0_2px_10px_rgba(37,99,235,0.28)] flex items-center justify-center gap-2 disabled:opacity-50 touch-target"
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

            {/* Quick Test Role Selector */}
            <div className="pt-5 mt-5 border-t border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>Quick Role Demo Selector</span>
                <span className="text-[10px] text-[#2563EB] font-semibold">Auto-fills credentials</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin@infrapulse.gov.in', 'Admin@InfraPulse2025!')}
                  className="p-2.5 text-left bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 rounded-xl transition-colors group"
                >
                  <p className="text-[11px] font-bold text-slate-800 group-hover:text-[#2563EB]">Platform Admin</p>
                  <p className="text-[10px] text-slate-500 truncate">admin@infrapulse.gov.in</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFill('pm@infrapulse.gov.in', 'Password123!')}
                  className="p-2.5 text-left bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 rounded-xl transition-colors group"
                >
                  <p className="text-[11px] font-bold text-slate-800 group-hover:text-[#2563EB]">Project Manager</p>
                  <p className="text-[10px] text-slate-500 truncate">pm@infrapulse.gov.in</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFill('vendor@infrapulse.gov.in', 'Password123!')}
                  className="p-2.5 text-left bg-slate-50 hover:bg-amber-50/70 border border-slate-200 hover:border-amber-300 rounded-xl transition-colors group"
                >
                  <p className="text-[11px] font-bold text-slate-800 group-hover:text-amber-600">Vendor Contractor</p>
                  <p className="text-[10px] text-slate-500 truncate">vendor@infrapulse.gov.in</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFill('field@infrapulse.gov.in', 'Password123!')}
                  className="p-2.5 text-left bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 rounded-xl transition-colors group"
                >
                  <p className="text-[11px] font-bold text-slate-800 group-hover:text-[#2563EB]">Field QA Engineer</p>
                  <p className="text-[10px] text-slate-500 truncate">field@infrapulse.gov.in</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFill('finance@infrapulse.gov.in', 'Password123!')}
                  className="col-span-2 p-2.5 text-left bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-300 rounded-xl transition-colors group"
                >
                  <p className="text-[11px] font-bold text-slate-800 group-hover:text-emerald-700">Finance Officer</p>
                  <p className="text-[10px] text-slate-500 truncate">finance@infrapulse.gov.in</p>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
