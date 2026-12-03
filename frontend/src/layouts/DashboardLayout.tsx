import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AppSidebar } from '../components/layout/AppSidebar';
import { TopNavbar } from '../components/layout/TopNavbar';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';

export const DashboardLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#202B36] flex flex-col antialiased selection:bg-[#2563EB] selection:text-white">
      {/* Full-Width White Top Header Bar with Center Blue Hero Pill & Right Red Log Out */}
      <TopNavbar
        collapsed={collapsed}
        onOpenMobile={() => setMobileOpen(true)}
      />

      {/* Main Content Shell: Floating Left Navigation Card + Fluid Right Workspace */}
      <div className="flex-1 flex items-start gap-5 w-full max-w-[1680px] mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-20 lg:pb-8">
        <AppSidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed(!collapsed)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile-First Bottom Navigation Bar for Field Operators */}
      <MobileBottomNav />
    </div>
  );
};
