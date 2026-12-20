import React from 'react';
import { Sun, Moon, Monitor, Check } from 'lucide-react';
import { useTheme, ThemePreference } from '../../context/ThemeContext';
import { LiquidGlassControl } from './LiquidGlassControl';

interface ThemeSwitcherProps {
  variant?: 'pill' | 'cards';
  compact?: boolean;
  className?: string;
}

const MODES: Array<{
  id: ThemePreference;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}> = [
  {
    id: 'light',
    label: 'Light Mode',
    shortLabel: 'Light',
    icon: Sun,
    description: 'Crisp high-contrast daylight workspace for bright field conditions.',
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    shortLabel: 'Dark',
    icon: Moon,
    description: 'Low-glare midnight engineering canvas with luminous Royal Blue accents.',
  },
  {
    id: 'system',
    label: 'System Preference',
    shortLabel: 'Auto',
    icon: Monitor,
    description: 'Synchronizes automatically with your operating system appearance.',
  },
];

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  variant = 'pill',
  compact = false,
  className = '',
}) => {
  const { preference, resolvedTheme, systemTheme, setTheme, toggleTheme } = useTheme();

  if (variant === 'cards') {
    return (
      <div className={`${compact ? 'space-y-3' : 'space-y-4'} ${className}`}>
        <div
          className={`grid grid-cols-1 sm:grid-cols-3 ${compact ? 'gap-2.5' : 'gap-3.5'}`}
          role="radiogroup"
          aria-label="Appearance Theme Preference"
        >
        {MODES.map((mode) => {
          const Icon = mode.icon;
          const isSelected = preference === mode.id;
          const isSystem = mode.id === 'system';

          return (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setTheme(mode.id)}
              className={`group flex flex-col text-left rounded-2xl border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                compact ? 'p-2.5' : 'p-3.5'
              } ${
                isSelected
                  ? 'border-[#2563EB] dark:border-blue-400 bg-blue-50/80 dark:bg-blue-950/45 ring-2 ring-blue-500/20 shadow-sm'
                  : 'border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 hover:border-blue-300 dark:hover:border-blue-500/50 hover:bg-slate-50 dark:hover:bg-slate-800/80'
              }`}
            >
              {/* Miniature UI Wireframe Preview (fixed colors so previews stay accurate regardless of active theme) */}
              <div
                className={`w-full rounded-xl overflow-hidden border border-slate-200/90 dark:border-slate-700/80 relative ${
                  compact ? 'h-14 mb-2' : 'h-20 mb-3'
                }`}
              >
                {mode.id === 'light' && (
                  <div className="w-full h-full p-2 flex flex-col gap-1.5" style={{ backgroundColor: '#F4F6FA' }}>
                    <div
                      className="h-3.5 rounded px-1.5 flex items-center justify-between"
                      style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}
                    >
                      <span className="w-4 h-1.5 rounded-full" style={{ backgroundColor: '#CBD5E1' }} />
                      <span className="w-10 h-2 rounded" style={{ backgroundColor: '#2563EB' }} />
                      <span className="w-3 h-1.5 rounded-full" style={{ backgroundColor: '#EF4444' }} />
                    </div>
                    <div className="flex-1 flex gap-1.5">
                      <div
                        className="w-7 rounded p-1 space-y-1"
                        style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}
                      >
                        <span className="block h-1.5 rounded" style={{ backgroundColor: '#2563EB' }} />
                        <span className="block h-1 rounded" style={{ backgroundColor: '#E2E8F0' }} />
                        <span className="block h-1 rounded" style={{ backgroundColor: '#E2E8F0' }} />
                      </div>
                      <div className="flex-1 grid grid-cols-2 gap-1">
                        <div className="rounded p-1" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                          <span className="block w-4 h-1 rounded mb-1" style={{ backgroundColor: '#CBD5E1' }} />
                          <span className="block w-6 h-2 rounded" style={{ backgroundColor: '#0F172A' }} />
                        </div>
                        <div className="rounded p-1" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                          <span className="block w-4 h-1 rounded mb-1" style={{ backgroundColor: '#CBD5E1' }} />
                          <span className="block w-6 h-2 rounded" style={{ backgroundColor: '#2563EB' }} />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {mode.id === 'dark' && (
                  <div className="w-full h-full p-2 flex flex-col gap-1.5" style={{ backgroundColor: '#090E1A' }}>
                    <div
                      className="h-3.5 rounded px-1.5 flex items-center justify-between"
                      style={{ backgroundColor: '#111827', border: '1px solid #334155' }}
                    >
                      <span className="w-4 h-1.5 rounded-full" style={{ backgroundColor: '#64748B' }} />
                      <span className="w-10 h-2 rounded" style={{ backgroundColor: '#2563EB' }} />
                      <span className="w-3 h-1.5 rounded-full" style={{ backgroundColor: '#EF4444' }} />
                    </div>
                    <div className="flex-1 flex gap-1.5">
                      <div
                        className="w-7 rounded p-1 space-y-1"
                        style={{ backgroundColor: '#111827', border: '1px solid #334155' }}
                      >
                        <span className="block h-1.5 rounded" style={{ backgroundColor: '#3B82F6' }} />
                        <span className="block h-1 rounded" style={{ backgroundColor: '#334155' }} />
                        <span className="block h-1 rounded" style={{ backgroundColor: '#334155' }} />
                      </div>
                      <div className="flex-1 grid grid-cols-2 gap-1">
                        <div className="rounded p-1" style={{ backgroundColor: '#111827', border: '1px solid #334155' }}>
                          <span className="block w-4 h-1 rounded mb-1" style={{ backgroundColor: '#64748B' }} />
                          <span className="block w-6 h-2 rounded" style={{ backgroundColor: '#F1F5F9' }} />
                        </div>
                        <div className="rounded p-1" style={{ backgroundColor: '#111827', border: '1px solid #334155' }}>
                          <span className="block w-4 h-1 rounded mb-1" style={{ backgroundColor: '#64748B' }} />
                          <span className="block w-6 h-2 rounded" style={{ backgroundColor: '#60A5FA' }} />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {mode.id === 'system' && (
                  <div className="w-full h-full flex">
                    {/* Left Half Light */}
                    <div
                      className="w-1/2 h-full p-1.5 flex flex-col gap-1"
                      style={{ backgroundColor: '#F4F6FA', borderRight: '1px solid #CBD5E1' }}
                    >
                      <div
                        className="h-3 rounded px-1 flex items-center"
                        style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}
                      >
                        <span className="w-5 h-1.5 rounded" style={{ backgroundColor: '#2563EB' }} />
                      </div>
                      <div
                        className="flex-1 rounded p-1 space-y-1"
                        style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}
                      >
                        <span className="block w-6 h-1 rounded" style={{ backgroundColor: '#CBD5E1' }} />
                        <span className="block w-8 h-1.5 rounded" style={{ backgroundColor: '#0F172A' }} />
                      </div>
                    </div>
                    {/* Right Half Dark */}
                    <div className="w-1/2 h-full p-1.5 flex flex-col gap-1" style={{ backgroundColor: '#090E1A' }}>
                      <div
                        className="h-3 rounded px-1 flex items-center justify-end"
                        style={{ backgroundColor: '#111827', border: '1px solid #334155' }}
                      >
                        <span className="w-5 h-1.5 rounded" style={{ backgroundColor: '#3B82F6' }} />
                      </div>
                      <div
                        className="flex-1 rounded p-1 space-y-1"
                        style={{ backgroundColor: '#111827', border: '1px solid #334155' }}
                      >
                        <span className="block w-6 h-1 rounded" style={{ backgroundColor: '#64748B' }} />
                        <span className="block w-8 h-1.5 rounded" style={{ backgroundColor: '#F1F5F9' }} />
                      </div>
                    </div>
                  </div>
                )}

                {isSelected && (
                  <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected
                        ? 'text-[#2563EB] dark:text-blue-400'
                        : mode.id === 'light'
                        ? 'text-amber-500'
                        : mode.id === 'dark'
                        ? 'text-indigo-500 dark:text-indigo-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                    {mode.label}
                  </span>
                </div>
                {isSystem && (
                  <span className="text-[9.5px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                    {systemTheme === 'dark' ? 'OS Dark' : 'OS Light'}
                  </span>
                )}
              </div>

              <p className={`text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed ${compact ? 'text-[10px] leading-snug' : 'text-[10.5px]'}`}>
                {mode.description}
              </p>
            </button>
          );
        })}
        </div>
        <LiquidGlassControl variant="panel" compactPreview={compact} />
      </div>
    );
  }

  // Default: Compact Sleek Segmented Pill + Live Liquid Glass Clear/Tinted Popover
  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      {/* Mobile / Narrow Single-Tap Smart Switch */}
      <button
        type="button"
        onClick={toggleTheme}
        className="sm:hidden p-1.5 rounded-lg text-slate-600 hover:text-[#2563EB] bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-200 transition-colors"
        aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
        title={`Current: ${resolvedTheme === 'dark' ? 'Dark' : 'Light'} mode — tap to switch`}
      >
        {resolvedTheme === 'dark' ? (
          <Sun className="w-3.5 h-3.5 text-amber-400" />
        ) : (
          <Moon className="w-3.5 h-3.5 text-[#2563EB]" />
        )}
      </button>

      {/* Desktop 3-Mode Eye-Catching Segmented Capsule */}
      <div
        role="group"
        aria-label="Theme preference switcher"
        className="hidden sm:inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700/80"
      >
        {MODES.map((mode) => {
          const Icon = mode.icon;
          const active = preference === mode.id;
          const titleText =
            mode.id === 'system'
              ? `System Preference (Currently ${systemTheme === 'dark' ? 'Dark' : 'Light'})`
              : mode.label;

          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => setTheme(mode.id)}
              aria-pressed={active}
              aria-label={titleText}
              title={titleText}
              className={`relative inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors duration-150 ${
                active
                  ? mode.id === 'dark'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : mode.id === 'light'
                    ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-300 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-600'
                    : 'bg-white dark:bg-slate-700 text-[#2563EB] dark:text-blue-300 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-600'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon
                className={`w-3 h-3 shrink-0 ${
                  active && mode.id === 'light'
                    ? 'text-amber-500'
                    : active && mode.id === 'dark'
                    ? 'text-blue-100'
                    : active && mode.id === 'system'
                    ? 'text-[#2563EB]'
                    : ''
                }`}
              />
              <span className="hidden 2xl:inline">{mode.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Live Liquid Glass Clear <-> Tinted Adjustment Popover */}
      <LiquidGlassControl variant="popover" />
    </div>
  );
};
