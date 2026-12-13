import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, Settings } from 'lucide-react';
import { WebsiteSettingsPanel } from '../../components/settings/WebsiteSettingsPanel';
import { LiquidSpotlightCard, MotionRevealSection } from '../../components/common/MotionPrimitives';

export const PublicSettingsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <LiquidSpotlightCard
        hoverEffect="glow-only"
        spotlightTone="adaptive"
        spotlightSize={520}
        className="rounded-3xl liquid-glass-panel"
        contentClassName="relative z-10 p-5 sm:p-7 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          <Link
            to="/public"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back to Public Vision Overview</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
              Public Portal Display Settings
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Adjust Light or Dark appearance, Liquid Glass translucency, accessibility motion, and regional units for your browser session.
          </p>
        </div>
      </LiquidSpotlightCard>

      <MotionRevealSection>
        <WebsiteSettingsPanel mode="public" />
      </MotionRevealSection>
    </div>
  );
};
