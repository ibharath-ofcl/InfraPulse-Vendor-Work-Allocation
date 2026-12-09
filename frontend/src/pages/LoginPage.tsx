import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { UserRole } from '../types';
import { BrandLogo } from '../components/common/BrandLogo';
import { ThemeSwitcher } from '../components/common/ThemeSwitcher';
import { useTheme } from '../context/ThemeContext';
import heroIllustration from '../assets/login-hero-illustration.jpg';
import {
  PhEnvelope,
  PhLock,
  PhEye,
  PhEyeSlash,
  PhWarningCircle,
  PhInfo,
  PhShieldCheck,
  PhBuildings,
  PhBank,
  PhCamera,
  PhHardHat,
  PhCheck,
} from '../components/icons/PhosphorLoginIcons';

interface DemoRoleOption {
  id: UserRole;
  label: string;
  shortTag: string;
  email: string;
  password: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColorClass: string;
}

interface HeroSlide {
  title: string;
  description: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    title: 'Municipal work zone coordination',
    description:
      'Allocate PIN code utility corridors across empanelled civil contractors without zone overlap or scheduling collisions.',
  },
  {
    title: 'Sequential dependency clearance',
    description:
      'Verify upstream approvals from trenching through conduit installation and compaction before surface restoration begins.',
  },
  {
    title: 'Visual QA and WorkerTrust safety',
    description:
      'Combine geotagged site inspection photos with verified worker credentials and opaque QR entry tracking.',
  },
];

