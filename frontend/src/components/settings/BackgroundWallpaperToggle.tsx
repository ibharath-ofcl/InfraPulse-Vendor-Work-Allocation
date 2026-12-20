import React from 'react';
import { EyeOff, Image } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface BackgroundWallpaperToggleProps {
  compact?: boolean;
  className?: string;
}

/**
 * Accessible switch to show or hide the architectural background wallpaper
 * across Authenticated, Public Vision, and Login views for readability preference.
 */
export const BackgroundWallpaperToggle: React.FC<BackgroundWallpaperToggleProps> = ({
  compact = false,
  className = '',
}) => {
  const { siteSettings, updateSiteSettings } = useTheme();
  const enabled = siteSettings.showBackgroundWallpaper;

  return (
    <div
      className={`flex items-center justify-between gap-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 ${
        compact ? 'p-3' : 'p-4'
      } ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          aria-hidden="true"
          className={`mt-0.5 w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
            enabled
              ? 'bg-blue-50 dark:bg-blue-500/15 border-blue-200/80 dark:border-blue-400/25 text-[#1F3FAC] dark:text-blue-400'
              : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          {enabled ? <Image className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </span>

        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Background Wallpaper
            </p>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                enabled
                  ? 'bg-blue-50 dark:bg-blue-500/15 text-[#1F3FAC] dark:text-blue-300 border-blue-200/80 dark:border-blue-400/25'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              {enabled ? 'Wallpaper On' : 'Plain Canvas'}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {compact
              ? 'Toggle background image for maximum readability in Light or Dark mode.'
              : 'Display the InfraPulse architectural bridge wallpaper behind glass surfaces. Turn off for a clean solid canvas with maximum text readability.'}
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Show Background Wallpaper"
        onClick={() => updateSiteSettings({ showBackgroundWallpaper: !enabled })}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] dark:focus-visible:outline-[#60A5FA] ${
          enabled
            ? 'bg-[#1F3FAC] border-[#1F3FAC]'
            : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
        }`}
      >
        <span
          className={`inline-block w-4 h-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            enabled ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
};
