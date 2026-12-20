import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import {
  Bell,
  CheckCircle2,
  Clock,
  Globe,
  Languages,
  Layers,
  MonitorCog,
  Palette,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  DistanceUnit,
  InterfaceDensity,
  TimeFormatPreference,
  TimezonePreference,
  useTheme,
} from '../../context/ThemeContext';
import { getIndianLanguageMeta } from '../../i18n/indianLanguages';
import { ThemeSwitcher } from '../common/ThemeSwitcher';
import { BackgroundWallpaperToggle } from './BackgroundWallpaperToggle';
import { LanguageSelector } from './LanguageSelector';
import { APPLE_EASE, APPLE_SPRING } from '../common/MotionPrimitives';
import {
  formatDistanceFromKm,
  formatRadiusFromMeters,
  formatSiteTimestamp,
} from '../../utils/settingsFormatters';

export type SettingsSectionId =
  | 'appearance'
  | 'language'
  | 'display'
  | 'notifications'
  | 'regional'
  | 'system';

interface WebsiteSettingsPanelProps {
  mode: 'internal' | 'public';
}

interface SectionMeta {
  id: SettingsSectionId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  internalOnly?: boolean;
}

const SETTINGS_SECTIONS: SectionMeta[] = [
  {
    id: 'appearance',
    label: 'Appearance & Liquid Glass',
    subtitle: 'Theme palette, Light/Dark mode, background wallpaper, and Clear to Tinted glass clarity',
    icon: Palette,
  },
  {
    id: 'language',
    label: 'Language & Localization',
    subtitle: 'All 22 Indian Scheduled Languages and English adapted site-wide',
    icon: Languages,
  },
  {
    id: 'display',
    label: 'Workspace & Layout',
    subtitle: 'Interface density, motion comfort, sidebar behavior, and headers',
    icon: MonitorCog,
  },
  {
    id: 'notifications',
    label: 'Alerts & Telemetry',
    subtitle: 'Header operational notifications and WorkerTrust escalation indicators',
    icon: Bell,
    internalOnly: true,
  },
  {
    id: 'regional',
    label: 'Regional, Clock & Units',
    subtitle: 'Time display format, timezone calibration, and corridor units',
    icon: Globe,
  },
  {
    id: 'system',
    label: 'Preferences & Reset',
    subtitle: 'Storage scope and factory default configuration recovery',
    icon: Sliders,
  },
];

const ToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
}> = ({ title, description, checked, onToggle }) => (
  <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800">
    <div className="space-y-0.5 min-w-0">
      <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
      <p className="text-xs text-slate-600 dark:text-slate-300">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      onClick={() => onToggle(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 ${
        checked
          ? 'bg-[#1F3FAC] border-[#1F3FAC]'
          : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
      }`}
    >
      <span
        className={`inline-block w-4 h-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

export const WebsiteSettingsPanel: React.FC<WebsiteSettingsPanelProps> = ({ mode }) => {
  const {
    preference,
    resolvedTheme,
    glassMode,
    glassTint,
    siteSettings,
    updateSiteSettings,
    resetAllSettings,
  } = useTheme();

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('appearance');
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetSuccessNotice, setResetSuccessNotice] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const handleUpdate = (patch: Parameters<typeof updateSiteSettings>[0]) => {
    setResetSuccessNotice(false);
    updateSiteSettings(patch);
  };

  const visibleSections = SETTINGS_SECTIONS.filter(
    (s) => !s.internalOnly || mode === 'internal'
  );

  const currentMeta =
    visibleSections.find((s) => s.id === activeSection) || visibleSections[0];
  const activeLanguageMeta = getIndianLanguageMeta(siteSettings.language);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Extensible Categories Rail */}
      <aside className="lg:col-span-4 xl:col-span-3 rounded-3xl liquid-glass-panel p-4 space-y-2">
        <div className="px-2 py-1.5 border-b border-slate-200/70 dark:border-white/10">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Settings Categories
          </p>
        </div>

        <LayoutGroup id={`settings-rail-${mode}`}>
          <nav aria-label="Website settings sections" className="space-y-1">
            {visibleSections.map((section) => {
              const Icon = section.icon;
              const selected = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={`relative w-full text-left px-3.5 py-2.5 rounded-full flex items-start gap-3 transition-colors ${
                    selected
                      ? 'text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="settings-rail-pill"
                      transition={APPLE_SPRING}
                      className="absolute inset-0 rounded-full bg-[#1F3FAC] shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] z-0"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-4 h-4 mt-0.5 shrink-0 ${
                      selected ? 'text-blue-100' : 'text-[#1F3FAC] dark:text-blue-400'
                    }`}
                  />
                  <div className="relative z-10 min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">{section.label}</p>
                    <p
                      className={`text-[11px] line-clamp-1 mt-0.5 ${
                        selected ? 'text-blue-100/90' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {section.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </LayoutGroup>

        <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 px-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center justify-between">
            <span>Theme</span>
            <span className="font-semibold text-slate-900 dark:text-white capitalize">
              {preference === 'system' ? `Auto (${resolvedTheme})` : resolvedTheme}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Glass Style</span>
            <span className="font-semibold text-[#1F3FAC] dark:text-blue-400 capitalize">
              {glassMode} ({glassTint}%)
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Wallpaper</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {siteSettings.showBackgroundWallpaper ? 'On' : 'Plain Canvas'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Density</span>
            <span className="font-semibold text-slate-900 dark:text-white capitalize">
              {siteSettings.density}
            </span>
          </div>
          <div className="flex items-center justify-between" data-i18n-skip="true">
            <span>Language</span>
            <span className="font-semibold text-[#1F3FAC] dark:text-blue-400">
              {activeLanguageMeta.nativeName}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Active Settings Section Content */}
      <div className="lg:col-span-8 xl:col-span-9 rounded-3xl liquid-glass-panel p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/75 dark:border-white/10">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
              {currentMeta.label}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              {currentMeta.subtitle}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
            Saved Automatically
          </span>
        </div>

        {/* SECTION CONTENT WRAPPER */}
        <motion.div
          key={activeSection}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: APPLE_EASE }}
        >
          {/* SECTION 1: APPEARANCE & LIQUID GLASS */}
          {activeSection === 'appearance' && (
            <div className="space-y-5">
              <ThemeSwitcher variant="cards" />
              <BackgroundWallpaperToggle />
            </div>
          )}

          {/* SECTION 1B: LANGUAGE & LOCALIZATION (ALL 22 INDIAN SCHEDULED + ENGLISH) */}
          {activeSection === 'language' && (
            <div className="space-y-5">
              <LanguageSelector variant="full" />
            </div>
          )}

          {/* SECTION 2: WORKSPACE & LAYOUT */}
          {activeSection === 'display' && (
            <div className="space-y-5">
              <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
                      Interface Information Density
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Adjust spacing across cards, sidebar navigation, and inspection ledgers
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-500/15 text-[#1F3FAC] dark:text-blue-300 border border-blue-200/80 dark:border-blue-400/25 capitalize">
                    Active: {siteSettings.density}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: 'comfortable',
                        title: 'Comfortable Spacing',
                        desc: 'Standard Apple Liquid Glass breathing room across cards and tables.',
                      },
                      {
                        id: 'compact',
                        title: 'Compact Operations View',
                        desc: 'Tighter workspace spacing and denser table rows for rapid triage.',
                      },
                    ] as Array<{ id: InterfaceDensity; title: string; desc: string }>
                  ).map((opt) => {
                    const selected = siteSettings.density === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleUpdate({ density: opt.id })}
                        className={`p-4 rounded-xl text-left border transition-all ${
                          selected
                            ? 'border-[#1F3FAC] bg-blue-50/75 dark:bg-blue-950/50 ring-2 ring-blue-500/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white/75 dark:bg-slate-900/50 hover:border-blue-300'
                        }`}
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {opt.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <ToggleRow
                title="Reduce Motion & Transitions"
                description="Minimizes sliding, scaling, and animated transitions for visual comfort."
                checked={siteSettings.reduceMotion}
                onToggle={(next) => handleUpdate({ reduceMotion: next })}
              />

              {mode === 'internal' && (
                <>
                  <ToggleRow
                    title="Collapse Navigation Sidebar by Default"
                    description="Switches left navigation into compact icon-rail mode immediately and across future sessions."
                    checked={siteSettings.sidebarDefaultCollapsed}
                    onToggle={(next) => handleUpdate({ sidebarDefaultCollapsed: next })}
                  />

                  <ToggleRow
                    title="Show Route Subtitle in Top Header"
                    description="Displays the active screen context beneath the InfraPulse Management System header."
                    checked={siteSettings.showHeaderSubtitle}
                    onToggle={(next) => handleUpdate({ showHeaderSubtitle: next })}
                  />
                </>
              )}
            </div>
          )}

          {/* SECTION 3: ALERTS & TELEMETRY (INTERNAL) */}
          {activeSection === 'notifications' && mode === 'internal' && (
            <div className="space-y-4">
              <ToggleRow
                title="Operational Alert Indicators"
                description="Show dependency blockers, approval counts, and notification badges in the top bar and Command Center."
                checked={siteSettings.enableOperationalAlerts}
                onToggle={(next) => handleUpdate({ enableOperationalAlerts: next })}
              />

              <ToggleRow
                title="WorkerTrust Safety & Gate Badges"
                description="Show active site presence counters, open security/safety alerts, and suspended worker badges across views."
                checked={siteSettings.enableWorkerTrustBadges}
                onToggle={(next) => handleUpdate({ enableWorkerTrustBadges: next })}
              />

              <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Live Header &amp; Command Center Preview
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {siteSettings.enableOperationalAlerts ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Header Alerts Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-semibold">
                      Operational Alert Badges Paused
                    </span>
                  )}

                  {siteSettings.enableWorkerTrustBadges ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-semibold">
                      WorkerTrust Safety Badges Visible
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-semibold">
                      WorkerTrust Safety Badges Hidden
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: REGIONAL, CLOCK & UNITS */}
          {activeSection === 'regional' && (
            <div className="space-y-5">
              {/* Live Telemetry Format Preview */}
              <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/75 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-500/30 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-300">
                    Live Display Calibration Preview
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {formatSiteTimestamp(
                      now,
                      siteSettings.timeFormat,
                      siteSettings.timezone,
                      activeLanguageMeta.bcp47
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-blue-200/80 dark:border-blue-500/25 font-semibold text-slate-800 dark:text-slate-100">
                    Corridor: {formatDistanceFromKm(18.4, siteSettings.distanceUnit)}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-white/85 dark:bg-slate-900/80 border border-blue-200/80 dark:border-blue-500/25 font-semibold text-slate-800 dark:text-slate-100">
                    Geofence: {formatRadiusFromMeters(250, siteSettings.distanceUnit)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Clock className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
                    <span>Header Clock Format</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: '12h', label: '12-hour (AM/PM)' },
                        { id: '24h', label: '24-hour' },
                      ] as Array<{ id: TimeFormatPreference; label: string }>
                    ).map((tf) => (
                      <button
                        key={tf.id}
                        type="button"
                        onClick={() => handleUpdate({ timeFormat: tf.id })}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          siteSettings.timeFormat === tf.id
                            ? 'bg-[#1F3FAC] text-white border-[#1F3FAC]'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Globe className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
                    <span>Display Timezone</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'LOCAL', label: 'Local / IST' },
                        { id: 'UTC', label: 'Coordinated (UTC)' },
                      ] as Array<{ id: TimezonePreference; label: string }>
                    ).map((tz) => (
                      <button
                        key={tz.id}
                        type="button"
                        onClick={() => handleUpdate({ timezone: tz.id })}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          siteSettings.timezone === tz.id
                            ? 'bg-[#1F3FAC] text-white border-[#1F3FAC]'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {tz.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
                    <span>Corridor Measurement Units</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Unit standard applied live across corridor lengths, pipeline dashboards, and GIS map geofences
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:w-80 gap-2">
                  {(
                    [
                      { id: 'metric', label: 'Metric (km / m)' },
                      { id: 'imperial', label: 'Imperial (mi / ft)' },
                    ] as Array<{ id: DistanceUnit; label: string }>
                  ).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleUpdate({ distanceUnit: u.id })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                        siteSettings.distanceUnit === u.id
                          ? 'bg-[#1F3FAC] text-white border-[#1F3FAC]'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: SYSTEM & RESET */}
          {activeSection === 'system' && (
            <div className="space-y-5">
              {resetSuccessNotice && (
                <div
                  role="status"
                  className="p-4 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-200 flex items-center gap-3 text-xs font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    All Website Settings restored to factory defaults across appearance, layout, clocks, and telemetry.
                  </span>
                </div>
              )}

              <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Active Workspace Configuration
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400 block">Theme</span>
                    <span className="font-semibold text-slate-900 dark:text-white capitalize">
                      {preference === 'system' ? `Auto (${resolvedTheme})` : resolvedTheme}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400 block">Glass Surface</span>
                    <span className="font-semibold text-slate-900 dark:text-white capitalize">
                      {glassMode} ({glassTint}%)
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400 block">Wallpaper</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {siteSettings.showBackgroundWallpaper ? 'Bridge Image' : 'Plain Canvas'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400 block">Density &amp; Sidebar</span>
                    <span className="font-semibold text-slate-900 dark:text-white capitalize">
                      {siteSettings.density}
                      {siteSettings.sidebarDefaultCollapsed ? ' / Mini' : ''}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400 block">Clock &amp; Units</span>
                    <span className="font-semibold text-slate-900 dark:text-white uppercase">
                      {siteSettings.timeFormat} {siteSettings.timezone} / {siteSettings.distanceUnit}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700" data-i18n-skip="true">
                    <span className="text-slate-500 dark:text-slate-400 block">Language</span>
                    <span className="font-semibold text-[#1F3FAC] dark:text-blue-400">
                      {activeLanguageMeta.nativeName}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Local Browser Preference Storage
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
                    Appearance, Liquid Glass clarity, layout density, and clock preferences stay stored privately in your browser and synchronize automatically across tabs.
                  </p>
                </div>
                {mode === 'internal' ? (
                  <Link
                    to="/profile"
                    className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    Open Operator Profile
                  </Link>
                ) : (
                  <Link
                    to="/public"
                    className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    Return to Public Vision
                  </Link>
                )}
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/75 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                    Reset Website Settings
                  </p>
                  <p className="text-xs text-rose-800/85 dark:text-rose-300">
                    Restores theme mode (System), glass style (Balanced 42%), background wallpaper on, comfortable spacing, expanded sidebar default, and metric regional clocks.
                  </p>
                </div>

                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetAllSettings();
                        setConfirmReset(false);
                        setResetSuccessNotice(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-500/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset to Defaults</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};
