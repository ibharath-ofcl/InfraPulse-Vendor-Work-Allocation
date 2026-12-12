import React from 'react';
import { Settings } from 'lucide-react';
import { WebsiteSettingsPanel } from '../components/settings/WebsiteSettingsPanel';

export const SettingsPage: React.FC = () => {
  return (
    <div className="space-y-6 w-full">
      <section className="rounded-3xl bg-[#1D4ED8] px-6 py-6 sm:px-8 sm:py-7 text-white shadow-sm border border-blue-400/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-xs font-medium text-blue-100">
              InfraPulse Platform Configuration
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              Website Settings &amp; Appearance
            </h1>
          </div>
        </div>
        <p className="mt-2.5 text-xs sm:text-sm text-blue-100 max-w-3xl leading-relaxed">
          Customize Light or Dark mode, Liquid Glass Clear to Tinted transparency, workspace density, notifications, and clock preferences in one central hub.
        </p>
      </section>

      <WebsiteSettingsPanel mode="internal" />
    </div>
  );
};
