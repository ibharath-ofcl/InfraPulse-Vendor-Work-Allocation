import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { APPLE_EASE, APPLE_SPRING } from '../common/MotionPrimitives';
import infrapulseBackdrop from '../../assets/infrapulse-liquid-backdrop.webp';

const formatRoleTitle = (role: string): string => {
  switch (role) {
    case 'PLATFORM_ADMIN':
      return 'Platform Administrator';
    case 'PROJECT_MANAGER':
      return 'Project Manager';
    case 'VENDOR':
      return 'Vendor Contractor';
    case 'FIELD_ENGINEER':
      return 'Field Engineer & QA';
    case 'FINANCE_OFFICER':
      return 'Finance Officer';
    default:
      return role.replace(/_/g, ' ');
  }
};

export const AuthTransitionOverlay: React.FC = () => {
  const { authTransition } = useAuth();
  const { resolvedTheme, siteSettings } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const isSigningIn = authTransition?.phase === 'SIGNING_IN';

  return (
    <AnimatePresence>
      {authTransition && (
        <motion.div
          key={authTransition.phase}
          role="status"
          aria-live="polite"
          aria-label={isSigningIn ? 'Signing into InfraPulse workspace' : 'Signing out of InfraPulse'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: isSigningIn ? 1.07 : 0.985,
            transition: { duration: 0.36, ease: APPLE_EASE },
          }}
          transition={{ duration: 0.24, ease: APPLE_EASE }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-6 overflow-hidden select-none"
        >
          {/* Architectural InfraPulse Backdrop Layer synchronized with theme */}
          <motion.div
            initial={{ scale: isSigningIn ? 1.06 : 1 }}
            animate={{ scale: isSigningIn ? 1 : 1.05 }}
            transition={{ duration: 1.05, ease: APPLE_EASE }}
            className="absolute inset-0 pointer-events-none"
          >
            {siteSettings.showBackgroundWallpaper && (
              <img
                src={infrapulseBackdrop}
                alt=""
                data-wallpaper-layer="true"
                className="w-full h-full object-cover object-center origin-top-left scale-[1.07] brightness-95 dark:brightness-75 contrast-105 saturate-110"
              />
            )}
            <div
              className={`absolute inset-0 backdrop-blur-2xl backdrop-saturate-[185%] ${
                isDark
                  ? 'bg-gradient-to-br from-[#060E22]/86 via-[#0B193B]/80 to-[#050C1D]/90'
                  : 'bg-gradient-to-br from-[#EBF2FF]/86 via-[#F5F9FF]/80 to-[#DCE7FA]/88'
              }`}
            />
          </motion.div>

          {/* Subtle Blueprint Perspective Grid SVG */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full opacity-20 dark:opacity-25 pointer-events-none"
          >
            <defs>
              <pattern id="infrapulse-auth-grid" width="56" height="56" patternUnits="userSpaceOnUse">
                <path
                  d="M 56 0 L 0 0 0 56"
                  fill="none"
                  stroke={isDark ? '#60A5FA' : '#1F3FAC'}
                  strokeWidth="0.8"
                  strokeDasharray="3 4"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#infrapulse-auth-grid)" />
          </svg>

          {/* Centerpiece Frosted Liquid Glass Portal Emblem */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: isSigningIn ? 1.1 : 0.94 }}
            transition={APPLE_SPRING}
            className="relative z-10 max-w-md w-full rounded-[24px] liquid-glass-panel p-8 sm:p-10 text-center space-y-6"
          >
            {/* Living Hexagonal Infrastructure Emblem with Concentric Waves */}
            <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
              {/* Expanding / Converging Wave Rings */}
              <motion.span
                initial={{ scale: isSigningIn ? 0.65 : 1.35, opacity: isSigningIn ? 0.6 : 0.15 }}
                animate={{
                  scale: isSigningIn ? [0.72, 1.42] : [1.35, 0.72],
                  opacity: isSigningIn ? [0.55, 0] : [0.2, 0.55],
                }}
                transition={{ duration: 1.05, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inset-2 rounded-full border-2 border-[#2563EB]/60 dark:border-blue-400/60"
              />
              <motion.span
                initial={{ scale: isSigningIn ? 0.55 : 1.2, opacity: 0.45 }}
                animate={{
                  scale: isSigningIn ? [0.6, 1.25] : [1.2, 0.62],
                  opacity: isSigningIn ? [0.45, 0] : [0.15, 0.45],
                }}
                transition={{ duration: 1.05, delay: 0.22, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inset-4 rounded-full border border-[#F5A623]/70"
              />

              {/* Animated SVG Hexagon Shield & Corridor Branches */}
              <svg viewBox="0 0 48 48" fill="none" className="w-24 h-24 drop-shadow-md">
                <motion.polygon
                  points="24,3 43,13.5 43,34.5 24,45 5,34.5 5,13.5"
                  fill={isDark ? '#0F1F42' : '#FFFFFF'}
                  stroke={isDark ? '#3B82F6' : '#1F3FAC'}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  initial={{ pathLength: isSigningIn ? 0.1 : 1 }}
                  animate={{ pathLength: isSigningIn ? 1 : 0.3 }}
                  transition={{ duration: 0.75, ease: APPLE_EASE }}
                />

                {/* Arterial Utility Paths */}
                <motion.path
                  d="M12 30 L24 24 L36 30"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: isSigningIn ? 0 : 1 }}
                  animate={{ pathLength: isSigningIn ? 1 : 0.25 }}
                  transition={{ duration: 0.65, delay: 0.1, ease: APPLE_EASE }}
                />
                <motion.path
                  d="M24 10 L24 24"
                  stroke="#F5A623"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={{ pathLength: isSigningIn ? 0 : 1 }}
                  animate={{ pathLength: isSigningIn ? 1 : 0.25 }}
                  transition={{ duration: 0.65, delay: 0.15, ease: APPLE_EASE }}
                />

                {/* Connected Corridor Nodes */}
                <motion.circle
                  cx="12"
                  cy="30"
                  r="3"
                  fill="#2563EB"
                  initial={{ scale: isSigningIn ? 0 : 1 }}
                  animate={{ scale: isSigningIn ? 1 : 0.4 }}
                  transition={{ duration: 0.4, delay: 0.25 }}
                />
                <motion.circle
                  cx="36"
                  cy="30"
                  r="3"
                  fill="#2563EB"
                  initial={{ scale: isSigningIn ? 0 : 1 }}
                  animate={{ scale: isSigningIn ? 1 : 0.4 }}
                  transition={{ duration: 0.4, delay: 0.3 }}
                />
                <motion.circle
                  cx="24"
                  cy="10"
                  r="2.5"
                  fill="#F5A623"
                  initial={{ scale: isSigningIn ? 0 : 1 }}
                  animate={{ scale: isSigningIn ? 1 : 0.4 }}
                  transition={{ duration: 0.4, delay: 0.35 }}
                />

                {/* Rotating Dashed Radar Orbit & Center Beacon */}
                <motion.circle
                  cx="24"
                  cy="24"
                  r="8"
                  stroke="#2563EB"
                  strokeWidth="1.4"
                  strokeDasharray="3 2"
                  animate={{ rotate: isSigningIn ? 360 : -180 }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
                  style={{ transformOrigin: '24px 24px' }}
                />
                <circle cx="24" cy="24" r="5" fill="#F5A623" />
                <circle cx="24" cy="24" r="2.2" fill="#FFFFFF" />
              </svg>
            </div>

            {/* Identity & Transition Status Copy */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1F3FAC]/12 dark:bg-blue-500/20 border border-[#1F3FAC]/25 dark:border-blue-400/30 text-xs font-semibold text-[#1F3FAC] dark:text-blue-300">
                {isSigningIn ? (
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {isSigningIn ? 'Entering Operations Workspace' : 'Closing Operator Session'}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {isSigningIn
                  ? `Welcome, ${authTransition.fullName}`
                  : `Signing out ${authTransition.fullName}`}
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {isSigningIn
                  ? `${formatRoleTitle(authTransition.role)} | Synchronizing geospatial & QA modules`
                  : 'Clearing session credentials and locking operator dashboard'}
              </p>
            </div>

            {/* Smooth Progress Morph Bar */}
            <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <motion.div
                initial={{ width: isSigningIn ? '8%' : '100%' }}
                animate={{ width: isSigningIn ? '100%' : '0%' }}
                transition={{ duration: isSigningIn ? 0.85 : 0.65, ease: APPLE_EASE }}
                className={`h-full rounded-full ${
                  isSigningIn
                    ? 'bg-gradient-to-r from-[#1F3FAC] via-[#2563EB] to-[#F5A623]'
                    : 'bg-gradient-to-r from-slate-500 to-rose-500'
                }`}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
