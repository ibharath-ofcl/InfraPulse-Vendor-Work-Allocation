import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useOutlet } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
  Variants,
} from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';

export const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export const APPLE_SPRING = {
  type: 'spring' as const,
  stiffness: 390,
  damping: 32,
  mass: 0.85,
};

export const APPLE_SNAPPY_SPRING = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 34,
};

export const STAGGER_CONTAINER_VARIANTS: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.975 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.32, ease: APPLE_EASE },
  },
};

export interface RouteMotionVector {
  axis: 'x' | 'y';
  dir: 1 | -1;
}

const ROUTE_RANK_ORDER: Array<[string, number]> = [
  ['/overview', 0],
  ['/command-center', 1],
  ['/projects', 2],
  ['/vendors', 3],
  ['/work-zones', 4],
  ['/work-allocation', 5],
  ['/work-assignments', 5],
  ['/work-dependencies', 6],
  ['/intelligence', 7],
  ['/nano-studio', 8],
  ['/workertrust', 9],
  ['/my-work', 10],
  ['/my-corrective-actions', 11],
  ['/quality-inspection', 12],
  ['/human-review', 13],
  ['/corrective-actions', 14],
  ['/evidence', 15],
  ['/milestones', 16],
  ['/analytics', 17],
  ['/reports', 18],
  ['/audit-trail', 19],
  ['/audit-logs', 19],
  ['/users', 20],
  ['/profile', 21],
  ['/settings', 22],
];

const getRouteRank = (pathname: string): { root: string; rank: number; depth: number } => {
  const segments = pathname.split('/').filter(Boolean);
  const base = segments.length > 0 ? `/${segments[0]}` : '/overview';
  const mappedRoot = base === '/work-assignments' ? '/work-allocation' : base;
  const match = ROUTE_RANK_ORDER.find(([prefix]) => mappedRoot === prefix);
  return {
    root: mappedRoot,
    rank: match ? match[1] : 50,
    depth: segments.length,
  };
};

export const resolveNavigationMotion = (prevPath: string, nextPath: string): RouteMotionVector => {
  if (prevPath === nextPath) {
    return { axis: 'y', dir: 1 };
  }
  const prev = getRouteRank(prevPath);
  const next = getRouteRank(nextPath);

  if (prev.root === next.root && prev.depth !== next.depth) {
    return { axis: 'x', dir: next.depth > prev.depth ? 1 : -1 };
  }
  if (prev.rank !== next.rank) {
    return { axis: 'y', dir: next.rank > prev.rank ? 1 : -1 };
  }
  return { axis: 'y', dir: 1 };
};

export function scrollWorkspaceToTop(behavior: ScrollBehavior = 'smooth'): void {
  if (typeof document !== 'undefined') {
    const scrollers = document.querySelectorAll('.infrapulse-workspace-scroller');
    const activeScroller = scrollers.length > 0 ? scrollers[scrollers.length - 1] : null;
    if (activeScroller && activeScroller.scrollHeight > activeScroller.clientHeight + 2) {
      activeScroller.scrollTo({ top: 0, behavior });
      return;
    }
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior });
  }
}

/**
 * Delegated pointer refraction tracker updating CSS variables (--mx, --my) on
 * optical glass cards at 120fps without triggering React re-renders.
 */
