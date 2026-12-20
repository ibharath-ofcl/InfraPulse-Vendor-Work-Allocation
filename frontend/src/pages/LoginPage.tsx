import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Eye, Settings } from 'lucide-react';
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
      <span className="text-xs xl:text-[13px] font-medium text-slate-600 dark:text-slate-300">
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
        className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 xl:px-4 xl:py-2 rounded-full bg-white/85 dark:bg-white/10 border border-slate-200/90 dark:border-white/15 text-xs xl:text-[13px] font-semibold text-slate-700 dark:text-slate-100 hover:bg-white dark:hover:bg-white/15 hover:shadow-md transition-colors shadow-xs"
      >
        <Settings className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#1F3FAC] dark:text-blue-400 transition-transform duration-300 group-hover:rotate-45" />
        <span>Settings</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <AnimatedDropdown className="absolute right-0 left-0 sm:left-auto top-full mt-2.5 w-full sm:w-[440px] max-h-[min(64vh,520px)] flex flex-col overflow-hidden rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/15 shadow-2xl z-50">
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
    <div className="font-geist relative min-h-screen flex items-center justify-center p-3 sm:p-5 lg:py-4 lg:px-6 text-zinc-900 dark:text-[#FAFAFA] overflow-x-hidden">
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
        className="relative z-10 w-full max-w-[1320px] xl:max-w-[1360px] flex flex-col gap-3.5 xl:gap-4"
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

        {/* Overlapping Twin Organic Stage: Desktop = Scaled Interlocking S-Curve Sculpture; Mobile = Clean Stack */}
        <div className="relative w-full flex flex-col gap-4 lg:block lg:h-[clamp(660px,74vh,820px)]">
          {/* Desktop Liquid Glass Background Vessels (clipped to exact sculptural paths) */}
          <div
            aria-hidden="true"
            className="hidden lg:block lg:absolute lg:inset-0 pointer-events-none select-none drop-shadow-[0_24px_60px_rgba(8,24,64,0.26)] dark:drop-shadow-[0_28px_72px_rgba(0,0,0,0.62)]"
          >
            {/* Big Left Organic Pebble Glass Backdrop */}
            <div className="absolute inset-0 infra-sculpture-left-clip liquid-glass-login-surface" />

            {/* Smaller Nestled Right Sculpted Teardrop Glass Backdrop */}
            <div className="absolute inset-0 infra-sculpture-right-clip bg-gradient-to-br from-[#173694]/[0.92] via-[#1C3FA8]/[0.88] to-[#0E2264]/[0.95] dark:from-[#0E1E52]/[0.92] dark:via-[#112666]/[0.86] dark:to-[#09153D]/[0.94] backdrop-blur-2xl backdrop-saturate-[185%]" />

            {/* Sculptural 3D Architectural Bevel Rim Matching Reference Frame */}
            <svg
              viewBox="0 0 1000 700"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="rim-left-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={resolvedTheme === 'dark' ? '#93C5FD' : '#FFFFFF'} stopOpacity="0.96" />
                  <stop offset="52%" stopColor={resolvedTheme === 'dark' ? '#3B82F6' : '#B4CEF6'} stopOpacity="0.68" />
                  <stop offset="100%" stopColor={resolvedTheme === 'dark' ? '#1E3A8A' : '#1F3FAC'} stopOpacity="0.52" />
                </linearGradient>
                <linearGradient id="rim-right-grad" x1="0.2" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E0ECFF" stopOpacity="0.92" />
                  <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.78" />
                </linearGradient>
              </defs>
              {/* Left Organic Pebble Sculpted Frame */}
              <path
                d="M 25 336 C 25 42, 280 10.5, 720 17.5 C 850 21, 900 77, 840 147 C 780 210, 630 280, 590 406 C 555 504, 565 609, 620 672 C 420 693, 60 644, 25 336 Z"
                fill="none"
                stroke="url(#rim-left-grad)"
                strokeWidth="10"
                strokeLinejoin="round"
              />
              <path
                d="M 25 336 C 25 42, 280 10.5, 720 17.5 C 850 21, 900 77, 840 147 C 780 210, 630 280, 590 406 C 555 504, 565 609, 620 672 C 420 693, 60 644, 25 336 Z"
                fill="none"
                stroke={resolvedTheme === 'dark' ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.95)'}
                strokeWidth="2"
              />

              {/* Nestled Right Teardrop Flame Sculpted Frame */}
              <path
                d="M 845 185.5 C 805 248.5, 665 308, 625 420 C 590 511, 605 609, 655 661.5 C 785 689.5, 965 581, 960 406 C 955 287, 900 224, 845 185.5 Z"
                fill="none"
                stroke="url(#rim-right-grad)"
                strokeWidth="9"
                strokeLinejoin="round"
              />
              <path
                d="M 845 185.5 C 805 248.5, 665 308, 625 420 C 590 511, 605 609, 655 661.5 C 785 689.5, 965 581, 960 406 C 955 287, 900 224, 845 185.5 Z"
                fill="none"
                stroke="rgba(255,255,255,0.58)"
                strokeWidth="2"
              />
            </svg>
          </div>

          {/* LEFT BIG SCULPTURAL PEBBLE CONTENT: Contour-Mapped Stack Hugging Exact Bezier Silhouette */}
          <main
            id="login-form"
            className="infra-login-pebble-mobile relative z-20 w-full rounded-[28px] p-5 sm:p-7 flex flex-col gap-4 lg:absolute lg:inset-0 lg:bg-transparent lg:border-0 lg:shadow-none lg:rounded-none lg:p-0 lg:pointer-events-none"
          >
            <div className="flex flex-col gap-4 lg:pointer-events-none lg:h-full lg:justify-between lg:pt-[5.5%] lg:pb-[5.2%]">
              {/* Row 1: Top Utility Strip (x 26%..77.5% inside curved upper arch & upper-right lobe) */}
              <div className="relative z-50 lg:pointer-events-none lg:pl-[26%] lg:pr-[22.5%]">
                <div className="lg:pointer-events-auto">
                  <LoginSettingsPopover />
                </div>
              </div>

              {/* Row 2: Upper Twin Columns — Sign-In Form Left (15.5%..49.5%) + Welcome Identity Right (51.5%..75.5%) */}
              <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.12fr_0.88fr] lg:items-start lg:gap-5 xl:gap-6 lg:pointer-events-none lg:pl-[15.5%] lg:pr-[24.5%]">
                {/* Right Welcome Identity Plaque (first on mobile, lifted upward into wide upper-right bay on desktop) */}
                <div className="order-1 lg:order-2 lg:pointer-events-auto flex flex-col items-center text-center space-y-1 lg:-mt-3 xl:-mt-5">
                  <BrandLogo size="lg" showText={true} showTagline={false} theme={resolvedTheme} />
                  <div className="space-y-1 pt-0.5">
                    <span className="inline-block text-xs xl:text-[13px] font-semibold tracking-wide text-[#1F3FAC] dark:text-blue-400">
                      Official Portal
                    </span>
                    <h2 className="text-xl xl:text-[25px] font-bold tracking-tight leading-tight text-slate-900 dark:text-white text-balance">
                      Welcome to InfraPulse
                    </h2>
                    <p className="text-xs xl:text-[13px] leading-snug text-slate-600 dark:text-slate-300 text-pretty max-w-[260px] mx-auto">
                      Sign in with your departmental or contractor account
                    </p>
                  </div>
                </div>

                {/* Left Email / Password Sign-In Form */}
                <div className="order-2 lg:order-1 lg:pointer-events-auto space-y-2">
                  {errorMessage && (
                    <div
                      role="alert"
                      className="p-2 rounded-xl bg-rose-50/90 dark:bg-rose-950/70 backdrop-blur-md border border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-200 flex items-start gap-2"
                    >
                      <PhWarningCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <p className="caption-3">Authentication denied</p>
                        <p className="caption-5">{errorMessage}</p>
                      </div>
                    </div>
                  )}

                  {recoveryNotice && (
                    <div className="p-2 rounded-xl bg-blue-50/90 dark:bg-slate-800/80 backdrop-blur-md border border-blue-200 dark:border-white/15 text-blue-900 dark:text-blue-200 flex items-start justify-between gap-2">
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

                  <form onSubmit={handleSubmit} noValidate className="space-y-2.5 xl:space-y-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="email"
                        className="block text-xs xl:text-[13px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Official email address
                      </label>
                      <div className="relative">
                        <PhEnvelope className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                          className="liquid-glass-pill-input w-full pl-10 pr-4 py-2 xl:py-2.5 text-[13px] xl:text-sm rounded-full text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3FAC] dark:focus-visible:ring-[#3B82F6] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="password"
                          className="block text-xs xl:text-[13px] font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => setRecoveryNotice((prev) => !prev)}
                          className="text-[11px] xl:text-xs font-medium text-[#1F3FAC] dark:text-blue-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded px-1"
                        >
                          Forgot password
                        </button>
                      </div>
                      <div className="relative">
                        <PhLock className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                          className="liquid-glass-pill-input w-full pl-10 pr-12 py-2 xl:py-2.5 text-[13px] xl:text-sm rounded-full text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3FAC] dark:focus-visible:ring-[#3B82F6] transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="liquid-glass-circle absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white w-7 h-7 xl:w-8 xl:h-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <PhEyeSlash className="w-3.5 h-3.5 xl:w-4 xl:h-4" /> : <PhEye className="w-3.5 h-3.5 xl:w-4 xl:h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="pt-1 flex justify-center">
                      {loading ? (
                        <div
                          role="status"
                          aria-live="polite"
                          className="w-full sm:w-52 py-2 xl:py-2.5 px-5 rounded-full bg-[#1F3FAC] text-white text-[13px] xl:text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(31,63,172,0.32)]"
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
                          className="w-full sm:w-52 py-2 xl:py-2.5 px-5 bg-[#1F3FAC]/[0.96] hover:bg-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_24px_rgba(31,63,172,0.32)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_12px_28px_rgba(37,99,235,0.44)] text-white text-[13px] xl:text-sm font-semibold rounded-full transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1F3FAC] touch-target"
                          contentClassName="relative z-10 w-full flex items-center justify-center"
                        >
                          Sign in to platform
                        </LiquidSpotlightButton>
                      )}
                    </div>
                  </form>
                </div>
              </div>

              {/* Row 3: Widest Middle Belly (x 10%..56.5%) — InfraPulse Public Vision Entry */}
              <div className="lg:pointer-events-none lg:pl-[10%] lg:pr-[43.5%]">
                <LiquidSpotlightCard
                  hoverEffect="soft"
                  spotlightTone="adaptive"
                  spotlightSize={280}
                  className="lg:pointer-events-auto group px-4 py-2.5 xl:px-5 xl:py-3 rounded-[22px] xl:rounded-[26px] bg-white/55 dark:bg-blue-950/35 hover:bg-white/80 dark:hover:bg-blue-950/55 border border-white/75 dark:border-blue-400/25 hover:border-[#1F3FAC]/40 dark:hover:border-blue-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-none hover:shadow-[0_10px_24px_rgba(31,63,172,0.12)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.4)] transition-colors"
                  contentClassName="relative z-10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs xl:text-[13.5px] font-semibold text-slate-900 dark:text-white">
                      InfraPulse Public Vision
                    </p>
                    <p className="text-[11px] xl:text-xs leading-snug text-slate-600 dark:text-slate-300 mt-0.5">
                      No login required to browse published projects
                    </p>
                  </div>
                  <Link
                    to="/public"
                    data-testid="explore-public-projects-link"
                    className="liquid-glass-capsule inline-flex items-center gap-1.5 px-3.5 py-1.5 xl:px-4 xl:py-2 rounded-full text-xs xl:text-[13px] font-semibold text-[#1F3FAC] dark:text-blue-300 hover:bg-[#1F3FAC] hover:text-white dark:hover:bg-blue-500 dark:hover:text-white hover:-translate-y-0.5 transition-all duration-200 shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Explore Public Projects</span>
                  </Link>
                </LiquidSpotlightCard>
              </div>

              {/* Row 4: Tapered Lower Bowl Role Presets (x 15.5%..54.5% keeping generous curve clearance) */}
              <div className="lg:pointer-events-none lg:pl-[15.5%] lg:pr-[45.5%]">
                <div className="space-y-2 lg:pointer-events-auto">
                  <div className="flex items-center gap-3 text-[11px] xl:text-xs text-slate-500 dark:text-slate-400 px-3">
                    <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/12" />
                    <span>or select an official role preset</span>
                    <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/12" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                          spotlightSize={220}
                          className={`group ${
                            isFullRow ? 'sm:col-span-2 sm:w-[56%] sm:mx-auto rounded-full' : 'rounded-full'
                          } px-3.5 py-2 xl:px-4 xl:py-2.5 text-left border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                            isPicked
                              ? 'bg-white/95 dark:bg-blue-500/25 border-[#1F3FAC] dark:border-blue-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_rgba(31,63,172,0.16)] text-slate-900 dark:text-white'
                              : 'bg-white/70 dark:bg-white/[0.06] hover:bg-white/95 dark:hover:bg-white/[0.12] hover:border-blue-300/80 dark:hover:border-blue-400/35 border-white/80 dark:border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-none hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)] dark:hover:shadow-[0_12px_26px_rgba(0,0,0,0.36)] text-slate-900 dark:text-white'
                          }`}
                          contentClassName="relative z-10 w-full flex items-center gap-2.5"
                        >
                          <motion.span
                            whileHover={{ rotate: -6, scale: 1.15 }}
                            transition={APPLE_SPRING}
                            className="shrink-0"
                          >
                            <RoleIcon className={`w-4 h-4 ${role.iconColorClass}`} />
                          </motion.span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <p className="text-xs xl:text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                                {role.label}
                              </p>
                              {isPicked && (
                                <motion.span
                                  initial={{ scale: 0.5, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  transition={APPLE_SPRING}
                                  className="shrink-0"
                                >
                                  <PhCheck className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#1F3FAC] dark:text-blue-400" />
                                </motion.span>
                              )}
                            </div>
                            <p className="text-[11px] xl:text-[11.5px] leading-tight text-slate-600 dark:text-slate-300 truncate">
                              {role.shortTag}
                            </p>
                          </div>
                        </LiquidSpotlightButton>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 5: Bottom Bowl Centered Footer Links (x 28%..57%, center 42.5% above lower curve) */}
              <footer className="lg:pointer-events-none lg:pl-[28%] lg:pr-[43%]">
                <div className="space-y-1.5 lg:pointer-events-auto">
                {policyNotice && (
                  <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-white/75 dark:border-white/12 flex items-center justify-between gap-3 shadow-lg">
                    <p className="text-[11px] xl:text-xs text-slate-700 dark:text-slate-300">
                      Stateless portal sessions use JSON web tokens with role-verified routes and encrypted WorkerTrust audit trails.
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

                <div className="flex items-center justify-center gap-6 text-[11px] xl:text-xs text-slate-600 dark:text-slate-300">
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

          {/* RIGHT SMALLER SCULPTED FLAME / TEARDROP CONTENT: Seamless Holographic Showcase Inside Cobalt Teardrop */}
          <aside className="infra-login-petal-mobile relative z-10 w-full rounded-[28px] p-5 sm:p-7 text-white flex flex-col items-center text-center gap-3 lg:static lg:inset-0 lg:bg-transparent lg:border-0 lg:shadow-none lg:rounded-none lg:p-0 lg:pointer-events-none">
            {/* Ambient Luminous Halo inside Droplet Belly */}
            <div
              aria-hidden="true"
              className="hidden lg:block lg:absolute lg:left-[64%] lg:w-[29%] lg:top-[44%] lg:h-[34%] rounded-full bg-blue-400/20 blur-2xl pointer-events-none"
            />

            {/* Dedicated Floating Hologram Carousel Centered in Widest Droplet Belly (x 63.5%..94%, center 78.75%) */}
            <div
              className="w-full lg:pointer-events-auto lg:absolute lg:left-[63.5%] lg:w-[30.5%] lg:top-[38%] lg:bottom-[20%] flex items-center justify-center"
              onMouseEnter={() => setCarouselPaused(true)}
              onMouseLeave={() => setCarouselPaused(false)}
            >
              <div className="relative w-full max-w-[300px] xl:max-w-[380px] flex items-center justify-center px-8 xl:px-10">
                {/* Prev Chevron cleanly on Left Edge inside Droplet Belly */}
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                  aria-label="Previous showcase slide"
                  className="w-8 h-8 xl:w-9 xl:h-9 rounded-full bg-white/10 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white/90 hover:text-white transition-all absolute left-0.5 top-1/2 -translate-y-1/2 z-30 backdrop-blur-md shadow-sm"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <LiquidSpotlightCard
                  hoverEffect="tilt"
                  spotlightTone="cobalt"
                  spotlightSize={290}
                  rimGlow={false}
                  className="group w-full max-w-[235px] xl:max-w-[295px] aspect-square rounded-full bg-transparent"
                  contentClassName="relative z-10 w-full h-full"
                >
                  <button
                    type="button"
                    onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
                    aria-label={`Advance project showcase (${currentSlide.title})`}
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(circle at 50% 50%, #000000 54%, rgba(0,0,0,0.82) 70%, rgba(0,0,0,0.20) 87%, transparent 98%)',
                      maskImage:
                        'radial-gradient(circle at 50% 50%, #000000 54%, rgba(0,0,0,0.82) 70%, rgba(0,0,0,0.20) 87%, transparent 98%)',
                    }}
                    className="relative w-full h-full overflow-hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                  >
                    {HERO_SLIDES.map((slide, idx) => (
                      <img
                        key={slide.title}
                        src={slide.image}
                        alt={slide.alt}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        className={`absolute inset-0 w-full h-full object-cover scale-[1.06] select-none transition-all duration-700 ease-out motion-reduce:transition-none group-hover:scale-[1.10] ${
                          idx === activeSlide ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                        }`}
                      />
                    ))}
                  </button>
                </LiquidSpotlightCard>

                {/* Next Chevron cleanly on Right Edge inside Droplet Belly */}
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
                  aria-label="Next showcase slide"
                  className="w-8 h-8 xl:w-9 xl:h-9 rounded-full bg-white/10 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white/90 hover:text-white transition-all absolute right-0.5 top-1/2 -translate-y-1/2 z-30 backdrop-blur-md shadow-sm"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tapered Base Controls centered inside deepest droplet floor (x 64.5%..84%, center 74.25%, bottom 13.5%) */}
            <div className="lg:pointer-events-auto lg:absolute lg:left-[64.5%] lg:w-[19.5%] lg:bottom-[13.5%] flex flex-col items-center gap-2">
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
                      className={`h-1.5 xl:h-2 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF] ${
                        isSelected ? 'w-6 xl:w-7 bg-[#FFFFFF]' : 'w-1.5 xl:w-2 bg-[#FFFFFF]/45 hover:bg-[#FFFFFF]/80'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] xl:text-xs font-medium text-blue-100/80">
                Release 1.1.0
              </span>
            </div>
          </aside>
        </div>

        {/* BOTTOM ARCHITECTURAL PEDESTAL: Cities, Highways & Bridges + Live Synchronized Information Band */}
        <LoginInfraHorizonPlinth
          activeSlideIndex={activeSlide}
          totalSlides={HERO_SLIDES.length}
          slideTitle={currentSlide.title}
          slideDescription={currentSlide.description}
          highlights={currentSlide.highlights}
          onHoverChange={setCarouselPaused}
        />
      </motion.div>
    </div>
  );
};
