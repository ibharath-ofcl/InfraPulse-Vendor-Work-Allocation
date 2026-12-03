import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FolderKanban, 
  MapPin, 
  Sliders, 
  HardHat, 
  ShieldCheck, 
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
  Sparkles,
  Compass,
  Award,
  FileText,
  HelpCircle
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { Permission } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { useTheme } from '../../context/ThemeContext';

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
  tileBg: string;
  requiredPermission?: Permission;
}

interface CollapsibleCategoryDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tileBg: string;
  items: NavItemDef[];
}

const directNavItems: NavItemDef[] = [
  {
    label: 'Dashboard',
    path: '/overview',
    icon: LayoutDashboard,
    tileBg: 'bg-[#2563EB]',
    requiredPermission: 'VIEW_OVERVIEW',
  },
  {
    label: 'Projects Portfolio',
    path: '/projects',
    icon: FolderKanban,
    tileBg: 'bg-[#4F46E5]',
    requiredPermission: 'VIEW_PROJECTS',
  },
  {
    label: 'Contractors',
    path: '/vendors',
    icon: HardHat,
    tileBg: 'bg-[#F97316]',
    requiredPermission: 'VENDOR_VIEW',
  },
  {
    label: 'Work Zones',
    path: '/work-zones',
    icon: MapPin,
    tileBg: 'bg-[#F59E0B]',
    requiredPermission: 'VIEW_WORK_ZONES',
  },
  {
    label: 'Work Allocation',
    path: '/work-allocation',
    icon: Sliders,
    tileBg: 'bg-[#7C3AED]',
    requiredPermission: 'VIEW_ASSIGNED_WORK',
  },
  {
    label: 'DAG Dependencies',
    path: '/work-dependencies',
    icon: GitFork,
    tileBg: 'bg-[#0EA5E9]',
    requiredPermission: 'DEPENDENCY_VIEW',
  },
  {
    label: 'Intelligence Suite',
    path: '/intelligence',
    icon: Sparkles,
    tileBg: 'bg-[#0284C7]',
    requiredPermission: 'VIEW_PROJECTS',
  },
  {
    label: 'WorkerTrust Safety',
    path: '/workertrust',
    icon: ShieldCheck,
    tileBg: 'bg-[#16A34A]',
    requiredPermission: 'WORKER_VIEW',
  },
  {
    label: 'My Work Orders',
    path: '/my-work',
    icon: Briefcase,
    tileBg: 'bg-[#2563EB]',
    requiredPermission: 'WORK_ASSIGNMENT_ACCEPT',
  },
  {
    label: 'My Rework Actions',
    path: '/my-corrective-actions',
    icon: Wrench,
    tileBg: 'bg-[#EA580C]',
    requiredPermission: 'WORK_ASSIGNMENT_ACCEPT',
  },
];

