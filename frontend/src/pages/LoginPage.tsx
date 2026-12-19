import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Eye, GitBranch, Layers, MapPin, Settings, ShieldCheck } from 'lucide-react';
import { LoginInfraHorizonPlinth } from '../components/auth/LoginInfraHorizonPlinth';
import { useAuth } from '../auth/useAuth';
import { UserRole } from '../types';
import { BrandLogo } from '../components/common/BrandLogo';
import { ThemeSwitcher } from '../components/common/ThemeSwitcher';
import { BackgroundWallpaperToggle } from '../components/settings/BackgroundWallpaperToggle';
import { LanguageSelector } from '../components/settings/LanguageSelector';
import {
  APPLE_EASE,
  APPLE_SNAPPY_SPRING,
  APPLE_SPRING,
  AnimatedDropdown,
  LiquidSpotlightButton,
  LiquidSpotlightCard,
} from '../components/common/MotionPrimitives';
import { useTheme } from '../context/ThemeContext';
import heroIllustration from '../assets/login-hero-illustration.jpg';
import heroDependencyClearance from '../assets/hero-dependency-clearance.jpg';
import heroWorkerTrustQa from '../assets/hero-workertrust-qa.jpg';
import heroCommandMilestones from '../assets/hero-command-milestones.jpg';
import infrapulseBackdrop from '../assets/infrapulse-liquid-backdrop.jpg';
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
  image: string;
  alt: string;
  title: string;
  description: string;
  highlights: Array<{ label: string; detail: string }>;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    image: heroIllustration,
    alt: 'Municipal work zone map grid showing underground fiber conduits, location marker, and civil field engineer',
    title: 'Municipal work zone coordination',
    description:
      'Allocate PIN code utility corridors across empanelled civil contractors without zone overlap or scheduling collisions.',
    highlights: [
      { label: 'Zone Control', detail: 'PIN-Locked Corridors' },
      { label: 'Allocation', detail: 'Zero Contractor Overlap' },
    ],
  },
  {
    image: heroDependencyClearance,
    alt: 'Three-stage sequential infrastructure clearance diagram showing trenching, optical fiber ducting, and road restoration',
    title: 'Sequential dependency clearance',
    description:
      'Enforce upstream prerequisites from excavated utility trenching through fiber conduit bracing before surface paving begins.',
    highlights: [
      { label: 'Work Order DAG', detail: 'Trenching to Paving' },
      { label: 'Gate Validation', detail: 'Upstream Clearances' },
    ],
  },
  {
    image: heroWorkerTrustQa,
    alt: 'Field QA engineer scanning a WorkerTrust QR credential beside safety barriers around an open utility trench',
    title: 'Visual QA and WorkerTrust safety',
    description:
      'Combine geotagged site inspection verification with WorkerTrust credentials, safety barriers, and opaque QR gate check-ins.',
    highlights: [
      { label: 'Identity Gate', detail: 'Video KYC & QR Pass' },
      { label: 'Site Review', detail: 'Geotagged Evidence' },
    ],
  },
  {
    image: heroCommandMilestones,
    alt: 'Elevated urban road and utility telemetry network with verified financial escrow shield emblem',
    title: 'Command telemetry and milestone escrow',
    description:
      'Monitor active corridor health, triage operational alerts, and release contractor milestones after verified engineering approval.',
    highlights: [
      { label: 'Command View', detail: 'Portfolio Telemetry' },
      { label: 'Finance Gate', detail: 'Verified Escrow Pay' },
    ],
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

const LoginSettingsPopover: React.FC = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative w-full flex items-center justify-between gap-4" ref={ref}>
      <span className="caption-4 text-slate-600 dark:text-slate-300">
        Authorized operator portal
      </span>

      <motion.button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open Display Settings"
        whileHover={{ y: -1.5, scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        transition={APPLE_SPRING}
        className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 border border-slate-200/90 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-100 hover:bg-white dark:hover:bg-white/15 hover:shadow-md transition-colors shadow-xs"
      >
        <Settings className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 transition-transform duration-300 group-hover:rotate-45" />
        <span>Settings</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <AnimatedDropdown className="absolute left-0 right-0 top-full mt-3 w-full max-h-[min(64vh,530px)] flex flex-col overflow-hidden rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/15 shadow-2xl z-50">
            <div
              role="dialog"
              aria-label="Portal Display Settings"
              className="flex flex-col min-h-0 flex-1"
            >
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    Portal Appearance &amp; Glass Settings
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    Choose display theme, glass clarity, wallpaper, and language
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3 py-1 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700 shrink-0"
                >
                  Done
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 space-y-3">
                <ThemeSwitcher variant="cards" compact />
                <BackgroundWallpaperToggle compact />
                <LanguageSelector variant="compact" />
              </div>
            </div>
          </AnimatedDropdown>
        )}
      </AnimatePresence>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { resolvedTheme, siteSettings } = useTheme();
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
  const [carouselPaused, setCarouselPaused] = useState(false);

  useEffect(() => {
    if (carouselPaused) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [carouselPaused]);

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
    <div className="font-geist relative min-h-screen flex items-center justify-center p-4 sm:p-5 lg:py-5 lg:px-8 text-zinc-900 dark:text-[#FAFAFA] overflow-x-hidden">
      {/* Dual-Mode Civil Infrastructure Backdrop Matching Authenticated Shell */}
      <div
        aria-hidden="true"
        data-wallpaper-container="login"
        className={`fixed inset-0 z-0 pointer-events-none select-none overflow-hidden transition-colors duration-300 ${
          siteSettings.showBackgroundWallpaper
            ? 'bg-[#DCE6F5] dark:bg-[#050C1B]'
            : 'bg-[#F1F5F9] dark:bg-[#090E1A]'
        }`}
      >
        {siteSettings.showBackgroundWallpaper && (
          <>
            <img
              src={infrapulseBackdrop}
              alt=""
              data-wallpaper-layer="true"
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover object-center transition-all duration-500 ease-out brightness-[1.08] contrast-[0.95] saturate-[1.04] dark:brightness-[0.80] dark:contrast-[1.06] dark:saturate-[1.12]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#DCE8F8]/26 via-[#E8F0FB]/16 to-[#EEF3FB]/34 dark:from-[#040B1B]/52 dark:via-[#061128]/38 dark:to-[#040A18]/60 transition-colors duration-300" />
          </>
        )}
      </div>

      <a
        href="#login-form"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-[#2563EB] focus:text-white caption-3"
      >
        Skip to sign in form
      </a>

      {/* Sculptural Twin-Vessel Liquid Glass Stage + Bottom Architectural Horizon Pedestal */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.36, ease: APPLE_EASE }}
        className="relative z-10 w-full max-w-[1160px] flex flex-col gap-3.5"
      >
        {/* Normalized SVG Clip Paths & 3D Sculpted Bevel Frame Matching Twin Organic Reference */}
        <svg
          aria-hidden="true"
          width="0"
          height="0"
          className="absolute pointer-events-none"
        >
          <defs>
            <clipPath id="infra-left-pebble-clip" clipPathUnits="objectBoundingBox">
              <path d="M 0.025 0.48 C 0.025 0.06, 0.28 0.015, 0.72 0.025 C 0.85 0.03, 0.90 0.11, 0.84 0.21 C 0.78 0.30, 0.63 0.40, 0.59 0.58 C 0.555 0.72, 0.565 0.87, 0.62 0.96 C 0.42 0.99, 0.06 0.92, 0.025 0.48 Z" />
            </clipPath>
            <clipPath id="infra-right-teardrop-clip" clipPathUnits="objectBoundingBox">
              <path d="M 0.845 0.265 C 0.805 0.355, 0.665 0.44, 0.625 0.60 C 0.59 0.73, 0.605 0.87, 0.655 0.945 C 0.785 0.985, 0.965 0.83, 0.96 0.58 C 0.955 0.41, 0.90 0.32, 0.845 0.265 Z" />
            </clipPath>
          </defs>
        </svg>

        {/* Overlapping Twin Organic Stage: Desktop = Exact Interlocking S-Curve Sculpture; Mobile = Clean Stack */}
        <div className="relative w-full flex flex-col gap-4 lg:block lg:h-[730px]">
          {/* Desktop Liquid Glass Background Vessels (clipped to exact sculptural paths) */}
          <div
            aria-hidden="true"
            className="hidden lg:block lg:absolute lg:inset-0 pointer-events-none select-none drop-shadow-[0_24px_60px_rgba(8,24,64,0.28)] dark:drop-shadow-[0_28px_72px_rgba(0,0,0,0.64)]"
          >
            {/* Big Left Organic Pebble Glass Backdrop */}
            <div className="absolute inset-0 infra-sculpture-left-clip liquid-glass-login-surface" />

            {/* Smaller Nestled Right Sculpted Teardrop Glass Backdrop */}
            <div className="absolute inset-0 infra-sculpture-right-clip bg-gradient-to-br from-[#183896]/[0.92] via-[#1C3FA8]/[0.86] to-[#11276E]/[0.94] dark:from-[#0E1E52]/[0.90] dark:via-[#112666]/[0.84] dark:to-[#09153D]/[0.92] backdrop-blur-2xl backdrop-saturate-[185%]" />

            {/* Sculptural 3D Architectural Bevel Rim Matching Reference Frame */}
            <svg
              viewBox="0 0 1000 700"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="rim-left-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={resolvedTheme === 'dark' ? '#93C5FD' : '#FFFFFF'} stopOpacity="0.96" />
                  <stop offset="52%" stopColor={resolvedTheme === 'dark' ? '#3B82F6' : '#B4CEF6'} stopOpacity="0.72" />
                  <stop offset="100%" stopColor={resolvedTheme === 'dark' ? '#1E3A8A' : '#1F3FAC'} stopOpacity="0.58" />
                </linearGradient>
                <linearGradient id="rim-right-grad" x1="0.2" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E0ECFF" stopOpacity="0.94" />
                  <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.58" />
                  <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.82" />
                </linearGradient>
              </defs>
              {/* Left Organic Pebble Sculpted Frame */}
              <path
                d="M 25 336 C 25 42, 280 10.5, 720 17.5 C 850 21, 900 77, 840 147 C 780 210, 630 280, 590 406 C 555 504, 565 609, 620 672 C 420 693, 60 644, 25 336 Z"
                fill="none"
                stroke="url(#rim-left-grad)"
                strokeWidth="14"
                strokeLinejoin="round"
              />
              <path
                d="M 25 336 C 25 42, 280 10.5, 720 17.5 C 850 21, 900 77, 840 147 C 780 210, 630 280, 590 406 C 555 504, 565 609, 620 672 C 420 693, 60 644, 25 336 Z"
                fill="none"
                stroke={resolvedTheme === 'dark' ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.96)'}
                strokeWidth="3"
              />

              {/* Nestled Right Teardrop Flame Sculpted Frame */}
              <path
                d="M 845 185.5 C 805 248.5, 665 308, 625 420 C 590 511, 605 609, 655 661.5 C 785 689.5, 965 581, 960 406 C 955 287, 900 224, 845 185.5 Z"
                fill="none"
                stroke="url(#rim-right-grad)"
                strokeWidth="13"
                strokeLinejoin="round"
              />
              <path
                d="M 845 185.5 C 805 248.5, 665 308, 625 420 C 590 511, 605 609, 655 661.5 C 785 689.5, 965 581, 960 406 C 955 287, 900 224, 845 185.5 Z"
                fill="none"
                stroke="rgba(255,255,255,0.62)"
                strokeWidth="2.5"
              />
            </svg>
          </div>

          {/* LEFT BIG SCULPTURAL PEBBLE CONTENT: Adapted Row-by-Row to Follow Exact Curve Contour */}
          <main
            id="login-form"
            className="infra-login-pebble-mobile relative z-20 w-full rounded-[28px] p-5 sm:p-7 flex flex-col gap-4 lg:static lg:inset-0 lg:bg-transparent lg:border-0 lg:shadow-none lg:rounded-none lg:p-0 lg:pointer-events-none"
          >
            {/* Band 1: Top Utility Bar spanning broad upper arch (Authorized Portal left -> Settings tucked into upper-right shoulder) */}
            <div className="relative z-50 lg:pointer-events-auto lg:absolute lg:top-[6.8%] lg:left-[23%] lg:w-[55%]">
              <LoginSettingsPopover />
            </div>

            {/* Upper-Right Wing Identity Plaque (Image 2 empty curve filled cleanly with Image 3 header!) */}
            <div className="lg:pointer-events-auto lg:absolute lg:left-[49.5%] lg:w-[26%] lg:top-[13.5%] flex flex-col items-center text-center space-y-1.5 px-1">
              <BrandLogo size="md" showText={true} showTagline={false} theme={resolvedTheme} />
              <div className="space-y-0.5 pt-0.5">
                <span className="inline-block text-[11px] font-semibold tracking-wide text-[#1F3FAC] dark:text-blue-400">
                  Official Portal
                </span>
                <h2 className="text-lg xl:text-[21px] font-bold tracking-tight leading-tight text-slate-900 dark:text-white text-balance">
                  Welcome to InfraPulse
                </h2>
                <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300 text-pretty max-w-[245px] mx-auto">
                  Sign in with your departmental or contractor account
                </p>
              </div>
            </div>

            {/* Contour-Aligned Left Sign-In Flow (Single vertical stack with per-section padding hugging the pebble boundary) */}
            <div className="flex flex-col space-y-3 lg:pointer-events-auto lg:absolute lg:left-[7%] lg:w-[49%] lg:top-[15%] lg:bottom-[6.5%] lg:justify-between">
              {/* Upper-Left Belly: Error/Recovery Notices + Email/Password Sign-In Form */}
              <div className="space-y-2.5 lg:pl-[12%] lg:pr-[16%]">
                {/* Error Banner */}
                {errorMessage && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/70 backdrop-blur-md border border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-200 flex items-start gap-2"
                  >
                    <PhWarningCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    <div className="space-y-0.5 min-w-0">
                      <p className="caption-3">Authentication denied</p>
                      <p className="caption-5">{errorMessage}</p>
                    </div>
                  </div>
                )}

                {/* Password Recovery Notice */}
                {recoveryNotice && (
                  <div className="p-2.5 rounded-xl bg-blue-50/90 dark:bg-slate-800/80 backdrop-blur-md border border-blue-200 dark:border-white/15 text-blue-900 dark:text-blue-200 flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <PhInfo className="w-4 h-4 shrink-0 text-[#2563EB] dark:text-blue-400 mt-0.5" />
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

                <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="email"
                      className="block caption-3 text-slate-700 dark:text-slate-200"
                    >
                      Official email address
                    </label>
                    <div className="relative">
                      <PhEnvelope className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="liquid-glass-pill-input w-full pl-10 pr-4 py-2 body-6 rounded-full text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3FAC] dark:focus-visible:ring-[#3B82F6] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="password"
                        className="block caption-3 text-slate-700 dark:text-slate-200"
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
                      <PhLock className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="liquid-glass-pill-input w-full pl-10 pr-11 py-2 body-6 rounded-full text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3FAC] dark:focus-visible:ring-[#3B82F6] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="liquid-glass-circle absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white w-7 h-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <PhEyeSlash className="w-3.5 h-3.5" /> : <PhEye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-1 flex justify-center">
                    {loading ? (
                      <div
                        role="status"
                        aria-live="polite"
                        className="w-full sm:w-60 py-2 px-4 rounded-full bg-[#1F3FAC] text-white button-sm flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(31,63,172,0.32)]"
                      >
                        <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                        <span>Verifying access</span>
                      </div>
                    ) : (
                      <LiquidSpotlightButton
                        type="submit"
                        hoverEffect="soft"
                        spotlightTone="cobalt"
                        spotlightSize={240}
                        className="w-full sm:w-60 py-2 px-4 bg-[#1F3FAC]/[0.96] hover:bg-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_24px_rgba(31,63,172,0.32)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_12px_28px_rgba(37,99,235,0.44)] text-white button-sm rounded-full transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1F3FAC] touch-target"
                        contentClassName="relative z-10 w-full flex items-center justify-center"
                      >
                        Sign in to platform
                      </LiquidSpotlightButton>
                    )}
                  </div>
                </form>
              </div>

              {/* Widest Mid-Belly Row: InfraPulse Public Vision Entry */}
              <div className="lg:pl-[6%] lg:pr-[4%]">
                <LiquidSpotlightCard
                  hoverEffect="soft"
                  spotlightTone="adaptive"
                  spotlightSize={280}
                  className="group p-3 rounded-3xl bg-blue-50/75 dark:bg-blue-950/35 hover:bg-blue-50/95 dark:hover:bg-blue-950/55 border border-blue-200/80 dark:border-blue-400/25 hover:border-[#1F3FAC]/45 dark:hover:border-blue-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-none hover:shadow-[0_12px_28px_rgba(31,63,172,0.14)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.4)] transition-colors"
                  contentClassName="relative z-10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="caption-3 text-slate-900 dark:text-white">
                      InfraPulse Public Vision
                    </p>
                    <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300 mt-0.5">
                      No login required to browse published projects
                    </p>
                  </div>
                  <Link
                    to="/public"
                    data-testid="explore-public-projects-link"
                    className="liquid-glass-capsule inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[#1F3FAC] dark:text-blue-300 hover:bg-[#1F3FAC] hover:text-white dark:hover:bg-blue-500 dark:hover:text-white hover:-translate-y-0.5 transition-all duration-200 shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>Explore Public Projects</span>
                  </Link>
                </LiquidSpotlightCard>
              </div>

              {/* Lower Bowl: Tapered Role Presets Grid (well inside bottom curves!) */}
              <div className="space-y-2 lg:pl-[15%] lg:pr-[7%]">
                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 px-3">
                  <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/12" />
                  <span>or select an official role preset</span>
                  <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/12" />
                </div>

                <div className="liquid-glass-panel p-2 rounded-[26px] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {DEMO_ROLES.map((role, idx) => {
                    const RoleIcon = role.icon;
                    const isPicked = selectedDemoRole === role.id;
                    const isFullRow = idx === DEMO_ROLES.length - 1;

                    return (
                      <LiquidSpotlightButton
                        key={role.id}
                        type="button"
                        onClick={() => handleQuickFill(role)}
                        ariaPressed={isPicked}
                        hoverEffect="lift"
                        spotlightTone="adaptive"
                        spotlightSize={200}
                        className={`group ${
                          isFullRow ? 'sm:col-span-2 sm:w-3/4 sm:mx-auto rounded-full' : 'rounded-full'
                        } px-3 py-1.5 text-left border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                          isPicked
                            ? 'bg-white/95 dark:bg-blue-500/25 border-[#1F3FAC] dark:border-blue-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_rgba(31,63,172,0.16)] text-slate-900 dark:text-white'
                            : 'bg-white/65 dark:bg-white/[0.06] hover:bg-white/95 dark:hover:bg-white/[0.12] hover:border-blue-300/80 dark:hover:border-blue-400/35 border-white/75 dark:border-white/12 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)] dark:hover:shadow-[0_12px_26px_rgba(0,0,0,0.36)] text-slate-900 dark:text-white'
                        }`}
                        contentClassName="relative z-10 w-full flex items-center gap-2"
                      >
                        <motion.span
                          whileHover={{ rotate: -6, scale: 1.15 }}
                          transition={APPLE_SPRING}
                          className="shrink-0"
                        >
                          <RoleIcon className={`w-3.5 h-3.5 ${role.iconColorClass}`} />
                        </motion.span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="text-[11.5px] font-semibold text-slate-900 dark:text-white truncate">
                              {role.label}
                            </p>
                            {isPicked && (
                              <motion.span
                                initial={{ scale: 0.5, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={APPLE_SPRING}
                                className="shrink-0"
                              >
                                <PhCheck className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400" />
                              </motion.span>
                            )}
                          </div>
                          <p className="text-[10.5px] leading-tight text-slate-600 dark:text-slate-300 truncate">
                            {role.shortTag}
                          </p>
                        </div>
                      </LiquidSpotlightButton>
                    );
                  })}
                </div>
              </div>

              {/* Rounded Bottom Cradle Footer (cleanly below Role Presets and comfortably above bottom rim) */}
              <footer className="space-y-1.5 pt-1 lg:pl-[25%] lg:pr-[6%]">
                {policyNotice && (
                  <div className="p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/75 dark:border-white/12 flex items-center justify-between gap-3 shadow-lg">
                    <p className="text-[11px] text-slate-700 dark:text-slate-300">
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

                <div className="flex flex-wrap items-center justify-center sm:justify-between gap-3 text-[11px] text-slate-700 dark:text-slate-300">
                  <span>Stateless portal session</span>
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => setPolicyNotice((p) => !p)}
                      className="hover:text-slate-900 dark:hover:text-white transition-colors duration-200 rounded"
                    >
                      Privacy policy
                    </button>
                    <button
                      type="button"
                      onClick={() => setPolicyNotice((p) => !p)}
                      className="hover:text-slate-900 dark:hover:text-white transition-colors duration-200 rounded"
                    >
                      Access terms
                    </button>
                  </div>
                </div>
              </footer>
            </div>
          </main>

          {/* RIGHT SMALLER SCULPTED FLAME / TEARDROP CONTENT: Tapered Into Upper Tip & Widened Through Belly */}
          <aside className="infra-login-petal-mobile relative z-10 w-full rounded-[28px] p-5 sm:p-7 text-white flex flex-col items-center text-center gap-3 lg:static lg:inset-0 lg:bg-transparent lg:border-0 lg:shadow-none lg:rounded-none lg:p-0 lg:pointer-events-none">
            {/* Upper Tapered Neck Tag (sits inside the sloped upper flame cone: x 75%..91%, y 39.5%) */}
            <div className="lg:pointer-events-auto lg:absolute lg:left-[75%] lg:w-[16%] lg:top-[39.5%] flex items-center justify-between gap-1.5 text-[10.5px] font-semibold text-blue-100">
              <span className="inline-flex items-center gap-1 truncate">
                <Layers className="w-3 h-3 text-blue-200 shrink-0" />
                <span>Showcase</span>
              </span>
              <span className="font-mono text-blue-100/90 shrink-0">
                0{activeSlide + 1}/0{HERO_SLIDES.length}
              </span>
            </div>

            {/* Interactive Contoured Image Frame (centered along x 68.5%..93%, y 44%) */}
            <div
              className="lg:pointer-events-auto lg:absolute lg:left-[68.5%] lg:w-[24.5%] lg:top-[44%] flex flex-col items-center"
              onMouseEnter={() => setCarouselPaused(true)}
              onMouseLeave={() => setCarouselPaused(false)}
            >
              <div className="relative w-full max-w-[195px]">
                <LiquidSpotlightCard
                  hoverEffect="tilt"
                  spotlightTone="cobalt"
                  spotlightSize={250}
                  className="group w-full aspect-[4/3] rounded-[24px] lg:rounded-tl-[44px] lg:rounded-tr-[22px] lg:rounded-br-[22px] lg:rounded-bl-[36px] bg-[#1F3FAC] border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_14px_34px_rgba(6,16,52,0.4)] hover:shadow-[0_20px_42px_rgba(6,16,52,0.55)]"
                  contentClassName="relative z-10 w-full h-full"
                >
                  <button
                    type="button"
                    onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
                    aria-label={`Advance project showcase (${currentSlide.title})`}
                    className="relative w-full h-full overflow-hidden rounded-[24px] lg:rounded-tl-[44px] lg:rounded-tr-[22px] lg:rounded-br-[22px] lg:rounded-bl-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                  >
                    {HERO_SLIDES.map((slide, idx) => (
                      <img
                        key={slide.title}
                        src={slide.image}
                        alt={slide.alt}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        className={`absolute inset-0 w-full h-full object-cover select-none transition-all duration-700 ease-out motion-reduce:transition-none group-hover:scale-[1.035] ${
                          idx === activeSlide ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                        }`}
                      />
                    ))}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-tr from-transparent via-white/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    />
                  </button>
                </LiquidSpotlightCard>

                {/* Prev / Next Orbs nested along frame sides */}
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                  aria-label="Previous showcase slide"
                  className="w-7 h-7 rounded-full bg-slate-950/55 hover:bg-slate-950/80 border border-white/30 flex items-center justify-center text-white transition-colors absolute -left-2.5 top-1/2 -translate-y-1/2 z-20 backdrop-blur-md"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
                  aria-label="Next showcase slide"
                  className="w-7 h-7 rounded-full bg-slate-950/55 hover:bg-slate-950/80 border border-white/30 flex items-center justify-center text-white transition-colors absolute -right-2.5 top-1/2 -translate-y-1/2 z-20 backdrop-blur-md"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Wide Belly Info Representation (x 64%..92%, y 65.5%) */}
            <motion.div
              key={activeSlide}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: APPLE_EASE }}
              className="w-full lg:pointer-events-auto lg:absolute lg:left-[64%] lg:w-[27.5%] lg:top-[65.5%] space-y-2 text-center"
              onMouseEnter={() => setCarouselPaused(true)}
              onMouseLeave={() => setCarouselPaused(false)}
            >
              <div className="space-y-1">
                <h1 className="text-sm font-semibold leading-tight text-white text-balance">
                  {currentSlide.title}
                </h1>
                <p className="text-[11px] leading-snug text-blue-100/95 line-clamp-2 text-pretty">
                  {currentSlide.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-left">
                {currentSlide.highlights.map((item, idx) => (
                  <div
                    key={item.label}
                    className="px-2.5 py-1.5 rounded-xl bg-white/12 border border-white/20 backdrop-blur-md space-y-0.5"
                  >
                    <div className="flex items-center gap-1 text-[9.5px] font-semibold text-blue-200">
                      {idx === 0 ? (
                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                      ) : idx === 1 && activeSlide === 1 ? (
                        <GitBranch className="w-2.5 h-2.5 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                      )}
                      <span className="truncate">{item.label}</span>
                    </div>
                    <p className="text-[10.5px] font-semibold text-white truncate">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Tapered Base Controls: Dots + Release pill inside bottom droplet base (x 66%..86%, bottom 8.5%) */}
            <div className="lg:pointer-events-auto lg:absolute lg:left-[66.5%] lg:w-[19%] lg:bottom-[7.5%] flex flex-col items-center gap-1.5">
              <div
                className="flex items-center justify-center gap-1.5"
                role="tablist"
                aria-label="Platform overview slides"
              >
                {HERO_SLIDES.map((slide, idx) => {
                  const isSelected = idx === activeSlide;
                  return (
                    <motion.button
                      key={slide.title}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                      onClick={() => setActiveSlide(idx)}
                      whileHover={{ scale: 1.25 }}
                      whileTap={{ scale: 0.92 }}
                      transition={APPLE_SNAPPY_SPRING}
                      className={`h-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF] ${
                        isSelected ? 'w-6 bg-[#FFFFFF]' : 'w-1.5 bg-[#FFFFFF]/45 hover:bg-[#FFFFFF]/80'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-[10px] font-medium text-blue-100/80">
                Release 1.1.0
              </span>
            </div>
          </aside>
        </div>

        {/* BOTTOM ARCHITECTURAL PEDESTAL: Fancy Urban Skyline, Highways & Cable-Stayed Bridges */}
        <LoginInfraHorizonPlinth />
      </motion.div>
    </div>
  );
};
