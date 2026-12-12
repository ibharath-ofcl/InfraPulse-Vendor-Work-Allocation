import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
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

/**
 * Animated route outlet that cleanly glides every page into view on route navigation
 * without delaying Leaflet / Three.js container mount measurement.
 */
export const AnimatedRouteOutlet: React.FC = () => {
  const location = useLocation();
  return (
    <motion.div
      key={location.pathname}
      initial={{ opacity: 0, y: 14, scale: 0.992 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: APPLE_EASE }}
      className="w-full"
    >
      <Outlet />
    </motion.div>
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
}> = ({ open, onClose, ariaLabel, children, maxWidthClass = 'max-w-4xl' }) => (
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
