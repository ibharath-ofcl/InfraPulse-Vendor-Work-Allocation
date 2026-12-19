import React, { useMemo, useState } from 'react';
import { Check, Globe, Languages, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  INDIAN_LANGUAGES,
  IndianLanguageCode,
  IndianLanguageMeta,
  getIndianLanguageMeta,
} from '../../i18n/indianLanguages';
import { useI18n } from '../../i18n/DomTranslationObserver';
import { useTheme } from '../../context/ThemeContext';
import { APPLE_SPRING, LiquidSpotlightButton } from '../common/MotionPrimitives';

type ScriptGroupFilter = 'ALL' | 'MAJOR' | 'DEVANAGARI' | 'SOUTH' | 'EAST_NE' | 'RTL';

const SCRIPT_GROUP_TABS: Array<{ id: ScriptGroupFilter; label: string }> = [
  { id: 'ALL', label: 'All (23)' },
  { id: 'MAJOR', label: 'Pan-India & Major' },
  { id: 'DEVANAGARI', label: 'Devanagari Family' },
  { id: 'SOUTH', label: 'South India' },
  { id: 'EAST_NE', label: 'East & Northeast' },
  { id: 'RTL', label: 'Perso-Arabic (RTL)' },
];

const matchesGroup = (lang: IndianLanguageMeta, filter: ScriptGroupFilter): boolean => {
  switch (filter) {
    case 'MAJOR':
      return ['en', 'hi', 'bn', 'te', 'mr', 'ta', 'gu', 'kn', 'ml', 'pa', 'or', 'ur'].includes(
        lang.code
      );
    case 'DEVANAGARI':
      return lang.script === 'Devanagari';
    case 'SOUTH':
      return ['te', 'ta', 'kn', 'ml', 'kok'].includes(lang.code);
    case 'EAST_NE':
      return ['bn', 'or', 'as', 'mai', 'sat', 'ne', 'mni', 'brx'].includes(lang.code);
    case 'RTL':
      return lang.dir === 'rtl';
    case 'ALL':
    default:
      return true;
  }
};

