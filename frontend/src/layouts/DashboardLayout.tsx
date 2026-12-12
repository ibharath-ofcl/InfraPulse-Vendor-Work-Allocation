import React, { useState } from 'react';
import { AppSidebar } from '../components/layout/AppSidebar';
import { TopNavbar } from '../components/layout/TopNavbar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { useTheme } from '../context/ThemeContext';
import infrapulseBackdrop from '../assets/infrapulse-liquid-backdrop.jpg';
import { AnimatedRouteOutlet } from '../components/common/MotionPrimitives';

export const DashboardLayout: React.FC = () => {
  const { siteSettings } = useTheme();
  const [collapsed, setCollapsed] = useState(() => siteSettings.sidebarDefaultCollapsed);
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

        {/* Theme-Adaptive & Clarity-Adaptive Atmospheric Glaze */}
        <div className="absolute inset-0 liquid-glass-backdrop-glaze" />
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
            <AnimatedRouteOutlet />
          </main>
        </div>

        {/* Mobile-First Bottom Navigation Bar for Field Operators */}
        <MobileBottomNav />
      </div>
    </div>
  );
};
