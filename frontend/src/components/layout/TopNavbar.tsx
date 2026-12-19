import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Search,
  Menu,
  ChevronDown,
  User,
  ShieldCheck,
  LogOut,
  Check,
  Layers,
  Clock,
  Settings,
  ArrowRight
} from 'lucide-react';
import { projectService } from '../../services/projectService';
import { commandCenterService } from '../../services/commandCenterService';
import { FALLBACK_PROJECTS } from '../../data/fallbackProjects';
import { OperationalAlertItem } from '../../types/commandCenter';
import { Permission } from '../../types';
import { useAuth } from '../../auth/useAuth';
import { BrandLogo } from '../common/BrandLogo';
import { AnimatedDropdown, AnimatedModalShell, APPLE_EASE } from '../common/MotionPrimitives';
import { useTheme } from '../../context/ThemeContext';
import { getIndianLanguageMeta } from '../../i18n/indianLanguages';
import { formatSiteTimestamp } from '../../utils/settingsFormatters';

interface HeaderProjectItem {
  id: string;
  projectCode: string;
  projectName: string;
  primaryPincode: string;
  state?: string;
}

interface QuickJumpItem {
  label: string;
  badge: string;
  path: string;
  keywords: string;
  permission?: Permission;
  roles?: string[];
}

const QUICK_JUMP_ROUTES: QuickJumpItem[] = [
  { label: 'Operations Dashboard', badge: 'Overview', path: '/overview', keywords: 'dashboard home overview metrics', permission: 'VIEW_OVERVIEW' },
  { label: 'InfraPulse Command Center', badge: 'Command', path: '/command-center', keywords: 'command center alerts telemetry map' },
  { label: 'Projects Portfolio', badge: 'Projects', path: '/projects', keywords: 'projects corridor fiber road', permission: 'VIEW_PROJECTS' },
  { label: 'Contractors Directory', badge: 'Vendors', path: '/vendors', keywords: 'vendors contractors apex', permission: 'VENDOR_VIEW' },
  { label: 'Geographical Work Zones', badge: 'Zones', path: '/work-zones', keywords: 'work zones pincode map geofence 560001', permission: 'VIEW_WORK_ZONES' },
  { label: 'Vendor Work Allocation', badge: 'Work Orders', path: '/work-allocation', keywords: 'work allocation assignments', permission: 'ALLOCATE_WORK' },
  { label: 'My Assigned Work Orders', badge: 'Contractor', path: '/my-work', keywords: 'my work orders vendor assignments', roles: ['VENDOR', 'PLATFORM_ADMIN'] },
  { label: 'DAG Dependency Engine', badge: 'DAG', path: '/work-dependencies', keywords: 'dag dependencies blocked prerequisites', permission: 'DEPENDENCY_VIEW' },
  { label: 'Intelligence Suite & QA Gates', badge: 'AI Suite', path: '/intelligence', keywords: 'intelligence contracts defects predictive risk', permission: 'INTELLIGENCE_VIEW' },
  { label: 'Nano Visual Studio & Blueprints', badge: 'Studio', path: '/nano-studio', keywords: 'nano studio banana visual blueprint' },
  { label: 'WorkerTrust Workforce & Video KYC', badge: 'WorkerTrust', path: '/workertrust', keywords: 'workertrust video kyc qr gate attendance safety', permission: 'WORKER_VIEW' },
  { label: 'InfraPulse SmartBid Procurement', badge: 'SmartBid', path: '/smartbid', keywords: 'smartbid tender bid evaluation marketplace contractor award', permission: 'SMARTBID_VIEW' },
  { label: 'Human Review Queue', badge: 'Inspection', path: '/human-review', keywords: 'human review queue qa', permission: 'REVIEW_EVIDENCE' },
  { label: 'AI Quality Assurance', badge: 'Quality', path: '/quality-inspection', keywords: 'quality inspection checklist', roles: ['PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER'] },
  { label: 'Photo Evidence Vault', badge: 'Evidence', path: '/evidence', keywords: 'photo evidence geotag vault' },
  { label: 'Corrective Action & Rework Ledger', badge: 'Rework', path: '/corrective-actions', keywords: 'corrective actions rework', permission: 'REVIEW_EVIDENCE' },
  { label: 'Vendor Remediation Portal', badge: 'Rework', path: '/my-corrective-actions', keywords: 'my corrective actions vendor remediation', roles: ['VENDOR', 'PLATFORM_ADMIN'] },
  { label: 'Milestones & Payments', badge: 'Finance', path: '/milestones', keywords: 'milestones payments escrow disburse', permission: 'VIEW_MILESTONES' },
  { label: 'Compliance Audit Trail', badge: 'Audit', path: '/audit-trail', keywords: 'audit trail sha256 compliance logs', permission: 'VIEW_AUDIT_TRAIL' },
  { label: 'Enterprise Reports Export', badge: 'Reports', path: '/reports', keywords: 'reports csv export', permission: 'EXPORT_REPORTS' },
  { label: 'Platform User Management', badge: 'Admin', path: '/users', keywords: 'users roles permissions', permission: 'MANAGE_USERS' },
  { label: 'Operator Profile & Persona Switcher', badge: 'Profile', path: '/profile', keywords: 'profile role persona account' },
  { label: 'Website Settings & Appearance', badge: 'Settings', path: '/settings', keywords: 'settings liquid glass dark mode language' },
];