export interface LanguageSelectorProps {
  variant?: 'full' | 'compact';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({ variant = 'full' }) => {
  const { siteSettings, updateSiteSettings } = useTheme();
  const { isLoadingLanguage } = useI18n();
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<ScriptGroupFilter>('ALL');

  const activeCode: IndianLanguageCode = siteSettings.language || 'en';
  const activeMeta = getIndianLanguageMeta(activeCode);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INDIAN_LANGUAGES.filter((lang) => {
      if (!matchesGroup(lang, groupFilter)) return false;
      if (!q) return true;
      return (
        lang.englishName.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q) ||
        lang.script.toLowerCase().includes(q) ||
        lang.regions.toLowerCase().includes(q)
      );
    });
  }, [query, groupFilter]);

  const handleSelectLanguage = (code: IndianLanguageCode) => {
    updateSiteSettings({ language: code });
  };

  if (variant === 'compact') {
    return (
      <div
        className="rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5"
        data-i18n-skip="true"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <Languages className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
            <span>Language (All 22 Indian + English)</span>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/20 text-[#1F3FAC] dark:text-blue-300 border border-blue-200/80 dark:border-blue-400/30 shrink-0">
            {activeMeta.nativeName}
          </span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Hindi, Telugu, Tamil, Bengali, Urdu..."
            aria-label="Search Indian languages"
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto custom-scrollbar pr-1">
          {filteredLanguages.map((lang) => {
            const isSelected = lang.code === activeCode;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelectLanguage(lang.code)}
                aria-pressed={isSelected}
                className={`px-2.5 py-2 rounded-xl border text-left transition-all flex items-center justify-between gap-1.5 ${
                  isSelected
                    ? 'bg-[#1F3FAC] text-white border-[#1F3FAC] shadow-sm'
                    : 'bg-white/80 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 border-slate-200/80 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-500'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{lang.nativeName}</p>
                  <p
                    className={`text-[10px] truncate ${
                      isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {lang.englishName}
                  </p>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-white" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Active Language Status Card (Native badge kept verbatim with data-i18n-skip) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/75 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-500/30 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1F3FAC] dark:text-blue-300">
            <Globe className="w-4 h-4 shrink-0" />
            <span>Active Platform Language</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5" data-i18n-skip="true">
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              {activeMeta.nativeName}
            </p>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              ({activeMeta.englishName})
            </span>
            {isLoadingLanguage && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold">
                Loading
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300" data-i18n-skip="true">
            Script: {activeMeta.script} | Locale: {activeMeta.bcp47} | Regions: {activeMeta.regions}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs" data-i18n-skip="true">
          <span className="px-3 py-1 rounded-full bg-white/85 dark:bg-slate-900/80 border border-blue-200/80 dark:border-blue-500/25 font-semibold text-slate-800 dark:text-slate-100">
            {activeMeta.schedule}
          </span>
          <span className="px-3 py-1 rounded-full bg-white/85 dark:bg-slate-900/80 border border-blue-200/80 dark:border-blue-500/25 font-semibold text-[#1F3FAC] dark:text-blue-300 uppercase">
            {activeMeta.dir === 'rtl' ? 'Right-to-Left (RTL)' : 'Left-to-Right (LTR)'}
          </span>
        </div>
      </div>

      {/* Search & Filter Row */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
              <span>All 22 Indian Scheduled Languages &amp; English</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Changes navigation, headers, dashboards, Lockscreen, Public Vision, and date formats across the entire website
            </p>
          </div>

          <div className="relative w-full sm:w-72" data-i18n-skip="true">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search language, script, or state..."
              aria-label="Filter Indian languages"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5" data-i18n-skip="true">
          {SCRIPT_GROUP_TABS.map((tab) => {
            const active = groupFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroupFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#1F3FAC] text-white border-[#1F3FAC] shadow-xs'
                    : 'bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 23 Indian Language Optical Cards (protected with data-i18n-skip="true") */}
        <div
          data-i18n-skip="true"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          {filteredLanguages.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
              No Indian language matches &ldquo;{query}&rdquo;. Clear search to view all 23 supported languages.
            </div>
          ) : (
            filteredLanguages.map((lang) => {
              const isSelected = lang.code === activeCode;
              return (
                <LiquidSpotlightButton
                  key={lang.code}
                  type="button"
                  onClick={() => handleSelectLanguage(lang.code)}
                  ariaPressed={isSelected}
                  ariaLabel={`Select ${lang.englishName} (${lang.nativeName})`}
                  hoverEffect="lift"
                  spotlightTone={isSelected ? 'cobalt' : 'adaptive'}
                  spotlightSize={210}
                  className={`p-3.5 text-left rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-[#1F3FAC] text-white border-[#1F3FAC] shadow-[0_10px_24px_rgba(31,63,172,0.28)]'
                      : 'bg-white/85 dark:bg-slate-800/80 text-slate-900 dark:text-white border-slate-200/90 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-400/50'
                  }`}
                  contentClassName="relative z-10 w-full flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="min-w-0">
                      <p className="text-base font-bold leading-tight truncate">
                        {lang.nativeName}
                      </p>
                      <p
                        className={`text-xs font-medium mt-0.5 ${
                          isSelected ? 'text-blue-100' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lang.englishName}
                      </p>
                    </div>
                    {isSelected ? (
                      <motion.span
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={APPLE_SPRING}
                        className="w-6 h-6 rounded-full bg-white text-[#1F3FAC] flex items-center justify-center shrink-0 shadow-xs"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                      </motion.span>
                    ) : (
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                        {lang.code}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
                    <span
                      className={`truncate ${
                        isSelected ? 'text-blue-100/90' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {lang.script}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : lang.dir === 'rtl'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-blue-50 dark:bg-blue-500/15 text-[#1F3FAC] dark:text-blue-300'
                      }`}
                    >
                      {lang.dir === 'rtl' ? 'RTL' : lang.schedule === 'Eighth Schedule' ? 'Schedule VIII' : 'Official'}
                    </span>
                  </div>
                </LiquidSpotlightButton>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
