import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { Layers, MoreHorizontal, Search, Share } from 'lucide-react';
import { useTheme, GlassMode } from '../../context/ThemeContext';
import { APPLE_SPRING, AnimatedDropdown } from './MotionPrimitives';
import infrapulseBackdrop from '../../assets/infrapulse-liquid-backdrop.webp';

interface LiquidGlassControlProps {
  variant?: 'popover' | 'panel';
  compactPreview?: boolean;
  className?: string;
}

const PRESETS: Array<{ id: GlassMode; label: string; value: number }> = [
  { id: 'clear', label: 'Clear', value: 0 },
  { id: 'balanced', label: 'Balanced', value: 42 },
  { id: 'tinted', label: 'Tinted', value: 100 },
];

/** Apple-inspired overlapping glass pane icon (transparent outline for Clear, solid fill for Tinted). */
const GlassPaneIcon: React.FC<{ filled?: boolean; className?: string }> = ({
  filled = false,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="3.5"
      y="6.5"
      width="12"
      height="12"
      rx="3.2"
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.35 : 0}
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="8.5"
      y="4.5"
      width="12"
      height="12"
      rx="3.2"
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.92 : 0}
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </svg>
);

const GlassStageBody: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { glassTint, glassMode, resolvedTheme, setGlassTint, siteSettings } = useTheme();
  const t = glassTint / 100;
  const isDark = resolvedTheme === 'dark';

  const previewPillAlpha = isDark ? (0.22 + t * 0.68).toFixed(2) : (0.28 + t * 0.64).toFixed(2);
  const previewBlurPx = Math.round(10 + t * 20);
  const previewCardAlpha = isDark ? (0.34 + t * 0.56).toFixed(2) : (0.45 + t * 0.48).toFixed(2);

  const previewPillStyle: React.CSSProperties = {
    backgroundColor: isDark
      ? `rgba(15, 24, 46, ${previewPillAlpha})`
      : `rgba(255, 255, 255, ${previewPillAlpha})`,
    backdropFilter: `blur(${previewBlurPx}px) saturate(185%)`,
    WebkitBackdropFilter: `blur(${previewBlurPx}px) saturate(185%)`,
    borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.85)',
  };

  const previewStripStyle: React.CSSProperties = {
    backgroundColor: isDark
      ? `rgba(12, 20, 39, ${previewCardAlpha})`
      : `rgba(248, 250, 252, ${previewCardAlpha})`,
    backdropFilter: `blur(${previewBlurPx}px)`,
    WebkitBackdropFilter: `blur(${previewBlurPx}px)`,
  };

  return (
    <div className="space-y-3.5">
      {/* Live Visual Preview over InfraPulse Architectural Bridge Backdrop or Plain Readability Canvas */}
      <div
        className={`relative rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/15 shadow-inner ${
          compact ? 'h-28' : 'h-44 sm:h-48'
        } ${
          siteSettings.showBackgroundWallpaper
            ? ''
            : 'bg-gradient-to-br from-slate-200 via-slate-100 to-blue-100/75 dark:from-slate-900 dark:via-[#0B1222] dark:to-slate-950'
        }`}
      >
        {siteSettings.showBackgroundWallpaper && (
          <img
            src={infrapulseBackdrop}
            alt="InfraPulse Liquid Glass preview"
            className="w-full h-full object-cover object-center origin-top-left scale-[1.07]"
          />
        )}

        {/* Floating Apple Liquid Glass Pills reacting live to Clear <-> Tinted slider */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <div
              style={previewPillStyle}
              className="h-8 px-2.5 rounded-full border shadow-sm flex items-center gap-2.5 text-slate-900 dark:text-white transition-all duration-150"
            >
              <Share className="w-3.5 h-3.5" />
              <MoreHorizontal className="w-3.5 h-3.5" />
            </div>
            <div
              style={previewPillStyle}
              className="w-8 h-8 rounded-full border shadow-sm flex items-center justify-center text-slate-900 dark:text-white transition-all duration-150"
            >
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>

          <div
            style={previewPillStyle}
            className="h-8 px-3 rounded-full border shadow-sm flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 min-w-[100px] transition-all duration-150"
          >
            <Search className="w-3.5 h-3.5 opacity-75 shrink-0" />
            <span>Search</span>
          </div>
        </div>

        {/* Lower glass title shelf preview */}
        <div
          style={previewStripStyle}
          className="absolute inset-x-0 bottom-0 px-3.5 py-2 border-t border-white/40 dark:border-white/15 flex items-center justify-between gap-2 transition-all duration-150"
        >
          <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
            InfraPulse Glass Surface
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#1F3FAC]/12 dark:bg-blue-500/25 text-[#1F3FAC] dark:text-blue-300 capitalize">
            {glassMode} ({glassTint}%)
          </span>
        </div>
      </div>

      {/* Tactile Clear <-> Tinted Slider with Detent Dots */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setGlassTint(0)}
            title="Clear glass (most transparent)"
            aria-label="Set glass style to Clear"
            className={`p-1.5 rounded-lg transition-colors ${
              glassMode === 'clear'
                ? 'text-[#1F3FAC] dark:text-blue-400 bg-blue-500/12'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GlassPaneIcon filled={false} className="w-4 h-4" />
          </button>

          <div className="relative flex-1 flex flex-col justify-center">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={glassTint}
              onChange={(e) => setGlassTint(Number(e.target.value))}
              aria-label="Liquid Glass clarity from Clear to Tinted"
              className="apple-glass-range w-full bg-slate-200 dark:bg-slate-700 accent-[#2563EB]"
              style={{
                background: `linear-gradient(90deg, ${
                  isDark ? '#3B82F6' : '#2563EB'
                } ${glassTint}%, ${isDark ? '#334155' : '#E2E8F0'} ${glassTint}%)`,
              }}
            />
            <div className="flex justify-between px-1 mt-1 pointer-events-none" aria-hidden="true">
              <span className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500" />
              <span className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500" />
              <span className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setGlassTint(100)}
            title="Tinted glass (higher frost and contrast)"
            aria-label="Set glass style to Tinted"
            className={`p-1.5 rounded-lg transition-colors ${
              glassMode === 'tinted'
                ? 'text-[#1F3FAC] dark:text-blue-400 bg-blue-500/12'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GlassPaneIcon filled={true} className="w-4 h-4" />
          </button>
        </div>

        {/* Crisp Clickable Presets inside Apple Segmented Glass Capsule */}
        <LayoutGroup id={`glass-presets-${compact ? 'popover' : 'panel'}`}>
          <div className="grid grid-cols-3 gap-1 liquid-glass-capsule p-1">
            {PRESETS.map((preset) => {
              const active = glassMode === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setGlassTint(preset.value)}
                  className={`relative py-1.5 px-2.5 rounded-full text-xs font-semibold transition-colors ${
                    active
                      ? 'text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.08]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="glass-preset-pill"
                      transition={APPLE_SPRING}
                      className="absolute inset-0 rounded-full bg-[#1F3FAC] shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] z-0"
                    />
                  )}
                  <span className="relative z-10">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      </div>
    </div>
  );
};

export const LiquidGlassControl: React.FC<LiquidGlassControlProps> = ({
  variant = 'popover',
  compactPreview = false,
  className = '',
}) => {
  const { glassMode, glassTint } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (variant === 'panel') {
    return (
      <div
        className={`rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 space-y-3 ${
          compactPreview ? 'p-3.5' : 'p-4'
        } ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Liquid Glass Transparency
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Slide between Clear translucent glass and Tinted high-frost cards
            </p>
          </div>
          <span className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 capitalize">
            {glassMode}
          </span>
        </div>
        <GlassStageBody compact={compactPreview} />
      </div>
    );
  }

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Liquid Glass surface style (${glassMode}, ${glassTint}%)`}
        title="Adjust Liquid Glass transparency (Clear or Tinted)"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
          open
            ? 'bg-[#1F3FAC] text-white border-[#1F3FAC] shadow-xs'
            : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-700/80 hover:border-blue-300 dark:hover:border-blue-500/50'
        }`}
      >
        <GlassPaneIcon filled={glassMode === 'tinted'} className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden 2xl:inline capitalize">{glassMode}</span>
      </button>

      <AnimatePresence>
        {open && (
          <AnimatedDropdown className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/15 shadow-2xl p-4 z-50 space-y-3">
            <div
              role="dialog"
              aria-label="Liquid Glass Appearance Settings"
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Liquid Glass Style
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Choose Clear translucency or Tinted legibility
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
              <GlassStageBody compact={true} />
            </div>
          </AnimatedDropdown>
        )}
      </AnimatePresence>
    </div>
  );
};