export function useLiquidGlassSpotlight(disabled = false): void {
  useEffect(() => {
    if (disabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    const finePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;
    if (!finePointer) return;

    let rafId = 0;
    let activeTarget: HTMLElement | null = null;
    let clientX = 0;
    let clientY = 0;

    const flush = () => {
      rafId = 0;
      if (!activeTarget) return;
      const rect = activeTarget.getBoundingClientRect();
      const x = Math.round(clientX - rect.left);
      const y = Math.round(clientY - rect.top);
      activeTarget.style.setProperty('--mx', `${x}px`);
      activeTarget.style.setProperty('--my', `${y}px`);
    };

    const onPointerMove = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.(
        '.shadow-card, .liquid-glass-spotlight, .liquid-glass-panel'
      ) as HTMLElement | null;
      if (!target) {
        activeTarget = null;
        return;
      }
      activeTarget = target;
      clientX = e.clientX;
      clientY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [disabled]);
}

const routeStageVariants: Variants = {
  initial: (vector: RouteMotionVector) => {
    const offset = (vector.axis === 'x' ? 44 : 34) * vector.dir;
    return vector.axis === 'x'
      ? { opacity: 0.05, x: offset, y: 0, scale: 0.972 }
      : { opacity: 0.05, x: 0, y: offset, scale: 0.972 };
  },
  animate: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: { duration: 0.34, ease: APPLE_EASE },
  },
  exit: (vector: RouteMotionVector) => {
    const offset = (vector.axis === 'x' ? -28 : -24) * vector.dir;
    return {
      opacity: 0,
      x: vector.axis === 'x' ? offset : 0,
      y: vector.axis === 'y' ? offset : 0,
      scale: 0.96,
      transition: { duration: 0.24, ease: APPLE_EASE },
    };
  },
};

interface FrozenRoutePanelProps {
  outlet: React.ReactElement | null;
  custom: RouteMotionVector;
  variant: 'workspace' | 'document';
}

const FrozenRoutePanel = React.forwardRef<HTMLDivElement, FrozenRoutePanelProps>(
  ({ outlet, custom, variant }, ref) => {
    const [frozenOutlet] = useState(() => outlet);

    const scrollerClass =
      variant === 'workspace'
        ? 'infrapulse-workspace-scroller w-full lg:h-full lg:overflow-y-auto overflow-x-clip custom-scrollbar p-4 sm:p-5 lg:p-6'
        : 'w-full overflow-x-clip';

    return (
      <motion.div
        ref={ref}
        custom={custom}
        variants={routeStageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        className={scrollerClass}
      >
        {frozenOutlet}
      </motion.div>
    );
  }
);
FrozenRoutePanel.displayName = 'FrozenRoutePanel';

/**
 * High-precision Liquid Glass prism beam + diagonal specular sweep triggered on route transitions.
 */
export const RouteNavigationEffects: React.FC<{ transitionKey: string }> = ({ transitionKey }) => {
  const { siteSettings } = useTheme();
  const mountedRef = useRef(false);
  const [pulseId, setPulseId] = useState(0);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    setPulseId((n) => n + 1);
  }, [transitionKey]);

  if (pulseId === 0 || siteSettings.reduceMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-30 overflow-hidden rounded-t-[24px]"
    >
      <motion.div
        key={`beam-${pulseId}`}
        initial={{ scaleX: 0, opacity: 1, transformOrigin: 'left center' }}
        animate={{ scaleX: 1, opacity: 0 }}
        transition={{ duration: 0.48, ease: APPLE_EASE }}
        className="h-[3px] w-full bg-gradient-to-r from-[#1F3FAC] via-[#3B82F6] to-[#F5A623] shadow-[0_0_16px_rgba(59,130,246,0.72)]"
      />
      <motion.div
        key={`sheen-${pulseId}`}
        initial={{ x: '-55%', opacity: 0 }}
        animate={{ x: '115%', opacity: [0, 0.42, 0] }}
        transition={{ duration: 0.52, ease: APPLE_EASE }}
        className="h-24 w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
      />
    </div>
  );
};

interface AnimatedRouteOutletProps {
  variant?: 'workspace' | 'document';
}

export const AnimatedRouteOutlet: React.FC<AnimatedRouteOutletProps> = ({
  variant = 'document',
}) => {
  const location = useLocation();
  const outlet = useOutlet();
  const prevPathRef = useRef(location.pathname);

  const motionVector = resolveNavigationMotion(prevPathRef.current, location.pathname);

  useEffect(() => {
    prevPathRef.current = location.pathname;
    if (
      variant === 'document' ||
      (typeof window !== 'undefined' && window.innerWidth < 1024)
    ) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname, variant]);

  return (
    <div
      className={
        variant === 'workspace'
          ? 'relative flex-1 min-h-0 w-full flex flex-col'
          : 'relative w-full'
      }
    >
      {variant === 'workspace' && <RouteNavigationEffects transitionKey={location.pathname} />}
      <AnimatePresence mode="popLayout" initial={false} custom={motionVector}>
        <FrozenRoutePanel
          key={location.pathname}
          outlet={outlet}
          custom={motionVector}
          variant={variant}
        />
      </AnimatePresence>
    </div>
  );
};

/**
 * Scroll-triggered entrance wrapper for dashboard tables, charts, and lower page bands.
 */