const DEMO_ROLES: DemoRoleOption[] = [
  {
    id: 'PLATFORM_ADMIN',
    label: 'Platform admin',
    shortTag: 'Full command',
    email: 'admin@infrapulse.gov.in',
    password: 'Admin@InfraPulse2025!',
    icon: PhShieldCheck,
    iconColorClass: 'text-[#1F3FAC] dark:text-blue-400',
  },
  {
    id: 'PROJECT_MANAGER',
    label: 'Project manager',
    shortTag: 'Corridors and DAG',
    email: 'pm@infrapulse.gov.in',
    password: 'Password123!',
    icon: PhBuildings,
    iconColorClass: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'FINANCE_OFFICER',
    label: 'Finance officer',
    shortTag: 'Milestones and pay',
    email: 'finance@infrapulse.gov.in',
    password: 'Password123!',
    icon: PhBank,
    iconColorClass: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'FIELD_ENGINEER',
    label: 'Field QA engineer',
    shortTag: 'Vision and site QA',
    email: 'field@infrapulse.gov.in',
    password: 'Password123!',
    icon: PhCamera,
    iconColorClass: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'VENDOR',
    label: 'Vendor contractor',
    shortTag: 'Field work orders',
    email: 'vendor@infrapulse.gov.in',
    password: 'Password123!',
    icon: PhHardHat,
    iconColorClass: 'text-amber-600 dark:text-amber-400',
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
  const [policyNotice, setPolicyNotice] = useState(false);
  const [selectedDemoRole, setSelectedDemoRole] = useState<UserRole | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const getRoleLandingRoute = (role: UserRole): string => {
    switch (role) {
      case 'PLATFORM_ADMIN':
        return '/overview';
      case 'PROJECT_MANAGER':
        return '/overview';
      case 'VENDOR':
        return '/my-work';
      case 'FIELD_ENGINEER':
        return '/quality-inspection';
      case 'FINANCE_OFFICER':
        return '/milestones';
      default:
        return '/overview';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Enter both your registered email address and password.');
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(trimmedEmail)) {
      setErrorMessage('Enter a valid email address format before signing in.');
      return;
    }

    setLoading(true);
    try {
      const authenticatedUser = await login({ email: trimmedEmail, password });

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
        setErrorMessage(
          axiosError.response?.data?.message ||
            'Authentication failed. Verify your email and password.'
        );
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Authentication service is unavailable. Try again shortly.');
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

  const currentSlide = HERO_SLIDES[activeSlide];

  return (
    <div className="font-geist min-h-screen flex flex-col lg:flex-row bg-white dark:bg-[#181818] text-zinc-900 dark:text-[#FAFAFA] overflow-x-hidden">
      <a
        href="#login-form"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-[#2563EB] focus:text-white caption-3"
      >
        Skip to sign in form
      </a>

      {/* Left Column: Rich Cobalt Visual Showcase Matching Illustration Background (#1F3FAC) */}
      <aside className="lg:w-1/2 bg-[#1F3FAC] text-white flex flex-col justify-between p-6 sm:p-10 lg:p-12 order-2 lg:order-1">
        <div className="flex items-center justify-between gap-4">
          <BrandLogo size="md" showText={true} showTagline={false} theme="dark" />
          <span className="caption-4 text-blue-100">Release 1.1.0</span>
        </div>

        {/* Centered Bespoke Infrastructure Artwork + Slide Copy */}
        <div className="my-auto py-8 flex flex-col items-center text-center">
          <div className="w-full max-w-[420px] flex items-center justify-center">
            <img
              src={heroIllustration}
              alt="Municipal infrastructure cross section showing road corridors, underground utility conduits, map marker, and field engineer"
              className="w-full h-auto object-contain select-none"
            />
          </div>

          <div className="mt-6 max-w-[460px] space-y-2">
            <h1 className="heading-5 text-white text-balance">
              {currentSlide.title}
            </h1>
            <p className="body-6 text-blue-100 text-pretty">
              {currentSlide.description}
            </p>
          </div>

          {/* Interactive Slide Dots Indicator */}
          <div
            className="mt-6 flex items-center justify-center gap-2"
            role="tablist"
            aria-label="Platform overview slides"
          >
            {HERO_SLIDES.map((slide, idx) => {
              const isSelected = idx === activeSlide;
              return (
                <button
                  key={slide.title}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                  onClick={() => setActiveSlide(idx)}
                  className={`h-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF] ${
                    isSelected ? 'w-7 bg-[#FFFFFF]' : 'w-2 bg-[#FFFFFF]/45 hover:bg-[#FFFFFF]/80'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 caption-5 text-blue-200">
          <span>InfraPulse civic operations command</span>
          <span>Geospatial verification portal</span>
        </div>
      </aside>

      {/* Right Column: Clean Balanced Sign In Canvas */}
      <main
        id="login-form"
        className="w-full lg:w-1/2 bg-white dark:bg-[#181818] flex flex-col justify-between p-6 sm:p-10 lg:p-12 order-1 lg:order-2 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-4">
          <span className="caption-4 text-zinc-500 dark:text-[#A1A1AA]">
            Authorized operator portal
          </span>
          <ThemeSwitcher variant="pill" />
        </div>

        {/* Centered Sign In Block */}
        <div className="w-full max-w-[420px] mx-auto my-auto py-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandLogo size="md" showText={true} showTagline={false} theme={resolvedTheme} />
            <div className="space-y-1">
              <h2 className="heading-5 text-zinc-900 dark:text-white text-balance">
                Welcome to InfraPulse
              </h2>
              <p className="body-6 text-zinc-500 dark:text-[#A1A1AA] text-pretty">
                Sign in with your departmental or contractor account
              </p>
            </div>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 dark:bg-[#272727] border border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-200 flex items-start gap-3"
            >
              <PhWarningCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div className="space-y-1">
                <p className="caption-3">Authentication denied</p>
                <p className="caption-5">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Password Recovery Notice */}
          {recoveryNotice && (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-[#1F1F1F] border border-blue-200 dark:border-[#313131] text-blue-900 dark:text-blue-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <PhInfo className="w-5 h-5 shrink-0 text-[#2563EB] dark:text-blue-400" />
                <p className="caption-5 text-pretty">
                  Credential recovery is managed by your Platform administrator, or select a role preset below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecoveryNotice(false)}
                className="caption-3 underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Sign In Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="block caption-3 text-zinc-700 dark:text-[#D4D4D8]"
              >
                Official email address
              </label>
              <div className="relative">
                <PhEnvelope className="w-4 h-4 text-zinc-400 dark:text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className="w-full pl-10 pr-3 py-2 body-6 bg-zinc-50 dark:bg-[#1F1F1F] border border-zinc-200 dark:border-[#272727] rounded-lg text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-[#71717A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3FAC] dark:focus-visible:ring-[#2563EB] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="password"
                  className="block caption-3 text-zinc-700 dark:text-[#D4D4D8]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setRecoveryNotice((prev) => !prev)}
                  className="caption-4 text-[#1F3FAC] dark:text-blue-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded px-1"
                >
                  Forgot password
                </button>
              </div>
              <div className="relative">
                <PhLock className="w-4 h-4 text-zinc-400 dark:text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className="w-full pl-10 pr-10 py-2 body-6 bg-zinc-50 dark:bg-[#1F1F1F] border border-zinc-200 dark:border-[#272727] rounded-lg text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-[#71717A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3FAC] dark:focus-visible:ring-[#2563EB] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-white p-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <PhEyeSlash className="w-4 h-4" /> : <PhEye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-center">
              {loading ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="w-full sm:w-64 py-2 px-4 rounded-full bg-[#1F3FAC]/90 text-white button-sm flex items-center justify-center gap-3 animate-pulse"
                >
                  <span className="h-2 w-20 rounded bg-white/40" />
                  <span>Signing in</span>
                </div>
              ) : (
                <button
                  type="submit"
                  className="w-full sm:w-64 py-2 px-4 bg-[#1F3FAC] hover:bg-[#2563EB] active:scale-[0.98] text-white button-sm rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1F3FAC] touch-target"
                >
                  Sign in to platform
                </button>
              )}
            </div>
          </form>

          {/* Subtle Divider + Role Presets */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-3 caption-5 text-zinc-400 dark:text-[#71717A]">
              <span className="h-px flex-1 bg-zinc-200 dark:bg-[#272727]" />
              <span>or select a role preset</span>
              <span className="h-px flex-1 bg-zinc-200 dark:bg-[#272727]" />
            </div>

            <div className="p-2 rounded-2xl bg-zinc-50 dark:bg-[#1F1F1F] border border-zinc-200 dark:border-[#272727] grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ROLES.map((role, idx) => {
                const RoleIcon = role.icon;
                const isPicked = selectedDemoRole === role.id;
                const isFullRow = idx === DEMO_ROLES.length - 1;

                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => handleQuickFill(role)}
                    className={`${
                      isFullRow ? 'sm:col-span-2' : ''
                    } p-3 text-left rounded-lg border transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                      isPicked
                        ? 'bg-blue-50 dark:bg-[#313131] border-[#1F3FAC] dark:border-[#2563EB] text-zinc-900 dark:text-white'
                        : 'bg-white dark:bg-[#272727] hover:bg-zinc-100/70 dark:hover:bg-[#313131] border-zinc-200 dark:border-[#313131] text-zinc-900 dark:text-white'
                    }`}
                  >
                    <RoleIcon className={`w-4 h-4 shrink-0 ${role.iconColorClass}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="caption-3 text-zinc-900 dark:text-white truncate">
                          {role.label}
                        </p>
                        {isPicked && (
                          <PhCheck className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
                        )}
                      </div>
                      <p className="caption-5 text-zinc-500 dark:text-[#A1A1AA] truncate">
                        {role.shortTag}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="space-y-3">
          {policyNotice && (
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#1F1F1F] border border-zinc-200 dark:border-[#272727] flex items-center justify-between gap-4">
              <p className="caption-5 text-zinc-600 dark:text-[#A1A1AA]">
                Access sessions use stateless JSON web tokens with role verified routes and encrypted WorkerTrust audit trails.
              </p>
              <button
                type="button"
                onClick={() => setPolicyNotice(false)}
                className="caption-3 text-[#1F3FAC] dark:text-blue-400 hover:underline shrink-0"
              >
                Close
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center sm:justify-between gap-4 caption-5 text-zinc-500 dark:text-[#A1A1AA]">
            <span>Stateless portal session</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setPolicyNotice((p) => !p)}
                className="hover:text-zinc-900 dark:hover:text-white transition-colors duration-200 rounded"
              >
                Privacy policy
              </button>
              <button
                type="button"
                onClick={() => setPolicyNotice((p) => !p)}
                className="hover:text-zinc-900 dark:hover:text-white transition-colors duration-200 rounded"
              >
                Access terms
              </button>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
};
