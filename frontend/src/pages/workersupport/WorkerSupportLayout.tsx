import React, { useState } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Bot,
  Compass,
  FileBadge2,
  HeartPulse,
  HelpCircle,
  Home,
  LogOut,
  MapPin,
  Menu,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/DomTranslationObserver';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ThemeSwitcher } from '../../components/common/ThemeSwitcher';
import { CustomSelect } from '../../components/common/CustomSelect';
import { AnimatedRouteOutlet, RouteNavigationEffects } from '../../components/common/MotionPrimitives';
import liquidBackdrop from '../../assets/infrapulse-liquid-backdrop.webp';
import { WorkerSupportProvider, useWorkerSupport } from './WorkerSupportContext';
import { WelfareAssistantChatWidget } from './WelfareAssistantChatWidget';
import {
  WORKER_SUPPORT_LANGUAGES,
  WorkerSupportCopyBundle,
  WorkerSupportLang,
  getWorkerSupportCopy,
  normalizeWorkerSupportLang,
} from './workerSupportCopy';

interface NavTabItem {
  to: string;
  key: keyof WorkerSupportCopyBundle;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const PRIMARY_TABS: NavTabItem[] = [
  { to: '/worker-support', key: 'navHome', icon: Home, end: true },
  { to: '/worker-support/nearby', key: 'navNearby', icon: MapPin },
  { to: '/worker-support/food-stay', key: 'navFoodStay', icon: UtensilsCrossed },
  { to: '/worker-support/healthcare', key: 'navHealthWater', icon: HeartPulse },
  { to: '/worker-support/saved', key: 'navSaved', icon: Bookmark },
];

const SECONDARY_LINKS: NavTabItem[] = [
  { to: '/worker-support/schemes', key: 'navSchemes', icon: FileBadge2 },
  { to: '/worker-support/recommendations', key: 'navBenefits', icon: Compass },
  { to: '/worker-support/assistant', key: 'navAssistant', icon: Bot },
  { to: '/worker-support/help', key: 'navHelp', icon: HelpCircle },
];

const WorkerSupportShellInner: React.FC = () => {
  const { resolvedTheme, siteSettings } = useTheme();
  const { language, setLanguage } = useI18n();
  const { isLoading: operatorLoading, user: operatorUser } = useAuth();
  const {
    hasAccess,
    isWorkerSession,
    isOperatorView,
    workerSummary,
    eligibleWorkers,
    selectedOperatorWorkerId,
    selectOperatorWorker,
    homeData,
    signOutWorker,
  } = useWorkerSupport();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [assistantDrawerOpen, setAssistantDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const onDedicatedAssistantRoute = location.pathname.endsWith('/assistant');
  const activeWorkerLang: WorkerSupportLang = normalizeWorkerSupportLang(
    language === 'en' && workerSummary?.preferredLanguage
      ? workerSummary.preferredLanguage
      : language
  );
  const copy = getWorkerSupportCopy(activeWorkerLang);

  if (operatorLoading && !isWorkerSession) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-ink-primary">
        <div className="liquid-glass-panel rounded-full px-5 py-3 text-xs font-semibold text-ink-secondary">
          Restoring Worker Support session...
        </div>
      </div>
    );
  }

  if (!operatorLoading && !hasAccess) {
    return <Navigate to="/worker-support/login" replace state={{ from: location.pathname }} />;
  }

  const unreadCount = homeData?.unreadNotificationsCount ?? 0;