export const MotionRevealSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => {
  const { siteSettings } = useTheme();
  if (siteSettings.reduceMotion) {
    return <div className={className}>{children}</div>;
  }
  const canObserve = typeof IntersectionObserver !== 'undefined';
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.992 }}
      {...(canObserve
        ? { whileInView: { opacity: 1, y: 0, scale: 1 }, viewport: { once: true, amount: 0.06 } }
        : { animate: { opacity: 1, y: 0, scale: 1 } })}
      transition={{ duration: 0.36, delay, ease: APPLE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * Hardware-accelerated progress bar that smoothly fills from 0% to target percentage.
 */
export const MotionProgressFill: React.FC<{
  percent: number;
  className?: string;
  barColorStyle?: React.CSSProperties;
  delay?: number;
}> = ({ percent, className = 'bg-[#2563EB]', barColorStyle, delay = 0.08 }) => {
  const { siteSettings } = useTheme();
  const clamped = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));

  if (siteSettings.reduceMotion) {
    return (
      <div
        className={`h-full rounded-full ${className}`}
        style={{ width: `${clamped}%`, ...barColorStyle }}
      />
    );
  }

  const canObserve = typeof IntersectionObserver !== 'undefined';
  return (
    <motion.div
      initial={{ width: '0%' }}
      {...(canObserve
        ? { whileInView: { width: `${clamped}%` }, viewport: { once: true, amount: 0.1 } }
        : { animate: { width: `${clamped}%` } })}
      transition={{ duration: 0.65, delay, ease: APPLE_EASE }}
      className={`h-full rounded-full ${className}`}
      style={barColorStyle}
    />
  );
};

export type OpticalHoverEffect = 'lift' | 'tilt' | 'soft' | 'glow-only' | 'none';
export type OpticalSpotlightTone = 'adaptive' | 'cobalt' | 'emerald' | 'amber' | 'neutral';

interface SpotlightPaletteEntry {
  surfaceLight: string;
  surfaceDark: string;
  rimLight: string;
  rimDark: string;
}

const SPOTLIGHT_PALETTES: Record<OpticalSpotlightTone, SpotlightPaletteEntry> = {
  adaptive: {
    surfaceLight: 'rgba(37, 99, 235, 0.11)',
    surfaceDark: 'rgba(96, 165, 250, 0.16)',
    rimLight: 'rgba(37, 99, 235, 0.45)',
    rimDark: 'rgba(147, 197, 253, 0.55)',
  },
  cobalt: {
    surfaceLight: 'rgba(147, 197, 253, 0.20)',
    surfaceDark: 'rgba(96, 165, 250, 0.22)',
    rimLight: 'rgba(255, 255, 255, 0.52)',
    rimDark: 'rgba(191, 219, 254, 0.48)',
  },
  emerald: {
    surfaceLight: 'rgba(16, 185, 129, 0.12)',
    surfaceDark: 'rgba(52, 211, 153, 0.16)',
    rimLight: 'rgba(16, 185, 129, 0.45)',
    rimDark: 'rgba(110, 231, 183, 0.50)',
  },
  amber: {
    surfaceLight: 'rgba(245, 158, 11, 0.13)',
    surfaceDark: 'rgba(251, 191, 36, 0.17)',
    rimLight: 'rgba(245, 158, 11, 0.48)',
    rimDark: 'rgba(253, 230, 138, 0.48)',
  },
  neutral: {
    surfaceLight: 'rgba(255, 255, 255, 0.28)',
    surfaceDark: 'rgba(255, 255, 255, 0.12)',
    rimLight: 'rgba(255, 255, 255, 0.72)',
    rimDark: 'rgba(255, 255, 255, 0.34)',
  },
};

const HOVER_MOTION_PRESETS: Record<
  OpticalHoverEffect,
  {
    whileHover?: { y?: number; scale?: number };
    whileTap?: { scale?: number };
  }
> = {
  lift: {
    whileHover: { y: -4, scale: 1.01 },
    whileTap: { scale: 0.985 },
  },
  tilt: {
    whileHover: { y: -4, scale: 1.016 },
    whileTap: { scale: 0.985 },
  },
  soft: {
    whileHover: { y: -2.5, scale: 1.012 },
    whileTap: { scale: 0.985 },
  },
  'glow-only': {},
  none: {},
};

const RIM_MASK_STYLE: React.CSSProperties = {
  padding: '1px',
  WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
  WebkitMaskComposite: 'xor',
  maskComposite: 'exclude',
};

