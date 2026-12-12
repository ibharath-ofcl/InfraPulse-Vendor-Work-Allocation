import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, Settings, ShieldCheck, X } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../auth/useAuth';
import liquidBackdrop from '../assets/infrapulse-liquid-backdrop.jpg';

export const PublicVisionLayout: React.FC = () => {
  const { resolvedTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3.5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#1F3FAC] text-white shadow-sm'
        : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10'
    }`;

  return (
    <div className="min-h-screen relative flex flex-col text-slate-900 dark:text-slate-100 overflow-x-hidden">
      {/* Ambient architectural backdrop synchronized with Light & Dark Apple Liquid Glass */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-20 pointer-events-none select-none overflow-hidden"
      >
        <img
          src={liquidBackdrop}
          alt=""
          className="w-full h-full object-cover scale-105 opacity-35 dark:opacity-30"
        />
        <div className="absolute inset-0 liquid-glass-backdrop-glaze" />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
        <div className="max-w-[1440px] mx-auto rounded-2xl liquid-glass-panel px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/public" className="flex items-center gap-2.5 min-w-0">
              <BrandLogo
                size="sm"
                showText={false}
                theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
              />
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                  InfraPulse Public Vision
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate hidden sm:block">
                  See the Progress. Explore the Future.
                </p>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Public Vision navigation" className="hidden md:flex items-center gap-1.5">
            <NavLink to="/public" end className={navLinkClass}>
              Overview
            </NavLink>
            <NavLink to="/public/projects" className={navLinkClass}>
              Project Directory
            </NavLink>
            <Link
              to="/public#interactive-3d"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              3D Showcase
            </Link>
            <Link
              to="/public#citizen-connect"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Map & Connect
            </Link>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/public/settings"
              aria-label="Public Portal Settings"
              title="Public Portal Settings"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-xs whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
              <span>Settings</span>
            </Link>

            <Link
              to={isAuthenticated ? '/overview' : '/login'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-800/90 border border-slate-200/80 dark:border-white/15 text-xs font-semibold text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-sm whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
              <span>{isAuthenticated ? 'Official Workspace' : 'Official Portal'}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle public navigation menu"
              className="md:hidden p-2 rounded-xl bg-white/80 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-slate-800 dark:text-white"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="max-w-[1440px] mx-auto mt-2 rounded-2xl liquid-glass-panel p-3 md:hidden space-y-2">
            <div className="flex flex-col gap-1">
              <NavLink
                to="/public"
                end
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                Overview
              </NavLink>
              <NavLink
                to="/public/projects"
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                Project Directory
              </NavLink>
              <Link
                to="/public#interactive-3d"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10"
              >
                3D Showcase
              </Link>
              <Link
                to="/public#citizen-connect"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10"
              >
                Map & Connect
              </Link>
              <NavLink
                to="/public/settings"
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                Portal Settings
              </NavLink>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-6 sm:py-8">
        <Outlet />
      </main>

      {/* Public Transparency Footer */}
      <footer className="mt-12 px-3 sm:px-6 pb-6">
        <div className="max-w-[1440px] mx-auto rounded-2xl liquid-glass-panel px-5 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
          <div className="space-y-1">
            <p className="font-semibold text-slate-900 dark:text-white">
              InfraPulse Public Vision — Citizen Infrastructure Transparency Portal
            </p>
            <p>
              Displays only verified, approved public disclosures. Confidential contracts, vendor banking, and worker PII are omitted.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Link to="/public" className="hover:text-slate-900 dark:hover:text-white font-medium">
              Overview
            </Link>
            <Link to="/public/projects" className="hover:text-slate-900 dark:hover:text-white font-medium">
              All Projects
            </Link>
            <Link to="/public/settings" className="hover:text-slate-900 dark:hover:text-white font-medium">
              Display Settings
            </Link>
            <Link to="/login" className="text-[#1F3FAC] dark:text-blue-400 font-semibold hover:underline">
              Official Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