interface TopNavbarProps {
  onOpenMobile: () => void;
  collapsed?: boolean;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({ onOpenMobile }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, hasPermission, logout } = useAuth();
  const { resolvedTheme, siteSettings } = useTheme();

  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');
  const [headerProjects, setHeaderProjects] = useState<HeaderProjectItem[]>(() =>
    FALLBACK_PROJECTS.map((p) => ({
      id: p.id,
      projectCode: p.projectCode,
      projectName: p.projectName,
      primaryPincode: p.primaryPincode,
      state: p.state,
    }))
  );
  const [headerAlerts, setHeaderAlerts] = useState<OperationalAlertItem[]>([]);
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState<Date>(() => new Date());

  const projectRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (projectRef.current && !projectRef.current.contains(e.target as Node)) {
        setProjectDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getPageTitle = (path: string) => {
    if (path.startsWith('/projects/')) return 'Project Command Workspace';
    if (path.startsWith('/vendors/')) return 'Contractor Intelligence';
    if (path.startsWith('/work-allocation/') || path.startsWith('/work-assignments/')) {
      return 'Work Order Lifecycle';
    }
    if (path.startsWith('/human-review/')) return 'Quality Inspection Workspace';
    if (path.startsWith('/analytics/')) return 'Performance Analytics';
    switch (path) {
      case '/overview': return 'Operations Dashboard';
      case '/command-center': return 'Command Center';
      case '/projects': return 'Project Portfolio';
      case '/work-zones': return 'Geographical Work Zones';
      case '/work-allocation': return 'Vendor Work Allocation';
      case '/work-dependencies': return 'DAG Dependency Engine';
      case '/vendors': return 'Contractor Directory';
      case '/quality-inspection': return 'AI Quality Assurance';
      case '/human-review': return 'Quality Inspection & Human Review';
      case '/corrective-actions': return 'Corrective Action & Rework Ledger';
      case '/my-work': return 'My Assigned Work Orders';
      case '/my-corrective-actions': return 'Vendor Remediation Portal';
      case '/evidence': return 'Photo Evidence Vault';
      case '/milestones': return 'Milestones & Payments';
      case '/analytics': return 'Performance Analytics';
      case '/reports': return 'Enterprise Reports Export';
      case '/audit-trail': return 'Compliance Audit Trail';
      case '/intelligence': return 'Intelligence Suite & Quality Gates';
      case '/nano-studio': return 'Nano Visual Studio & Site Blueprints';
      case '/workertrust': return 'WorkerTrust Workforce & Site Safety';
      case '/smartbid': return 'InfraPulse SmartBid Procurement';
      case '/users': return 'Platform User Management';
      case '/profile': return 'Operator Profile & Identity';
      case '/settings': return 'Website Settings & Preferences';
      default: return 'Operations Command Center';
    }
  };

  useEffect(() => {
    let active = true;
    projectService
      .getProjects({ size: 25 })
      .then((res) => {
        if (!active || !res?.content?.length) return;
        setHeaderProjects(
          res.content.map((p) => ({
            id: p.id,
            projectCode: p.projectCode,
            projectName: p.projectName,
            primaryPincode: p.primaryPincode,
            state: p.state,
          }))
        );
      })
      .catch(() => {});

    if (siteSettings.enableOperationalAlerts) {
      commandCenterService
        .getAlerts({})
        .then((res) => {
          if (active) setHeaderAlerts(Array.isArray(res) ? res.slice(0, 6) : []);
        })
        .catch(() => {
          if (active) setHeaderAlerts([]);
        });
    } else {
      setHeaderAlerts([]);
    }

    return () => {
      active = false;
    };
  }, [user?.id, user?.role, siteSettings.enableOperationalAlerts]);

  const selectedProjectName = selectedProjectId === 'ALL'
    ? 'All Active Projects'
    : headerProjects.find((p) => p.id === selectedProjectId)?.projectName || 'Project Scope';

  const permittedJumpRoutes = useMemo(() => {
    return QUICK_JUMP_ROUTES.filter((item) => {
      if (item.roles && (!user?.role || !item.roles.includes(user.role))) return false;
      if (item.permission && !hasPermission(item.permission)) return false;
      return true;
    });
  }, [hasPermission, user?.role]);

  const filteredSearchProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return headerProjects.slice(0, 3);
    return headerProjects
      .filter(
        (p) =>
          p.projectName.toLowerCase().includes(q) ||
          p.projectCode.toLowerCase().includes(q) ||
          p.primaryPincode.includes(q) ||
          (p.state && p.state.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [headerProjects, searchQuery]);

  const filteredJumpRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return permittedJumpRoutes.slice(0, 5);
    return permittedJumpRoutes
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.badge.toLowerCase().includes(q) ||
          item.keywords.includes(q)
      )
      .slice(0, 6);
  }, [permittedJumpRoutes, searchQuery]);

  const activeAlertsCount = useMemo(
    () => headerAlerts.filter((a) => a.status !== 'RESOLVED').length,
    [headerAlerts]
  );

  const handleSignOut = async () => {
    setProfileDropdownOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 w-full px-3 sm:px-5 lg:px-6 pt-3 sm:pt-4 bg-transparent pointer-events-none">
      <div className="pointer-events-auto w-full min-h-[82px] sm:min-h-[96px] liquid-glass-panel rounded-[24px] px-3 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 sm:gap-4 lg:gap-6">
        {/* Left: Mobile Drawer Button & Crisp Institutional Brand Identity */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80 lg:hidden transition-colors"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => navigate(hasPermission('VIEW_OVERVIEW') ? '/overview' : '/command-center')}
            className="flex items-center text-left focus:outline-none group liquid-glass-pill-scrim px-2.5 py-1.5 rounded-2xl transition-colors"
          >
            <BrandLogo size="md" showText={true} showTagline={true} theme={resolvedTheme} />
          </button>
        </div>

        {/* Center: Clean Solid Cobalt Command Banner */}
        <div className="hidden md:flex flex-1 min-w-0 justify-center">
          <div className="w-full h-[58px] sm:h-[64px] px-5 lg:px-8 rounded-2xl bg-[#1D4ED8]/[0.94] backdrop-blur-md border border-blue-400/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_14px_rgba(29,78,216,0.28)] flex flex-col items-center justify-center text-center overflow-hidden">
            <span className="text-white font-bold text-sm lg:text-base leading-tight truncate max-w-full">
              InfraPulse Management System
            </span>
            {siteSettings.showHeaderSubtitle && (
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={location.pathname}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.18, ease: APPLE_EASE }}
                  className="text-xs font-medium text-blue-100 mt-1 truncate max-w-full"
                >
                  {getPageTitle(location.pathname)} — Vendor &amp; QA Coordination
                </motion.span>
              </AnimatePresence>
            )}
          </div>
        </div>

        {/* Right: Stacked Two-Row Utility / Welcome / Telemetry + Signature Red Pill Log Out */}
        <div className="flex flex-col items-end justify-center gap-2 shrink-0">
          {/* Top Row: Compact Controls + Welcome! Name + Rounded Red Log Out Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Quick Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-200 hover:text-[#2563EB] bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/15 border border-white/65 dark:border-white/15 hover:border-blue-300 rounded-lg transition-colors"
              title="Quick Search (Cmd+K)"
              aria-label="Open global search"
            >
              <Search className="w-3.5 h-3.5 text-[#2563EB]" />
              <kbd className="hidden 2xl:inline-block px-1 py-0.5 text-[9.5px] font-mono bg-white border border-slate-200 rounded text-slate-500">
                Cmd+K
              </kbd>
            </button>

            {/* Project Scope Dropdown */}
            <div className="relative hidden sm:block" ref={projectRef}>
              <button
                type="button"
                onClick={() => setProjectDropdownOpen(!projectDropdownOpen)}
                className="flex items-center gap-1.5 px-2 py-1 text-[11.5px] text-slate-800 dark:text-slate-100 bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/15 border border-white/65 dark:border-white/15 hover:border-blue-300 rounded-lg transition-colors max-w-[145px] xl:max-w-[175px]"
                title="Filter by Project Scope"
              >
                <Layers className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <span className="truncate font-medium">{selectedProjectName}</span>
                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
              </button>

              <AnimatePresence>
                {projectDropdownOpen && (
                  <AnimatedDropdown className="absolute right-0 mt-1.5 w-72 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-2 z-50 text-xs">
                  <div className="px-3 py-1.5 mb-1 font-semibold text-xs text-slate-500">
                    Select Project Scope
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-80 overflow-y-auto custom-scrollbar">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProjectId('ALL');
                        setProjectDropdownOpen(false);
                        if (location.pathname.startsWith('/projects/')) {
                          navigate('/projects');
                        }
                      }}
                      className={`w-full px-3 py-2.5 rounded-lg text-left flex items-center justify-between border transition-colors ${
                        selectedProjectId === 'ALL'
                          ? 'text-[#2563EB] font-semibold bg-blue-50/70 border-blue-200/80'
                          : 'text-slate-700 dark:text-slate-200 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>All Active Projects</span>
                      {selectedProjectId === 'ALL' && <Check className="w-3.5 h-3.5 text-[#2563EB]" />}
                    </button>
                    {headerProjects.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(proj.id);
                          setProjectDropdownOpen(false);
                          navigate(`/projects/${proj.id}`);
                        }}
                        className={`w-full px-3 py-2.5 rounded-lg text-left flex items-center justify-between gap-2 border transition-colors ${
                          selectedProjectId === proj.id
                            ? 'text-[#2563EB] font-semibold bg-blue-50/70 border-blue-200/80'
                            : 'text-slate-700 dark:text-slate-200 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-medium leading-snug">{proj.projectName}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">PIN {proj.primaryPincode} — {proj.projectCode}</p>
                        </div>
                        {selectedProjectId === proj.id && <Check className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />}
                      </button>
                    ))}
                  </div>
                  </AnimatedDropdown>
                )}
              </AnimatePresence>
            </div>

            {/* Separate Website Settings Center Button */}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                location.pathname === '/settings'
                  ? 'bg-[#1D4ED8] text-white border-blue-400 shadow-xs'
                  : 'text-slate-700 dark:text-slate-100 hover:text-[#2563EB] bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/15 border-white/65 dark:border-white/15 hover:border-blue-300'
              }`}
              aria-label="Open Website Settings"
              title="Website Settings (Theme, Liquid Glass, Density & Regional)"
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Settings</span>
            </button>

            {/* Operational Alerts Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotificationOpen(!notificationOpen)}
                className={`relative p-1.5 rounded-lg border transition-colors ${
                  siteSettings.enableOperationalAlerts
                    ? 'text-slate-600 dark:text-slate-200 hover:text-[#2563EB] bg-slate-50 dark:bg-slate-800 hover:bg-blue-50/70 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 hover:border-blue-200'
                    : 'text-slate-400 dark:text-slate-500 bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/60'
                }`}
                aria-label="Operational Notifications"
                title={
                  siteSettings.enableOperationalAlerts
                    ? 'Operational Notifications'
                    : 'Operational Alert Indicators Paused (configure in Settings)'
                }
              >
                <Bell className="w-3.5 h-3.5" />
                {siteSettings.enableOperationalAlerts && activeAlertsCount > 0 && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>

              <AnimatePresence>
                {notificationOpen && (
                  <AnimatedDropdown className="absolute right-0 mt-1.5 w-80 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/70">
                    <span className="font-bold text-slate-900 dark:text-white">Operational Alerts</span>
                    {siteSettings.enableOperationalAlerts ? (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${
                        activeAlertsCount > 0
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}>
                        {activeAlertsCount} Active
                      </span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700">
                        Indicators Paused
                      </span>
                    )}
                  </div>
                  {siteSettings.enableOperationalAlerts ? (
                    <div>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                        {headerAlerts.length === 0 ? (
                          <div className="p-4 text-center text-slate-500 dark:text-slate-400 text-[11px]">
                            No active operational alerts in your scope.
                          </div>
                        ) : (
                          headerAlerts.map((alert) => (
                            <button
                              key={alert.id}
                              type="button"
                              onClick={() => {
                                setNotificationOpen(false);
                                navigate('/command-center');
                              }}
                              className="w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className={`font-semibold text-[11px] truncate ${
                                  alert.severity === 'CRITICAL' || alert.severity === 'HIGH'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}>
                                  {alert.title}
                                </p>
                                <span className="text-[9.5px] font-mono text-slate-400 shrink-0">{alert.status}</span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300 mt-0.5 text-[11px] line-clamp-2">
                                {alert.message}
                              </p>
                              <span className="text-[10px] text-blue-600 dark:text-blue-400 mt-1 block">
                                {alert.projectName || 'System Scope'} &mdash; Open Command Center
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                      <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                        <button
                          type="button"
                          onClick={() => {
                            setNotificationOpen(false);
                            navigate('/command-center');
                          }}
                          className="w-full py-1.5 rounded-lg bg-[#1F3FAC] hover:bg-[#1D4ED8] text-white font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors"
                        >
                          <span>Open Live Alert Console</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-slate-600 dark:text-slate-300 text-[11px]">
                        Operational alert badges are paused in Website Settings.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setNotificationOpen(false);
                          navigate('/settings');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#1F3FAC] text-white font-semibold text-[11px]"
                      >
                        Configure Alerts in Settings
                      </button>
                    </div>
                  )}
                  </AnimatedDropdown>
                )}
              </AnimatePresence>
            </div>

            {/* Welcome! Operator Name Trigger */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl liquid-glass-pill-scrim hover:bg-white/90 dark:hover:bg-slate-800/80 transition-colors text-xs whitespace-nowrap"
                aria-label="Operator menu"
              >
                <span className="hidden lg:inline text-slate-700 dark:text-slate-200 font-medium">
                  Welcome!{' '}
                  <strong className="font-bold text-slate-900 dark:text-white">
                    {user?.fullName || 'Platform Administrator'}
                  </strong>
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center lg:hidden">
                  {user?.fullName?.charAt(0) || 'K'}
                </div>
                <ChevronDown className="w-3 h-3 text-slate-600 dark:text-slate-300 hidden lg:block" />
              </button>

              <AnimatePresence>
                {profileDropdownOpen && (
                  <AnimatedDropdown className="absolute right-0 mt-1.5 w-64 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {user?.fullName?.charAt(0) || 'K'}
                      </div>
                      <div className="min-w-0 flex-1 text-left">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.fullName || 'Platform User'}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">{user?.email || 'field@infrapulse.gov.in'}</p>
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-[#2563EB] border border-blue-200">
                      <ShieldCheck className="w-3 h-3 text-[#2563EB]" />
                      <span>{user?.role || 'PLATFORM_ADMIN'}</span>
                    </div>
                  </div>
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full px-4 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:text-[#2563EB] hover:bg-blue-50/50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>My Operator Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full px-4 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:text-[#2563EB] hover:bg-blue-50/50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Website Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full px-4 py-2 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Log Out</span>
                    </button>
                  </div>
                  </AnimatedDropdown>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm"
              title="Sign out of active operator session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center justify-end gap-2.5 text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap liquid-glass-pill-scrim px-3 py-1 rounded-full">
            <span className="font-semibold text-[#1E40AF] dark:text-blue-300">
              {user?.role || 'PLATFORM_ADMIN'}
            </span>
            <span className="text-slate-400 dark:text-slate-500">|</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
              <ShieldCheck className="w-3 h-3" />
              Session Active
            </span>
            <span className="text-slate-400 dark:text-slate-500">|</span>
            <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
              <Clock className="w-3 h-3 text-slate-600 dark:text-slate-300" />
              {formatSiteTimestamp(
                now,
                siteSettings.timeFormat,
                siteSettings.timezone,
                siteSettings.language === 'en'
                  ? 'en-US'
                  : getIndianLanguageMeta(siteSettings.language).bcp47
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Animated Global Search Modal */}
      <AnimatedModalShell
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        maxWidthClass="max-w-xl"
        ariaLabel="Global Infrastructure Quick Search"
      >
        <div className="w-full bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden text-slate-800 dark:text-slate-100">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
            <Search className="w-4 h-4 text-[#2563EB]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const firstPath = filteredJumpRoutes[0]?.path || (filteredSearchProjects[0] ? `/projects/${filteredSearchProjects[0].id}` : null);
                  if (firstPath) {
                    setSearchModalOpen(false);
                    setSearchQuery('');
                    navigate(firstPath);
                  }
                }
              }}
              placeholder="Search pages, PIN code (e.g. 560001), or project..."
              className="w-full text-sm outline-none bg-transparent text-slate-900 dark:text-white placeholder-slate-400"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setSearchModalOpen(false)}
              className="px-2 py-0.5 text-xs text-slate-500 hover:text-slate-900 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            >
              ESC
            </button>
          </div>
          <div className="p-3.5 text-xs text-slate-600 dark:text-slate-300 max-h-80 overflow-y-auto space-y-3">
            {filteredJumpRoutes.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-slate-400 mb-1.5">
                  Authorized Modules &amp; Screens
                </p>
                <div className="space-y-1">
                  {filteredJumpRoutes.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        setSearchModalOpen(false);
                        setSearchQuery('');
                        navigate(item.path);
                      }}
                      className="w-full p-2.5 rounded-xl hover:bg-blue-50/70 dark:hover:bg-slate-800 flex items-center justify-between text-left transition-colors"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100">{item.label}</span>
                      <span className="text-[10px] text-blue-700 font-semibold bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                        {item.badge}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredSearchProjects.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-slate-400 mb-1.5">
                  Active Projects Scope
                </p>
                <div className="space-y-1">
                  {filteredSearchProjects.map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => {
                        setSelectedProjectId(proj.id);
                        setSearchModalOpen(false);
                        setSearchQuery('');
                        navigate(`/projects/${proj.id}`);
                      }}
                      className="w-full p-2.5 rounded-xl hover:bg-blue-50/70 dark:hover:bg-slate-800 flex items-center justify-between text-left transition-colors"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate pr-2">
                        {proj.projectName} ({proj.projectCode})
                      </span>
                      <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                        PIN {proj.primaryPincode}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredJumpRoutes.length === 0 && filteredSearchProjects.length === 0 && (
              <div className="p-6 text-center text-slate-500 dark:text-slate-400">
                No matching permitted modules or projects found for "{searchQuery}".
              </div>
            )}
          </div>
        </div>
      </AnimatedModalShell>
    </header>
  );
};