function useOpticalSurfaceHover({
  hoverEffect,
  spotlightTone,
  spotlightSize,
  disabled,
}: {
  hoverEffect: OpticalHoverEffect;
  spotlightTone: OpticalSpotlightTone;
  spotlightSize: number;
  disabled?: boolean;
}) {
  const { siteSettings, resolvedTheme } = useTheme();
  const motionDisabled = siteSettings.reduceMotion || Boolean(disabled);
  const [hovered, setHovered] = useState(false);

  const mouseX = useMotionValue(-spotlightSize);
  const mouseY = useMotionValue(-spotlightSize);
  const normX = useMotionValue(0);
  const normY = useMotionValue(0);

  const smoothNormX = useSpring(normX, { stiffness: 260, damping: 24, mass: 0.6 });
  const smoothNormY = useSpring(normY, { stiffness: 260, damping: 24, mass: 0.6 });
  const rotateY = useTransform(smoothNormX, [-0.5, 0.5], [-4.2, 4.2]);
  const rotateX = useTransform(smoothNormY, [-0.5, 0.5], [4.2, -4.2]);

  const palette = SPOTLIGHT_PALETTES[spotlightTone];
  const isDark = resolvedTheme === 'dark';
  const surfaceColor = isDark ? palette.surfaceDark : palette.surfaceLight;
  const rimColor = isDark ? palette.rimDark : palette.rimLight;
  const rimSize = Math.round(spotlightSize * 0.72);

  const surfaceSpotlight = useMotionTemplate`radial-gradient(${spotlightSize}px circle at ${mouseX}px ${mouseY}px, ${surfaceColor}, transparent 74%)`;
  const rimSpotlight = useMotionTemplate`radial-gradient(${rimSize}px circle at ${mouseX}px ${mouseY}px, ${rimColor}, transparent 68%)`;

  const updatePointer = (e: React.MouseEvent<HTMLElement>) => {
    if (motionDisabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    mouseX.set(localX);
    mouseY.set(localY);
    if (hoverEffect === 'tilt' && rect.width > 0 && rect.height > 0) {
      normX.set(Math.max(-0.5, Math.min(0.5, localX / rect.width - 0.5)));
      normY.set(Math.max(-0.5, Math.min(0.5, localY / rect.height - 0.5)));
    }
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLElement>) => {
    if (motionDisabled) return;
    setHovered(true);
    updatePointer(e);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    normX.set(0);
    normY.set(0);
  };

  const preset = motionDisabled ? {} : HOVER_MOTION_PRESETS[hoverEffect];
  const tiltStyle =
    !motionDisabled && hoverEffect === 'tilt'
      ? { rotateX, rotateY, transformPerspective: 960 }
      : undefined;

  return {
    motionDisabled,
    hovered,
    tiltStyle,
    surfaceSpotlight,
    rimSpotlight,
    preset,
    handlers: {
      onMouseEnter: handleMouseEnter,
      onMouseMove: updatePointer,
      onMouseLeave: handleMouseLeave,
    },
  };
}

const OpticalGlowOverlays: React.FC<{
  motionDisabled: boolean;
  hovered: boolean;
  rimGlow: boolean;
  surfaceSpotlight: ReturnType<typeof useMotionTemplate>;
  rimSpotlight: ReturnType<typeof useMotionTemplate>;
}> = ({ motionDisabled, hovered, rimGlow, surfaceSpotlight, rimSpotlight }) => {
  if (motionDisabled) return null;
  return (
    <>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
        style={{
          background: surfaceSpotlight,
          opacity: hovered ? 1 : 0,
        }}
      />
      {rimGlow && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] transition-opacity duration-300"
          style={{
            ...RIM_MASK_STYLE,
            background: rimSpotlight,
            opacity: hovered ? 1 : 0,
          }}
        />
      )}
    </>
  );
};

export interface LiquidSpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  onClick?: () => void;
  hoverEffect?: OpticalHoverEffect;
  spotlightTone?: OpticalSpotlightTone;
  spotlightSize?: number;
  rimGlow?: boolean;
  style?: React.CSSProperties;
}

/**
 * Interactive Liquid Glass card container with pointer-reactive radial sheen,
 * beveled specular border glow, and optional 3D optical tilt.
 */
