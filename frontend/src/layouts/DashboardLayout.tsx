import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AppSidebar } from '../components/layout/AppSidebar';
import { TopNavbar } from '../components/layout/TopNavbar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import infrapulseBackdrop from '../assets/infrapulse-liquid-backdrop.jpg';

export const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="relative min-h-screen text-[#202B36] dark:text-slate-100 flex flex-col antialiased selection:bg-[#2563EB] selection:text-white">
      {/* Dual-Mode Civil Infrastructure Architecture Backdrop for Apple Liquid Glass */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#DCE6F5] dark:bg-[#050C1B] transition-colors duration-300"
      >
        <img
          src={infrapulseBackdrop}
          alt=""
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover object-center transition-all duration-500 ease-out brightness-[1.08] contrast-[0.95] saturate-[1.04] dark:brightness-[0.80] dark:contrast-[1.06] dark:saturate-[1.12]"
        />

        {/* Theme-Adaptive Atmospheric Glaze: airy dawn-azure in Light mode, deep twilight-cobalt in Dark mode */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#DCE8F8]/26 via-[#E8F0FB]/16 to-[#EEF3FB]/34 dark:from-[#040B1B]/52 dark:via-[#061128]/38 dark:to-[#040A18]/60 transition-colors duration-300" />
      </div>

      {/* Foreground Floating Liquid Glass Application Shell */}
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

          <main className="flex-1 min-w-0 min-h-[calc(100vh-152px)] rounded-[24px] liquid-glass-workspace p-4 sm:p-5 lg:p-6 transition-all duration-300">
            <Outlet />
          </main>
        </div>

        {/* Mobile-First Bottom Navigation Bar for Field Operators */}
        <MobileBottomNav />
      </div>
    </div>
  );
};
