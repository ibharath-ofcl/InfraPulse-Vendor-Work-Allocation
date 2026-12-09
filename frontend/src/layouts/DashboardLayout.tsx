import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AppSidebar } from '../components/layout/AppSidebar';
import { TopNavbar } from '../components/layout/TopNavbar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';

export const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#EAF0F8] dark:bg-[#090E1A] text-[#202B36] dark:text-slate-100 flex flex-col antialiased selection:bg-[#2563EB] selection:text-white transition-colors duration-300">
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

        <main className="flex-1 min-w-0 rounded-[24px] liquid-glass-workspace p-4 sm:p-5 lg:p-6 transition-all duration-300">
          <Outlet />
        </main>
      </div>

      {/* Mobile-First Bottom Navigation Bar for Field Operators */}
      <MobileBottomNav />
    </div>
  );
};