  return (
    <div className="min-h-screen relative flex flex-col text-ink-primary pb-20 md:pb-6 overflow-x-hidden">
      {/* Shared Ambient Liquid Glass Wallpaper Layer */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 -z-20 pointer-events-none select-none overflow-hidden ${
          siteSettings.showBackgroundWallpaper ? '' : 'bg-[#F1F5F9] dark:bg-[#090E1A]'
        }`}
      >
        {siteSettings.showBackgroundWallpaper && (
          <>
            <img
              src={liquidBackdrop}
              alt=""
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover opacity-55 dark:opacity-45"
            />
            <div className="absolute inset-0 liquid-glass-backdrop-glaze" />
          </>
        )}
      </div>

      {/* Top Worker Support Navigation Shell (2-row aligned glass header matching InfraPulse curvature) */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 sm:pt-4">
        <div className="max-w-[1360px] mx-auto rounded-[24px] liquid-glass-panel px-4 sm:px-5 py-3 space-y-2.5 overflow-hidden">
          {/* Row 1: Brand Identity + Language / Worker Context / Theme / Portal Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
            <Link
              to="/worker-support"
              className="inline-flex items-center gap-2.5 min-w-0 liquid-glass-pill-scrim px-3 py-1.5 rounded-full transition-colors shrink"
            >
              <BrandLogo
                size="sm"
                showText={false}
                theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
              />
              <div className="min-w-0">
                <p
                  data-i18n-skip="true"
                  className="text-xs sm:text-sm font-bold text-ink-primary whitespace-nowrap truncate"
                >
                  {copy.brandTitle}
                </p>
                <p
                  data-i18n-skip="true"
                  className="text-[10.5px] text-ink-secondary truncate hidden xl:block"
                >
                  {copy.tagline}
                </p>
              </div>
            </Link>

            {/* Right Identity & Controls */}
            <div className="flex items-center flex-wrap sm:flex-nowrap justify-end gap-2 shrink-0">
              <div className="w-[132px] shrink-0">
                <CustomSelect
                  aria-label="Worker Support Language"
                  value={activeWorkerLang}
                  onChange={(e) => setLanguage(normalizeWorkerSupportLang(e.target.value))}
                  className="w-full rounded-full px-3.5 py-1.5 text-xs font-semibold min-h-[38px]"
                  options={WORKER_SUPPORT_LANGUAGES.map((l) => ({
                    value: l.code,
                    label: l.nativeLabel,
                  }))}
                />
              </div>

              {isOperatorView && eligibleWorkers.length > 0 && (
                <div className="hidden sm:block w-[238px] xl:w-[258px] shrink-0">
                  <CustomSelect
                    aria-label="Inspect worker support view"
                    value={selectedOperatorWorkerId || eligibleWorkers[0]?.workerId || ''}
                    onChange={(e) => {
                      void selectOperatorWorker(e.target.value);
                    }}
                    className="w-full rounded-full px-3.5 py-1.5 text-xs font-semibold min-h-[38px]"
                    options={eligibleWorkers.map((w) => ({
                      value: w.workerId,
                      label: `${w.fullName} (${w.workerCode})`,
                    }))}
                  />
                </div>
              )}

              {isWorkerSession && workerSummary && (
                <div className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-card/85 border border-surface-border text-xs text-ink-secondary whitespace-nowrap shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
                  <span>
                    Worker: <strong className="text-ink-primary">{workerSummary.fullName}</strong> (
                    {workerSummary.workerCode})
                  </span>
                </div>
              )}

              <Link
                to="/worker-support"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative w-[38px] h-[38px] liquid-glass-circle text-ink-primary hover:text-[#1F3FAC] transition-colors inline-flex items-center justify-center shrink-0"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </Link>

              <div className="hidden md:flex items-center shrink-0">
                <ThemeSwitcher compact />
              </div>

              {isWorkerSession ? (
                <button
                  type="button"
                  onClick={() => {
                    signOutWorker();
                    navigate('/worker-support/login');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-surface-border bg-surface-card/85 hover:bg-rose-500/10 hover:text-rose-600 text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              ) : (
                <Link
                  to="/workertrust"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-surface-border bg-surface-card/85 hover:bg-surface-hover text-xs font-semibold text-ink-primary transition-colors min-h-[38px] whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Back to Portal</span>
                </Link>
              )}

              <button
                type="button"
                aria-label="Open more worker support sections"
                onClick={() => setMobileMoreOpen((v) => !v)}
                className="lg:hidden w-[38px] h-[38px] rounded-full border border-surface-border bg-surface-card/85 text-ink-primary inline-flex items-center justify-center shrink-0"
              >
                {mobileMoreOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Row 2 (Desktop): Balanced Single-Line Navigation Tabs + Role Pill */}
          <div className="hidden lg:flex items-center justify-between gap-2 pt-2.5 border-t border-surface-border/70">
            <nav
              aria-label="Worker Support Navigation"
              className="flex flex-wrap items-center gap-1 min-w-0"
            >
              {[...PRIMARY_TABS, ...SECONDARY_LINKS].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={Boolean(item.end)}
                    data-i18n-skip="true"
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#1F3FAC] text-white shadow-sm'
                          : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-hover/75'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy[item.key]}</span>
                  </NavLink>
                );
              })}
            </nav>

            {isOperatorView && operatorUser && (
              <div className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/12 border border-blue-500/25 text-[11px] font-bold text-blue-700 dark:text-blue-300 whitespace-nowrap shrink-0">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{operatorUser.role}</span>
              </div>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Context Pill when Row 2 is collapsed */}
        {(workerSummary || isOperatorView) && (
          <div className="lg:hidden max-w-[1360px] mx-auto mt-2 px-1 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-card/85 border border-surface-border text-ink-secondary shadow-sm max-w-full truncate">
              <Sparkles className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
              {workerSummary ? (
                <span className="truncate">
                  Worker: <strong className="text-ink-primary">{workerSummary.fullName}</strong> ({workerSummary.workerCode})
                </span>
              ) : (
                <span>Loading worker assignment...</span>
              )}
              {isOperatorView && operatorUser && (
                <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[10px] font-bold shrink-0">
                  Operator View ({operatorUser.role})
                </span>
              )}
            </div>
          </div>
        )}

        {/* Mobile / Tablet Expandable Drawer */}
        {mobileMoreOpen && (
          <div className="lg:hidden max-w-[1360px] mx-auto mt-2 rounded-2xl liquid-glass-panel p-3 space-y-2">
            {isOperatorView && eligibleWorkers.length > 0 && (
              <div className="sm:hidden pb-2 border-b border-surface-border">
                <CustomSelect
                  aria-label="Viewing Worker"
                  value={selectedOperatorWorkerId || eligibleWorkers[0]?.workerId || ''}
                  onChange={(e) => {
                    void selectOperatorWorker(e.target.value);
                  }}
                  options={eligibleWorkers.map((w) => ({
                    value: w.workerId,
                    label: `${w.fullName} (${w.workerCode})`,
                  }))}
                />
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[...PRIMARY_TABS, ...SECONDARY_LINKS].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={Boolean(item.end)}
                    onClick={() => setMobileMoreOpen(false)}
                    data-i18n-skip="true"
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold min-h-[44px] ${
                        isActive
                          ? 'bg-[#1F3FAC] text-white'
                          : 'bg-surface-card/80 text-ink-primary border border-surface-border'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{copy[item.key]}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Workspace (edge-aligned with top header card) */}
      <main className="flex-1 w-full px-3 sm:px-6 pt-4">
        <div className="max-w-[1360px] mx-auto w-full">
          <RouteNavigationEffects transitionKey={`${location.pathname}${location.hash}`} />
          <AnimatedRouteOutlet />
        </div>
      </main>

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        aria-label="Mobile quick tabs"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-2 pb-2 pt-1.5 bg-surface-card/95 backdrop-blur-xl border-t border-surface-border shadow-lg"
      >
        <div className="grid grid-cols-5 gap-1">
          {PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={Boolean(item.end)}
                data-i18n-skip="true"
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-semibold min-h-[48px] transition-colors ${
                    isActive
                      ? 'bg-[#1F3FAC] text-white'
                      : 'text-ink-secondary hover:bg-surface-hover'
                  }`
                }
              >
                <Icon className="w-4 h-4 mb-0.5" aria-hidden="true" />
                <span className="truncate max-w-full">{copy[item.key]}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Floating Welfare Assistant Drawer Toggle */}
      {!onDedicatedAssistantRoute && (
        <>
          <button
            type="button"
            onClick={() => setAssistantDrawerOpen((prev) => !prev)}
            aria-label="Toggle Welfare Assistant Drawer"
            className="fixed bottom-24 md:bottom-6 right-4 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#1F3FAC] hover:bg-[#19338D] text-white text-xs font-bold shadow-xl border border-white/25"
          >
            <Bot className="w-4 h-4" />
            <span className="hidden sm:inline">Welfare Assistant</span>
          </button>

          {assistantDrawerOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Welfare Assistant Quick Drawer"
              className="fixed bottom-24 md:bottom-20 right-3 sm:right-6 z-50 w-[calc(100vw-24px)] sm:w-[440px] max-h-[75vh] rounded-3xl liquid-glass-panel border border-surface-border shadow-2xl p-4 flex flex-col"
            >
              <WelfareAssistantChatWidget
                compact
                onClose={() => setAssistantDrawerOpen(false)}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const WorkerSupportLayout: React.FC = () => (
  <WorkerSupportProvider>
    <WorkerSupportShellInner />
  </WorkerSupportProvider>
);