export const LiquidSpotlightCard: React.FC<LiquidSpotlightCardProps> = ({
  children,
  className = '',
  contentClassName = 'relative z-10 h-full',
  onClick,
  hoverEffect = 'lift',
  spotlightTone = 'adaptive',
  spotlightSize = 260,
  rimGlow = true,
  style,
}) => {
  const optical = useOpticalSurfaceHover({
    hoverEffect,
    spotlightTone,
    spotlightSize,
  });

  return (
    <motion.div
      onClick={onClick}
      onMouseEnter={optical.handlers.onMouseEnter}
      onMouseMove={optical.handlers.onMouseMove}
      onMouseLeave={optical.handlers.onMouseLeave}
      whileHover={optical.preset.whileHover}
      whileTap={onClick ? optical.preset.whileTap : undefined}
      transition={APPLE_SPRING}
      style={{ ...optical.tiltStyle, ...style }}
      className={`relative overflow-hidden ${className}`}
    >
      <OpticalGlowOverlays
        motionDisabled={optical.motionDisabled}
        hovered={optical.hovered}
        rimGlow={rimGlow}
        surfaceSpotlight={optical.surfaceSpotlight}
        rimSpotlight={optical.rimSpotlight}
      />
      <div className={contentClassName}>{children}</div>
    </motion.div>
  );
};

export interface LiquidSpotlightButtonProps {
  children: React.ReactNode;
  type?: 'button' | 'submit' | 'reset';
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  ariaLabel?: string;
  ariaPressed?: boolean;
  className?: string;
  contentClassName?: string;
  hoverEffect?: OpticalHoverEffect;
  spotlightTone?: OpticalSpotlightTone;
  spotlightSize?: number;
  rimGlow?: boolean;
}

/**
 * Interactive semantic button carrying the same optical Liquid Glass spotlight
 * sheen, specular rim glow, and tactile spring feedback as LiquidSpotlightCard.
 */
export const LiquidSpotlightButton: React.FC<LiquidSpotlightButtonProps> = ({
  children,
  type = 'button',
  onClick,
  disabled = false,
  ariaLabel,
  ariaPressed,
  className = '',
  contentClassName = 'relative z-10 w-full flex items-center gap-3',
  hoverEffect = 'lift',
  spotlightTone = 'adaptive',
  spotlightSize = 220,
  rimGlow = true,
}) => {
  const optical = useOpticalSurfaceHover({
    hoverEffect,
    spotlightTone,
    spotlightSize,
    disabled,
  });

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      onMouseEnter={optical.handlers.onMouseEnter}
      onMouseMove={optical.handlers.onMouseMove}
      onMouseLeave={optical.handlers.onMouseLeave}
      whileHover={optical.preset.whileHover}
      whileTap={optical.preset.whileTap}
      transition={APPLE_SPRING}
      style={optical.tiltStyle}
      className={`relative overflow-hidden ${className}`}
    >
      <OpticalGlowOverlays
        motionDisabled={optical.motionDisabled}
        hovered={optical.hovered}
        rimGlow={rimGlow}
        surfaceSpotlight={optical.surfaceSpotlight}
        rimSpotlight={optical.rimSpotlight}
      />
      <span className={contentClassName}>{children}</span>
    </motion.button>
  );
};

export const MotionStaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    variants={STAGGER_CONTAINER_VARIANTS}
    initial="hidden"
    animate="visible"
    className={className}
  >
    {children}
  </motion.div>
);

export const MotionStaggerCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}> = ({ children, className = '', interactive = true, onClick }) => (
  <motion.div
    variants={STAGGER_ITEM_VARIANTS}
    onClick={onClick}
    whileHover={
      interactive
        ? {
            y: -4,
            scale: 1.008,
            transition: { duration: 0.2, ease: APPLE_EASE },
          }
        : undefined
    }
    whileTap={interactive ? { scale: 0.985 } : undefined}
    className={className}
  >
    {children}
  </motion.div>
);

export const AnimatedDropdown: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: -8, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: -6, scale: 0.97 }}
    transition={{ duration: 0.18, ease: APPLE_EASE }}
    style={{ transformOrigin: 'top right' }}
    className={className}
  >
    {children}
  </motion.div>
);

const isTestEnv = () =>
  typeof import.meta !== 'undefined' &&
  Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test');

export const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  suffix?: string;
}> = ({ value, decimals = 0, suffix = '' }) => {
  const { siteSettings } = useTheme();
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    if (siteSettings.reduceMotion || !Number.isFinite(value) || isTestEnv()) {
      setDisplay(value);
      return;
    }
    let rafId = 0;
    const duration = 560;
    const startVal = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(startVal + (value - startVal) * eased);
      if (elapsed < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, siteSettings.reduceMotion]);

  return (
    <span>
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
      {suffix}
    </span>
  );
};

export const AnimatedModalShell: React.FC<{
  open: boolean;
  onClose?: () => void;
  ariaLabel?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, ariaLabel, children, maxWidthClass = 'max-w-4xl' }) => {
  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={APPLE_SPRING}
            className={`${maxWidthClass} w-full`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }
  return content;
};