const collapsibleCategories: CollapsibleCategoryDef[] = [
  {
    id: 'quality-evidence',
    label: 'Quality & Evidence',
    icon: ClipboardCheck,
    tileBg: 'bg-[#EC4899]',
    items: [
      { label: 'Quality Inspection', path: '/quality-inspection', icon: ShieldCheck, tileBg: 'bg-[#DB2777]', requiredPermission: 'REVIEW_EVIDENCE' },
      { label: 'Human Review', path: '/human-review', icon: ClipboardCheck, tileBg: 'bg-[#9333EA]', requiredPermission: 'REVIEW_EVIDENCE' },
      { label: 'Corrective Actions', path: '/corrective-actions', icon: Wrench, tileBg: 'bg-[#EA580C]', requiredPermission: 'REVIEW_EVIDENCE' },
      { label: 'Evidence Center', path: '/evidence', icon: Camera, tileBg: 'bg-[#0D9488]', requiredPermission: 'SUBMIT_EVIDENCE' },
    ],
  },
  {
    id: 'finance-analytics',
    label: 'Finance & Analytics',
    icon: Landmark,
    tileBg: 'bg-[#0D9488]',
    items: [
      { label: 'Milestones & Payments', path: '/milestones', icon: Landmark, tileBg: 'bg-[#0F766E]', requiredPermission: 'VIEW_MILESTONES' },
      { label: 'Analytics & Scoring', path: '/analytics', icon: BarChart3, tileBg: 'bg-[#2563EB]', requiredPermission: 'VIEW_ANALYTICS' },
      { label: 'Reports Export', path: '/reports', icon: FileSpreadsheet, tileBg: 'bg-[#4F46E5]', requiredPermission: 'EXPORT_REPORTS' },
    ],
  },
  {
    id: 'audit-governance',
    label: 'Audit & Governance',
    icon: FileText,
    tileBg: 'bg-[#EA580C]',
    items: [
      { label: 'Audit Trail', path: '/audit-trail', icon: History, tileBg: 'bg-[#D97706]', requiredPermission: 'VIEW_AUDIT_TRAIL' },
      { label: 'User Management', path: '/users', icon: Users, tileBg: 'bg-[#334155]', requiredPermission: 'MANAGE_USERS' },
    ],
  },
  {
    id: 'identity-help',
    label: 'Profile & Support',
    icon: HelpCircle,
    tileBg: 'bg-[#10B981]',
    items: [
      { label: 'Operator Profile', path: '/profile', icon: User, tileBg: 'bg-[#059669]' },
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

  const visibleDirectItems = directNavItems.filter(
    (item) => !item.requiredPermission || hasPermission(item.requiredPermission)
  );

  const visibleCategories = collapsibleCategories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) => !item.requiredPermission || hasPermission(item.requiredPermission)
      ),
    }))
    .filter((cat) => cat.items.length > 0);

  const renderSidebarBody = (isMobileDrawer = false) => {
    const isMini = collapsed && !isMobileDrawer;

    return (
      <div className="flex flex-col h-full bg-white">
        {/* Card Header (Inspired by [Icon + Category Heading] in reference) */}
        <div
          className={`flex items-center justify-between px-3.5 py-3 border-b border-slate-100 shrink-0 ${
            isMini ? 'justify-center px-2' : ''
          }`}
        >
          {isMobileDrawer ? (
            <BrandLogo size="sm" showText={true} showTagline={false} theme={resolvedTheme} />
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shadow-[0_2px_8px_rgba(37,99,235,0.28)] shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              {!isMini && (
                <span className="text-[14px] font-bold text-slate-900 tracking-tight truncate">
                  Operations Hub
                </span>
              )}
            </div>
          )}

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563EB] hover:bg-blue-50/70 transition-colors shrink-0"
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

        {/* Navigation Pill Rows with Vivid Colorful Icon Tiles */}
        <nav
          aria-label="Primary Sidebar Navigation"
          className="flex-1 overflow-y-auto p-2.5 space-y-1.5 sidebar-scrollbar-light"
        >
          {visibleDirectItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                title={isMini ? item.label : undefined}
                className={({ isActive }) => `
                  group flex items-center gap-2.5 px-2.5 py-2 rounded-xl border transition-all duration-150
                  ${isActive
                    ? 'bg-blue-50/80 dark:bg-blue-500/15 border-blue-400/80 dark:border-blue-400/50 text-[#1D4ED8] dark:text-blue-300 font-bold shadow-[0_1px_6px_rgba(37,99,235,0.12)]'
                    : 'bg-white dark:bg-slate-900/70 border-slate-200/85 dark:border-slate-800 hover:border-blue-300/80 dark:hover:border-blue-500/50 hover:bg-blue-50/60 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white font-medium'
                  }
                  ${isMini ? 'justify-center px-1.5' : ''}
                `}
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`w-7 h-7 rounded-lg ${item.tileBg} text-white flex items-center justify-center shrink-0 shadow-xs transition-transform duration-150 group-hover:scale-105`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    {!isMini && (
                      <span className="truncate flex-1 text-[12.5px] leading-snug">
                        {item.label}
                      </span>
                    )}
                    {!isMini && isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] shrink-0" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}

          {/* Subtle Divider Before Expandable Category Pills */}
          {visibleCategories.length > 0 && (
            <div className="my-2 border-t border-slate-100" />
          )}

          {/* Expandable Category Pills with Right Chevron (Inspired by Reference Bottom Items) */}
          {visibleCategories.map((cat) => {
            const CatIcon = cat.icon;
            const hasActiveChild = cat.items.some((it) => location.pathname === it.path);
            const isOpen = !!expandedGroups[cat.id];

            if (isMini) {
              // In mini collapsed mode, render visible items cleanly as icon tiles
              return cat.items.map((sub) => {
                const SubIcon = sub.icon;
                return (
                  <NavLink
                    key={sub.path}
                    to={sub.path}
                    title={sub.label}
                    className={({ isActive }) => `
                      flex items-center justify-center px-1.5 py-2 rounded-xl border transition-all
                      ${isActive
                        ? 'bg-blue-50/80 border-blue-400/80 shadow-xs'
                        : 'bg-white border-slate-200/85 hover:border-blue-300/80'
                      }
                    `}
                  >
                    <span className={`w-7 h-7 rounded-lg ${sub.tileBg} text-white flex items-center justify-center shadow-xs`}>
                      <SubIcon className="w-3.5 h-3.5" />
                    </span>
                  </NavLink>
                );
              });
            }

            return (
              <div
                key={cat.id}
                className={`rounded-xl border transition-all overflow-hidden ${
                  hasActiveChild || isOpen
                    ? 'border-blue-200 bg-slate-50/50'
                    : 'border-slate-200/85 bg-white hover:border-blue-300/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(cat.id)}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-800/80"
                >
                  <span className={`w-7 h-7 rounded-lg ${cat.tileBg} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                    <CatIcon className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className={`truncate flex-1 text-[12.5px] ${
                      hasActiveChild ? 'font-bold text-[#1D4ED8]' : 'font-semibold text-slate-700'
                    }`}
                  >
                    {cat.label}
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
                      isOpen ? 'rotate-90 text-[#2563EB]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-2 pb-2 pt-0.5 space-y-1 bg-slate-50/60 border-t border-slate-100">
                    {cat.items.map((sub) => {
                      const SubIcon = sub.icon;
                      return (
                        <NavLink
                          key={sub.path}
                          to={sub.path}
                          onClick={onCloseMobile}
                          className={({ isActive }) => `
                            flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-all
                            ${isActive
                              ? 'bg-white dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-300 font-bold border border-blue-300/80 dark:border-blue-400/50 shadow-2xs'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/90 font-medium border border-transparent'
                            }
                          `}
                        >
                          <span className={`w-5 h-5 rounded-md ${sub.tileBg} text-white flex items-center justify-center shrink-0`}>
                            <SubIcon className="w-3 h-3" />
                          </span>
                          <span className="truncate flex-1">{sub.label}</span>
                        </NavLink>
                      );
                    })}

                    {cat.id === 'identity-help' && (
                      <a
                        href="https://github.com/ibharath-ofcl/InfraPulse-Vendor-Work-Allocation"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-slate-600 hover:text-[#2563EB] hover:bg-white/80 font-medium transition-colors"
                      >
                        <span className="w-5 h-5 rounded-md bg-slate-600 text-white flex items-center justify-center shrink-0">
                          <ExternalLink className="w-3 h-3" />
                        </span>
                        <span className="truncate flex-1">System Docs</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Compact Operator Status Pill */}
        {user && !isMini && (
          <div className="p-2.5 border-t border-slate-100 bg-slate-50/70 shrink-0">
            <NavLink
              to="/profile"
              onClick={onCloseMobile}
              className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-slate-200/80 hover:border-blue-300 transition-all shadow-2xs group"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#2563EB] to-[#3B82F6] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {user.fullName?.split(' ').map(n => n[0]).join('').slice(0, 2) || 'OP'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-bold text-slate-800 truncate group-hover:text-[#2563EB]">
                  {user.fullName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-[9.5px] font-mono font-semibold text-slate-500 truncate">
                    {user.role}
                  </span>
                </div>
              </div>
              <Award className="w-3.5 h-3.5 text-[#2563EB] shrink-0 opacity-70 group-hover:opacity-100" />
            </NavLink>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Floating Rounded White Sidebar Card */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-[104px] max-h-[calc(100vh-120px)] rounded-2xl border border-slate-200/90 shadow-[0_2px_12px_rgba(15,23,42,0.05)] overflow-hidden transition-all duration-300 ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      {/* Mobile Slide-Out Drawer */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-[272px] bg-white border-r border-slate-200 shadow-2xl lg:hidden transition-transform duration-300 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderSidebarBody(true)}
      </aside>
    </>
  );
};
