import React, { useEffect, useState } from 'react';
import { AppSidebar } from '../components/layout/AppSidebar';
import { TopNavbar } from '../components/layout/TopNavbar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../auth/useAuth';
import infrapulseBackdrop from '../assets/infrapulse-liquid-backdrop.webp';
import { AnimatedRouteOutlet } from '../components/common/MotionPrimitives';
import { buildAuthCacheScope, warmPrimaryRoutesOnce } from '../utils/routeDataCache';

export const DashboardLayout: React.FC = () => {
  const { siteSettings } = useTheme();
  const { user, hasPermission } = useAuth();
  const [collapsed, setCollapsed] = useState(() => siteSettings.sidebarDefaultCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Immediately reflect Sidebar Default preference when toggled or reset inside Website Settings
  useEffect(() => {
    setCollapsed(siteSettings.sidebarDefaultCollapsed);
  }, [siteSettings.sidebarDefaultCollapsed]);

  const cacheScope = buildAuthCacheScope(user?.id, user?.role);

  useEffect(() => {
    const candidates: string[] = [];
    if (hasPermission('VIEW_OVERVIEW')) candidates.push('/overview');
    if (hasPermission('VIEW_PROJECTS')) {
      candidates.push('/command-center');
      candidates.push('/projects');
    }
    if (hasPermission('VENDOR_VIEW')) candidates.push('/vendors');
    if (hasPermission('VIEW_WORK_ZONES')) candidates.push('/work-zones');
    if (hasPermission('DEPENDENCY_VIEW')) candidates.push('/work-dependencies');
    return warmPrimaryRoutesOnce(cacheScope, candidates);
  }, [cacheScope, hasPermission]);

  return (
    <div className="relative min-h-screen lg:h-screen lg:overflow-hidden text-[#202B36] dark:text-slate-100 flex flex-col antialiased selection:bg-[#2563EB] selection:text-white">
      {/* Dual-Mode Civil Infrastructure Architecture Backdrop for Apple Liquid Glass */}
      <div
        aria-hidden="true"
        data-wallpaper-container="dashboard"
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
              className="h-full w-full object-cover object-center origin-top-left scale-[1.07] transition-all duration-500 ease-out brightness-[1.08] contrast-[0.95] saturate-[1.04] dark:brightness-[0.80] dark:contrast-[1.06] dark:saturate-[1.12]"
            />

            {/* Theme-Adaptive & Clarity-Adaptive Atmospheric Glaze */}
            <div className="absolute inset-0 liquid-glass-backdrop-glaze" />
          </>
        )}
      </div>

      {/* Foreground Floating Liquid Glass Application Shell (viewport-pinned on desktop) */}
      <div className="relative z-10 flex flex-col flex-1 min-h-screen lg:h-full lg:min-h-0">
        <TopNavbar
          collapsed={collapsed}
          onOpenMobile={() => setMobileOpen(true)}
        />

        <div className="flex-1 flex items-start lg:items-stretch gap-5 w-full px-3 sm:px-5 lg:px-6 pt-4 pb-20 lg:pb-6 lg:min-h-0">
          <AppSidebar
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed(!collapsed)}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
          />

          <main className="flex-1 min-w-0 min-h-[calc(100vh-152px)] lg:min-h-0 lg:h-full rounded-[24px] liquid-glass-workspace lg:overflow-hidden overflow-x-clip flex flex-col">
            <AnimatedRouteOutlet variant="workspace" />
          </main>
        </div>

        {/* Mobile-First Bottom Navigation Bar for Field Operators */}
        <MobileBottomNav />
      </div>
    </div>
  );
};
