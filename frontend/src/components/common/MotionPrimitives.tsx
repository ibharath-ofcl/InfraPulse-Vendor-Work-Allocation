import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion, Variants } from 'framer-motion';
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
  hidden: { opacity: 0, y: 14, scale: 0.982 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease: APPLE_EASE },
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

const routeStageVariants: Variants = {
  initial: (vector: RouteMotionVector) => {
    const offset = 28 * vector.dir;
    return vector.axis === 'x'
      ? { opacity: 0.08, x: offset, y: 0, scale: 0.992 }
      : { opacity: 0.08, x: 0, y: offset, scale: 0.992 };
  },
  animate: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    transition: { duration: 0.30, ease: APPLE_EASE },
  },
  exit: (vector: RouteMotionVector) => {
    const offset = -22 * vector.dir;
    return {
      opacity: 0,
      x: vector.axis === 'x' ? offset : 0,
      y: vector.axis === 'y' ? offset : 0,
      scale: 0.986,
      transition: { duration: 0.22, ease: APPLE_EASE },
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
    // Capture the exact outlet snapshot rendered for this route key so exiting panes
    // stay frozen in their departing screen rather than morphing into the destination.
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
 * High-precision Liquid Glass sweep beam rendered across the top bezel of the
 * workspace stage during sidebar view transitions without shifting outer chrome.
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
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-30 overflow-hidden rounded-t-[24px]">
      <motion.div
        key={`beam-${pulseId}`}
        initial={{ scaleX: 0, opacity: 0.95, transformOrigin: 'left center' }}
        animate={{ scaleX: 1, opacity: 0 }}
        transition={{ duration: 0.44, ease: APPLE_EASE }}
        className="h-[2.5px] w-full bg-gradient-to-r from-[#1F3FAC] via-[#3B82F6] to-[#F5A623] shadow-[0_0_12px_rgba(59,130,246,0.65)]"
      />
      <motion.div
        key={`sheen-${pulseId}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.36, 0] }}
        transition={{ duration: 0.36, ease: APPLE_EASE }}
        className="h-14 w-full bg-gradient-to-b from-[#3B82F6]/12 via-white/10 to-transparent"
      />
    </div>
  );
};

interface AnimatedRouteOutletProps {
  variant?: 'workspace' | 'document';
}

/**
 * Dual-layer frozen route stage with simultaneous AnimatePresence popLayout cross-glide
 * and sidebar-rank spatial direction vectors so route changes never look like page refreshes.
 */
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
}> = ({ children, className = '', interactive = true }) => (
  <motion.div
    variants={STAGGER_ITEM_VARIANTS}
    whileHover={
      interactive
        ? {
            y: -3,
            transition: { duration: 0.18, ease: APPLE_EASE },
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

export const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  suffix?: string;
}> = ({ value, decimals = 0, suffix = '' }) => {
  const { siteSettings } = useTheme();
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    if (siteSettings.reduceMotion || !Number.isFinite(value)) {
      setDisplay(value);
      return;
    }
    let rafId = 0;
    const duration = 520;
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
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: APPLE_EASE }}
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
