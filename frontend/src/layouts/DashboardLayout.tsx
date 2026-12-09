import React, { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from '../components/layout/AppSidebar';
import { TopNavbar } from '../components/layout/TopNavbar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import {
  ROUTE_BACKDROPS,
  resolveRouteBackdrop,
} from '../config/routeBackdrops';

export const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  const activeBackdrop = useMemo(
    () => resolveRouteBackdrop(pathname),
    [pathname]
  );

  const backdropList = useMemo(() => Object.values(ROUTE_BACKDROPS), []);

  return (
    <div
      className="relative min-h-screen text-[#202B36] dark:text-slate-100 flex flex-col antialiased selection:bg-[#2563EB] selection:text-white"
      data-backdrop-key={activeBackdrop.key}
      data-backdrop-scene={activeBackdrop.sceneTitle}
    >
      {/* Dynamic Route-Synced Twilight Architectural Infrastructure Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#0A2252] dark:bg-[#050C1B]"
      >
        {backdropList.map((scene) => {
          const isActive = scene.key === activeBackdrop.key;
          return (
            <img
              key={scene.key}
              src={scene.imageUrl}
              alt=""
              loading="eager"
              decoding="async"
              style={{ objectPosition: scene.focalPosition }}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
                isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.015]'
              }`}
            />
          );
        })}

        {/* Atmospheric cobalt-to-amber twilight veil tuned for both Light and Dark workspaces */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A2558]/24 via-[#0E2B63]/16 to-[#DCE6F5]/46 dark:from-[#040B1B]/58 dark:via-[#07132A]/50 dark:to-[#050C1C]/72 transition-colors duration-300" />
      </div>

      {/* Foreground Application Shell */}
      <div className="relative z-10 flex flex-col flex-1 min-h-screen">
        <TopNavbar
          collapsed={collapsed}
          onOpenMobile={() => setMobileOpen(true)}
        />

        <div className="flex-1 flex items-start gap-5 w-full px-3 sm:px-5 lg:px-6 pt-4 pb-20 lg:pb-8">
          <AppSidebar
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed(!collapsed)}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
          />

          <main className="flex-1 min-w-0 rounded-2xl border border-white/60 dark:border-slate-700/45 bg-gradient-to-b from-[#F5F8FD]/[0.86] via-[#F1F6FE]/[0.64] to-[#E8F0FC]/[0.52] dark:from-[#081124]/[0.72] dark:via-[#071022]/[0.58] dark:to-[#060E1F]/[0.50] backdrop-blur-[5px] shadow-[0_12px_40px_rgba(10,28,68,0.10)] dark:shadow-[0_14px_44px_rgba(0,0,0,0.45)] p-4 sm:p-5 lg:p-6 transition-all duration-300">
            <Outlet />
          </main>
        </div>

        {/* Mobile-First Bottom Navigation Bar for Field Operators */}
        <MobileBottomNav />
      </div>
    </div>
  );
};
