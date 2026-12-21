import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { 
  LayoutDashboard, 
  FolderKanban, 
  MapPin, 
  Sliders, 
  HardHat, 
  ShieldCheck, 
  Radar,
  Camera, 
  Landmark, 
  BarChart3, 
  History,
  Users,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  ExternalLink,
  GitFork,
  ClipboardCheck,
  Wrench,
  FileSpreadsheet,
  User,
  Cpu,
  Image as ImageIcon,
  Compass,
  Award,
  FileText,
  HelpCircle,
  Settings,
  Gavel
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { Permission, UserRole } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { APPLE_EASE, APPLE_SNAPPY_SPRING, APPLE_SPRING } from '../common/MotionPrimitives';
import { useTheme } from '../../context/ThemeContext';
import { buildAuthCacheScope, prefetchSidebarRoute } from '../../utils/routeDataCache';

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemDef {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  requiredPermission?: Permission;
  allowedRoles?: UserRole[];
}

interface CollapsibleCategoryDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  items: NavItemDef[];
}

const directNavItems: NavItemDef[] = [
  {
    label: 'Dashboard',
    path: '/overview',
    icon: LayoutDashboard,
    iconColor: 'text-blue-600 dark:text-blue-400',
    requiredPermission: 'VIEW_OVERVIEW',
  },
  {
    label: 'Command Center',
    path: '/command-center',
    icon: Radar,
    iconColor: 'text-teal-600 dark:text-teal-400',
    requiredPermission: 'VIEW_PROJECTS',
  },
  {
    label: 'Projects Portfolio',
    path: '/projects',
    icon: FolderKanban,
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    requiredPermission: 'VIEW_PROJECTS',
  },
  {
    label: 'Contractors',
    path: '/vendors',
    icon: HardHat,
    iconColor: 'text-amber-600 dark:text-amber-400',
    requiredPermission: 'VENDOR_VIEW',
  },
  {
    label: 'Work Zones',
    path: '/work-zones',
    icon: MapPin,
    iconColor: 'text-amber-500 dark:text-amber-400',
    requiredPermission: 'VIEW_WORK_ZONES',
  },
  {
    label: 'Work Allocation',
    path: '/work-allocation',
    icon: Sliders,
    iconColor: 'text-violet-600 dark:text-violet-400',
    requiredPermission: 'VIEW_ASSIGNED_WORK',
  },
  {
    label: 'DAG Dependencies',
    path: '/work-dependencies',
    icon: GitFork,
    iconColor: 'text-sky-600 dark:text-sky-400',
    requiredPermission: 'DEPENDENCY_VIEW',
  },
  {
    label: 'Intelligence Suite',
    path: '/intelligence',
    icon: Cpu,
    iconColor: 'text-sky-600 dark:text-sky-400',
    requiredPermission: 'VIEW_PROJECTS',
  },
  {
    label: 'Nano Visual Studio',
    path: '/nano-studio',
    icon: ImageIcon,
    iconColor: 'text-violet-600 dark:text-violet-400',
    requiredPermission: 'INTELLIGENCE_VIEW',
  },
  {
    label: 'WorkerTrust Safety',
    path: '/workertrust',
    icon: ShieldCheck,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    requiredPermission: 'WORKER_VIEW',
  },
  {
    label: 'SmartBid Procurement',
    path: '/smartbid',
    icon: Gavel,
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    requiredPermission: 'SMARTBID_VIEW',
  },
  {
    label: 'My Work Orders',
    path: '/my-work',
    icon: Briefcase,
    iconColor: 'text-blue-600 dark:text-blue-400',
    requiredPermission: 'WORK_ASSIGNMENT_ACCEPT',
    allowedRoles: ['VENDOR'],
  },
  {
    label: 'My Rework Actions',
    path: '/my-corrective-actions',
    icon: Wrench,
    iconColor: 'text-orange-600 dark:text-orange-400',
    requiredPermission: 'WORK_ASSIGNMENT_ACCEPT',
    allowedRoles: ['VENDOR'],
  },
];

