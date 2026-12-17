import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  FolderKanban,
  HardHat,
  ShieldCheck,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { APPLE_SPRING } from '../common/MotionPrimitives';

export const MobileBottomNav: React.FC = () => {
  const { user, hasPermission } = useAuth();

  const inspectionRoute =
    hasPermission('REVIEW_EVIDENCE') || user?.role === 'FIELD_ENGINEER' || user?.role === 'PLATFORM_ADMIN'
      ? '/human-review'
      : '/quality-inspection';

  const navItems =
    user?.role === 'VENDOR'
      ? [
          { label: 'Projects', path: '/projects', icon: FolderKanban },
          { label: 'My Work', path: '/my-work', icon: HardHat },
          { label: 'WorkerTrust', path: '/workertrust', icon: ShieldCheck },
          { label: 'Command', path: '/command-center', icon: LayoutDashboard },
          { label: 'Settings', path: '/settings', icon: Settings },
        ]
      : user?.role === 'FINANCE_OFFICER'
      ? [
          { label: 'Command', path: '/command-center', icon: LayoutDashboard },
          { label: 'Projects', path: '/projects', icon: FolderKanban },
          { label: 'Milestones', path: '/milestones', icon: ShieldCheck },
          { label: 'WorkerTrust', path: '/workertrust', icon: HardHat },
          { label: 'Settings', path: '/settings', icon: Settings },
        ]
      : [
          { label: hasPermission('VIEW_OVERVIEW') ? 'Overview' : 'Command', path: hasPermission('VIEW_OVERVIEW') ? '/overview' : '/command-center', icon: LayoutDashboard },
          { label: 'Projects', path: '/projects', icon: FolderKanban },
          { label: 'Work', path: hasPermission('VIEW_ASSIGNED_WORK') ? '/work-allocation' : '/work-zones', icon: HardHat },
          { label: 'Quality', path: inspectionRoute, icon: ShieldCheck },
          { label: 'Settings', path: '/settings', icon: Settings },
        ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-30 lg:hidden liquid-glass-panel rounded-t-2xl border-t border-white/60 dark:border-white/15"
    >
      <div className="flex items-center justify-around h-16 px-2 max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.path}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center flex-1 py-1.5 px-1 rounded-xl transition-colors touch-target ${
                  isActive
                    ? 'text-[#2563EB] dark:text-blue-400 font-bold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-bottom-active-pill"
                      transition={APPLE_SPRING}
                      className="absolute inset-x-2 inset-y-1 rounded-xl bg-blue-500/12 dark:bg-blue-400/15 z-0"
                    />
                  )}
                  <motion.span
                    animate={isActive ? { scale: 1.08, y: -1 } : { scale: 1, y: 0 }}
                    transition={APPLE_SPRING}
                    className="relative z-10"
                  >
                    <Icon
                      className={`w-5 h-5 ${
                        isActive ? 'text-[#2563EB] dark:text-blue-400' : 'text-slate-500 dark:text-slate-300'
                      }`}
                    />
                  </motion.span>
                  <span className="relative z-10 text-[11px] mt-0.5">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