const collapsibleCategories: CollapsibleCategoryDef[] = [
  {
    id: 'quality-evidence',
    label: 'Quality & Evidence',
    icon: ClipboardCheck,
    iconColor: 'text-rose-600 dark:text-rose-400',
    items: [
      { label: 'Quality Inspection', path: '/quality-inspection', icon: ShieldCheck, iconColor: 'text-rose-600 dark:text-rose-400', requiredPermission: 'REVIEW_EVIDENCE' },
      { label: 'Human Review', path: '/human-review', icon: ClipboardCheck, iconColor: 'text-purple-600 dark:text-purple-400', requiredPermission: 'REVIEW_EVIDENCE' },
      { label: 'Corrective Actions', path: '/corrective-actions', icon: Wrench, iconColor: 'text-orange-600 dark:text-orange-400', requiredPermission: 'REVIEW_EVIDENCE' },
      { label: 'Evidence Center', path: '/evidence', icon: Camera, iconColor: 'text-teal-600 dark:text-teal-400', requiredPermission: 'SUBMIT_EVIDENCE' },
    ],
  },
  {
    id: 'finance-analytics',
    label: 'Finance & Analytics',
    icon: Landmark,
    iconColor: 'text-teal-600 dark:text-teal-400',
    items: [
      { label: 'Milestones & Payments', path: '/milestones', icon: Landmark, iconColor: 'text-teal-600 dark:text-teal-400', requiredPermission: 'VIEW_MILESTONES' },
      { label: 'Analytics & Scoring', path: '/analytics', icon: BarChart3, iconColor: 'text-blue-600 dark:text-blue-400', requiredPermission: 'VIEW_ANALYTICS' },
      { label: 'Reports Export', path: '/reports', icon: FileSpreadsheet, iconColor: 'text-indigo-600 dark:text-indigo-400', requiredPermission: 'EXPORT_REPORTS' },
    ],
  },
  {
    id: 'audit-governance',
    label: 'Audit & Governance',
    icon: FileText,
    iconColor: 'text-orange-600 dark:text-orange-400',
    items: [
      { label: 'Audit Trail', path: '/audit-trail', icon: History, iconColor: 'text-amber-600 dark:text-amber-400', requiredPermission: 'VIEW_AUDIT_TRAIL' },
      { label: 'User Management', path: '/users', icon: Users, iconColor: 'text-slate-600 dark:text-slate-300', requiredPermission: 'MANAGE_USERS' },
    ],
  },
  {
    id: 'identity-help',
    label: 'Profile & Support',
    icon: HelpCircle,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    items: [
      { label: 'Operator Profile', path: '/profile', icon: User, iconColor: 'text-emerald-600 dark:text-emerald-400' },
      { label: 'Website Settings', path: '/settings', icon: Settings, iconColor: 'text-blue-600 dark:text-blue-400' },
    ],
  },
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { user, hasPermission } = useAuth();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const cacheScope = buildAuthCacheScope(user?.id, user?.role);

  // Auto-open the category containing the currently active route
  useEffect(() => {
    const activeCat = collapsibleCategories.find((cat) =>
      cat.items.some((item) => location.pathname === item.path)
    );
    if (activeCat) {
      setExpandedGroups((prev) => ({ ...prev, [activeCat.id]: true }));
    }
  }, [location.pathname]);

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const canAccessNavItem = (item: NavItemDef) =>
    (!item.requiredPermission || hasPermission(item.requiredPermission)) &&
    (!item.allowedRoles || (user ? item.allowedRoles.includes(user.role) : false));

  const visibleDirectItems = directNavItems.filter(canAccessNavItem);

  const visibleCategories = collapsibleCategories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter(canAccessNavItem),
    }))
    .filter((cat) => cat.items.length > 0);

  const renderSidebarBody = (isMobileDrawer = false) => {
    const isMini = collapsed && !isMobileDrawer;

    return (
      <div
        className={
          isMobileDrawer
            ? 'flex flex-col h-full bg-transparent'
            : 'flex flex-col max-h-full min-h-0 bg-transparent'
        }
      >
        {/* Card Header */}
        <div
          className={`flex items-center justify-between px-3.5 py-3 border-b border-slate-900/10 dark:border-white/10 shrink-0 ${
            isMini ? 'justify-center px-2' : ''
          }`}
        >
          {isMobileDrawer ? (
            <BrandLogo size="sm" showText={true} showTagline={false} theme={resolvedTheme} />
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="w-4 h-4 text-[#2563EB] shrink-0" />
              {!isMini && (
                <span className="text-[14px] font-bold text-slate-900 dark:text-white truncate">
                  Operations Hub
                </span>
              )}
            </div>
          )}

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="w-8 h-8 liquid-glass-circle text-slate-700 dark:text-slate-200 hover:text-[#2563EB] shrink-0"
              title={isMini ? 'Expand menu' : 'Collapse menu'}
              aria-label={isMini ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isMini ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Clean Navigation Rows */}
        <LayoutGroup id={isMobileDrawer ? 'mobile-sidebar-nav' : 'desktop-sidebar-nav'}>
        <nav
          aria-label="Primary Sidebar Navigation"
          className={
            isMobileDrawer
              ? 'flex-1 overflow-y-auto p-2 space-y-0.5 sidebar-scrollbar-light'
              : 'min-h-0 overflow-y-auto p-2 space-y-0.5 sidebar-scrollbar-light'
          }
        >
          {visibleDirectItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                onMouseEnter={() => prefetchSidebarRoute(item.path, cacheScope)}
                onFocus={() => prefetchSidebarRoute(item.path, cacheScope)}
                title={isMini ? item.label : undefined}
                className={({ isActive }) => `
                  relative group flex items-center gap-2.5 px-3 py-2 rounded-full transition-colors duration-150
                  ${isActive
                    ? 'text-[#1D4ED8] dark:text-blue-200 font-semibold'
                    : 'hover:bg-white/65 dark:hover:bg-white/12 text-slate-900 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white font-medium'
                  }
                  ${isMini ? 'justify-center px-1.5' : ''}
                `}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId={isMobileDrawer ? 'sidebar-pill-mobile' : 'sidebar-pill-desktop'}
                        transition={APPLE_SPRING}
                        className="absolute inset-0 rounded-full bg-white/90 dark:bg-white/18 shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(255,255,255,0.45),0_3px_12px_rgba(37,99,235,0.14)] z-0"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                        isActive ? 'text-[#2563EB] dark:text-blue-400' : item.iconColor
                      }`}
                    />
                    {!isMini && (
                      <span className="relative z-10 truncate flex-1 text-[13px] leading-snug transition-transform duration-150 group-hover:translate-x-0.5">
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}

          {visibleCategories.length > 0 && (
            <div className="pt-2 mt-2 border-t border-slate-900/10 dark:border-white/10 space-y-0.5">
              {visibleCategories.map((cat) => {
                const CatIcon = cat.icon;
                const hasActiveChild = cat.items.some((it) => location.pathname === it.path);
                const isOpen = !!expandedGroups[cat.id];

                if (isMini) {
                  return cat.items.map((sub) => {
                    const SubIcon = sub.icon;
                    return (
                      <NavLink
                        key={sub.path}
                        to={sub.path}
                        onMouseEnter={() => prefetchSidebarRoute(sub.path, cacheScope)}
                        onFocus={() => prefetchSidebarRoute(sub.path, cacheScope)}
                        title={sub.label}
                        className={({ isActive }) => `
                          flex items-center justify-center px-1.5 py-2 rounded-lg transition-colors
                          ${isActive
                            ? 'bg-white/75 dark:bg-white/15 text-[#1D4ED8] dark:text-blue-200'
                            : 'hover:bg-white/45 dark:hover:bg-white/10'
                          }
                        `}
                      >
                        {({ isActive }) => (
                          <SubIcon className={`w-4 h-4 ${isActive ? 'text-[#2563EB] dark:text-blue-400' : sub.iconColor}`} />
                        )}
                      </NavLink>
                    );
                  });
                }

                const groupPanelId = `sidebar-group-${cat.id}${isMobileDrawer ? '-mobile' : ''}`;
                const totalSubCount = cat.items.length + (cat.id === 'identity-help' ? 1 : 0);

                return (
                  <div key={cat.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => toggleGroup(cat.id)}
                      aria-expanded={isOpen}
                      aria-controls={groupPanelId}
                      className={`group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all duration-200 ${
                        isOpen || hasActiveChild
                          ? 'bg-white/70 dark:bg-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_2px_10px_rgba(37,99,235,0.08)]'
                          : 'bg-white/20 dark:bg-slate-950/20 hover:bg-white/65 dark:hover:bg-white/15'
                      }`}
                    >
                      <motion.span
                        animate={{
                          scale: isOpen ? 1.12 : 1,
                          rotate: isOpen ? -6 : 0,
                        }}
                        transition={APPLE_SNAPPY_SPRING}
                        className="shrink-0 flex items-center justify-center"
                      >
                        <CatIcon
                          className={`w-4 h-4 transition-colors ${
                            isOpen || hasActiveChild
                              ? 'text-[#2563EB] dark:text-blue-400'
                              : cat.iconColor
                          }`}
                        />
                      </motion.span>
                      <span
                        className={`truncate flex-1 text-[13px] transition-colors ${
                          isOpen || hasActiveChild
                            ? 'font-semibold text-[#1D4ED8] dark:text-blue-200'
                            : 'font-medium text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {cat.label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums transition-colors ${
                          isOpen
                            ? 'bg-blue-500/15 text-[#1D4ED8] dark:bg-blue-400/20 dark:text-blue-200'
                            : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {totalSubCount}
                      </span>
                      <motion.span
                        animate={{ rotate: isOpen ? 90 : 0 }}
                        transition={APPLE_SPRING}
                        className="shrink-0"
                      >
                        <ChevronRight
                          className={`w-3.5 h-3.5 transition-colors ${
                            isOpen
                              ? 'text-[#2563EB] dark:text-blue-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        />
                      </motion.span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={groupPanelId}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{
                            opacity: 1,
                            height: 'auto',
                            transition: {
                              height: { duration: 0.28, ease: APPLE_EASE },
                              opacity: { duration: 0.2 },
                            },
                          }}
                          exit={{
                            opacity: 0,
                            height: 0,
                            transition: {
                              height: { duration: 0.22, ease: APPLE_EASE },
                              opacity: { duration: 0.14 },
                            },
                          }}
                          className="overflow-hidden"
                        >
                          <div className="relative pl-5 pr-1 py-1 space-y-1">
                            {/* Animated vertical elaboration guide rail */}
                            <motion.span
                              aria-hidden="true"
                              initial={{ scaleY: 0, opacity: 0 }}
                              animate={{ scaleY: 1, opacity: 1 }}
                              exit={{ scaleY: 0, opacity: 0 }}
                              transition={{ duration: 0.26, ease: APPLE_EASE }}
                              className="absolute left-3 top-2 bottom-2 w-[2px] rounded-full origin-top bg-gradient-to-b from-[#2563EB]/75 via-blue-400/45 to-transparent dark:from-blue-400/80 dark:via-indigo-400/40 dark:to-transparent"
                            />

                            {cat.items.map((sub, idx) => {
                              const SubIcon = sub.icon;
                              return (
                                <motion.div
                                  key={sub.path}
                                  initial={{ opacity: 0, x: -12, y: -4, scale: 0.96 }}
                                  animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, x: -8, scale: 0.97 }}
                                  transition={{
                                    duration: 0.22,
                                    delay: Math.min(idx, 5) * 0.045,
                                    ease: APPLE_EASE,
                                  }}
                                >
                                  <NavLink
                                    to={sub.path}
                                    onClick={onCloseMobile}
                                    onMouseEnter={() => prefetchSidebarRoute(sub.path, cacheScope)}
                                    onFocus={() => prefetchSidebarRoute(sub.path, cacheScope)}
                                    className={({ isActive }) => `
                                      relative group flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors
                                      ${isActive
                                        ? 'text-[#1D4ED8] dark:text-blue-200 font-semibold'
                                        : 'bg-white/25 dark:bg-slate-950/20 text-slate-900 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white hover:bg-white/75 dark:hover:bg-white/15 font-medium'
                                      }
                                    `}
                                  >
                                    {({ isActive }) => (
                                      <>
                                        {isActive && (
                                          <motion.span
                                            layoutId={isMobileDrawer ? 'sidebar-pill-mobile' : 'sidebar-pill-desktop'}
                                            transition={APPLE_SPRING}
                                            className="absolute inset-0 rounded-lg bg-white/85 dark:bg-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] z-0"
                                          />
                                        )}
                                        <span
                                          aria-hidden="true"
                                          className={`relative z-10 w-1.5 h-1.5 rounded-full shrink-0 transition-transform duration-150 ${
                                            isActive
                                              ? 'bg-[#2563EB] dark:bg-blue-400 scale-125'
                                              : 'bg-slate-400/70 dark:bg-slate-500 group-hover:bg-[#2563EB] group-hover:scale-110'
                                          }`}
                                        />
                                        <SubIcon className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:scale-110 ${isActive ? 'text-[#2563EB] dark:text-blue-400' : sub.iconColor}`} />
                                        <span className="relative z-10 truncate flex-1 transition-transform duration-150 group-hover:translate-x-0.5">{sub.label}</span>
                                      </>
                                    )}
                                  </NavLink>
                                </motion.div>
                              );
                            })}

                            {cat.id === 'identity-help' && (
                              <motion.div
                                initial={{ opacity: 0, x: -12, y: -4, scale: 0.96 }}
                                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                                exit={{ opacity: 0, x: -8, scale: 0.97 }}
                                transition={{
                                  duration: 0.22,
                                  delay: Math.min(cat.items.length, 5) * 0.045,
                                  ease: APPLE_EASE,
                                }}
                              >
                                <a
                                  href="https://github.com/ibharath-ofcl/InfraPulse-Vendor-Work-Allocation"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] bg-white/25 dark:bg-slate-950/20 text-slate-800 dark:text-slate-200 hover:text-[#2563EB] hover:bg-white/75 dark:hover:bg-white/15 font-medium transition-colors"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="w-1.5 h-1.5 rounded-full shrink-0 bg-slate-400/70 dark:bg-slate-500 group-hover:bg-[#2563EB] group-hover:scale-110 transition-transform duration-150"
                                  />
                                  <ExternalLink className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0 transition-transform duration-150 group-hover:scale-110" />
                                  <span className="truncate flex-1 transition-transform duration-150 group-hover:translate-x-0.5">System Docs</span>
                                </a>
                              </motion.div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </nav>
        </LayoutGroup>

        {/* Bottom Operator Link */}
        {user && !isMini && (
          <div className="p-2.5 border-t border-slate-900/10 dark:border-white/10 shrink-0">
            <NavLink
              to="/profile"
              onClick={onCloseMobile}
              className="flex items-center gap-2.5 px-3 py-2 rounded-full liquid-glass-capsule hover:opacity-95 transition-all group"
            >
              <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]">
                {user.fullName?.split(' ').map(n => n[0]).join('').slice(0, 2) || 'OP'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-slate-900 dark:text-white truncate group-hover:text-[#2563EB]">
                  {user.fullName}
                </p>
                <p className="text-[10.5px] font-medium text-slate-700 dark:text-slate-300 truncate mt-0.5">
                  {user.role.replace(/_/g, ' ')}
                </p>
              </div>
              <Award className="w-3.5 h-3.5 text-[#2563EB] shrink-0 opacity-85 group-hover:opacity-100" />
            </NavLink>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Floating Rounded Adaptive Apple Liquid Glass Sidebar Card */}
      <aside
        data-testid="desktop-sidebar-card"
        className={`hidden lg:flex lg:self-start flex-col shrink-0 h-auto max-h-full rounded-[24px] liquid-glass-panel overflow-hidden transition-[width] duration-300 ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Out Drawer with spring entrance */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={APPLE_SPRING}
              className="fixed top-0 bottom-0 left-0 z-50 w-[272px] liquid-glass-panel rounded-r-[24px] lg:hidden"
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
