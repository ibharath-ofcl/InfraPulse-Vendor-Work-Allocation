import React from 'react';
import { motion } from 'framer-motion';
import { Building2, GitBranch, MapPin, ShieldCheck } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { APPLE_EASE, LiquidSpotlightCard } from '../common/MotionPrimitives';

export interface LoginHorizonHighlight {
  label: string;
  detail: string;
}

interface LoginInfraHorizonPlinthProps {
  activeSlideIndex?: number;
  totalSlides?: number;
  slideTitle?: string;
  slideDescription?: string;
  highlights?: LoginHorizonHighlight[];
  onHoverChange?: (hovered: boolean) => void;
}

/**
 * Architectural horizontal plinth beneath the organic login vessels, depicting
 * smart civic skyscrapers, cable-stayed bridges, and elevated highways paired with
 * live rotating platform telemetry information synchronized to the showcase carousel.
 */
export const LoginInfraHorizonPlinth: React.FC<LoginInfraHorizonPlinthProps> = ({
  activeSlideIndex = 0,
  totalSlides = 4,
  slideTitle = 'Municipal work zone coordination',
  slideDescription = 'Allocate PIN code utility corridors across empanelled civil contractors without zone overlap or scheduling collisions.',
  highlights = [
    { label: 'Zone Control', detail: 'PIN-Locked Corridors' },
    { label: 'Allocation', detail: 'Zero Contractor Overlap' },
  ],
  onHoverChange,
}) => {
  const { resolvedTheme, siteSettings } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const reduceMotion = siteSettings.reduceMotion;

  const palette = isDark
    ? {
        skyTop: 'rgba(10, 20, 44, 0.92)',
        skyBot: 'rgba(5, 11, 26, 0.96)',
        farTower: '#13244A',
        midTower: '#1A3368',
        frontTower: '#214184',
        towerStroke: 'rgba(147, 197, 253, 0.28)',
        windowLit: '#60A5FA',
        windowWarm: '#FBBF24',
        bridgePylon: '#93C5FD',
        cable: 'rgba(191, 219, 254, 0.42)',
        roadDeck: '#0F1B36',
        roadEdge: '#3B82F6',
        laneDash: 'rgba(226, 232, 240, 0.55)',
        overpass: '#172A55',
        waterTop: 'rgba(30, 58, 138, 0.45)',
        waterBot: 'rgba(7, 15, 36, 0.90)',
        pulseCyan: '#38BDF8',
        pulseAmber: '#FBBF24',
      }
    : {
        skyTop: 'rgba(226, 237, 252, 0.86)',
        skyBot: 'rgba(241, 246, 255, 0.92)',
        farTower: '#BDCEF0',
        midTower: '#98B4E8',
        frontTower: '#6D92DC',
        towerStroke: 'rgba(255, 255, 255, 0.80)',
        windowLit: '#EFF6FF',
        windowWarm: '#DBEAFE',
        bridgePylon: '#1E40AF',
        cable: 'rgba(30, 64, 175, 0.34)',
        roadDeck: '#274073',
        roadEdge: '#60A5FA',
        laneDash: 'rgba(255, 255, 255, 0.78)',
        overpass: '#355493',
        waterTop: 'rgba(147, 197, 253, 0.45)',
        waterBot: 'rgba(191, 219, 254, 0.70)',
        pulseCyan: '#38BDF8',
        pulseAmber: '#F59E0B',
      };

  const fanCables = (px: number, topY: number, deckY: number, spans: number[]) =>
    spans.map((targetX, idx) => (
      <line
        key={`${px}-${targetX}-${idx}`}
        x1={px}
        y1={topY + (idx % 3) * 6}
        x2={targetX}
        y2={deckY}
        stroke={palette.cable}
        strokeWidth="1.05"
      />
    ));

  return (
    <div
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      className="w-full max-w-[1160px] xl:max-w-[1200px] mx-auto"
    >
    <LiquidSpotlightCard
      hoverEffect="glow-only"
      spotlightTone="adaptive"
      spotlightSize={680}
      className="w-full rounded-[28px] lg:rounded-[38px] liquid-glass-panel border border-white/70 dark:border-white/15 shadow-[0_22px_60px_rgba(10,26,64,0.18)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.58)] overflow-hidden"
      contentClassName="relative z-10 w-full flex flex-col"
    >
      {/* Panoramic Architectural City, Highways & Cable-Stayed Bridges Diorama */}
      <div className="relative w-full h-[76px] sm:h-[88px] xl:h-[98px] overflow-hidden">
        <svg
          viewBox="0 0 1200 150"
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-full block"
          role="img"
          aria-label="Miniature smart infrastructure skyline featuring urban buildings, elevated multi-lane highways, and cable-stayed bridges"
        >
          <defs>
            <linearGradient id="plinth-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.skyTop} />
              <stop offset="100%" stopColor={palette.skyBot} />
            </linearGradient>
            <linearGradient id="plinth-water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.waterTop} />
              <stop offset="100%" stopColor={palette.waterBot} />
            </linearGradient>
            <linearGradient id="plinth-glow" x1="0.5" y1="0" x2="0.5" y2="1">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity={isDark ? '0.28' : '0.16'} />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Atmospheric Backdrop Horizon */}
          <rect width="1200" height="150" fill="url(#plinth-sky)" />
          <ellipse cx="600" cy="94" rx="460" ry="56" fill="url(#plinth-glow)" />

          {/* Distant Horizon Ridge & Riverbed Band */}
          <rect x="0" y="96" width="1200" height="54" fill="url(#plinth-water)" />

          {/* Left Urban Business District & Civic Towers */}
          <g>
            <rect x="28" y="54" width="26" height="50" rx="3" fill={palette.farTower} stroke={palette.towerStroke} strokeWidth="0.7" />
            <rect x="62" y="34" width="32" height="70" rx="3" fill={palette.midTower} stroke={palette.towerStroke} strokeWidth="0.8" />
            <rect x="102" y="18" width="34" height="86" rx="4" fill={palette.frontTower} stroke={palette.towerStroke} strokeWidth="0.9" />
            <line x1="119" y1="7" x2="119" y2="18" stroke={palette.bridgePylon} strokeWidth="1.5" />
            <circle cx="119" cy="7" r="2.2" fill={palette.pulseAmber} />
            <rect x="144" y="42" width="28" height="62" rx="3" fill={palette.midTower} stroke={palette.towerStroke} strokeWidth="0.7" />
            <rect x="178" y="60" width="24" height="44" rx="2" fill={palette.farTower} stroke={palette.towerStroke} strokeWidth="0.7" />

            {/* Crisp Facade Light Strips */}
            <rect x="109" y="26" width="20" height="3" rx="1" fill={palette.windowLit} opacity="0.85" />
            <rect x="109" y="34" width="20" height="3" rx="1" fill={palette.windowLit} opacity="0.65" />
            <rect x="109" y="42" width="20" height="3" rx="1" fill={palette.windowWarm} opacity="0.8" />
            <rect x="109" y="50" width="20" height="3" rx="1" fill={palette.windowLit} opacity="0.6" />
            <rect x="70" y="43" width="16" height="2.5" rx="1" fill={palette.windowLit} opacity="0.7" />
            <rect x="70" y="51" width="16" height="2.5" rx="1" fill={palette.windowWarm} opacity="0.65" />
          </g>

          {/* Center Metro Control Hub & Civic Glass Towers */}
          <g>
            <rect x="492" y="46" width="28" height="58" rx="3" fill={palette.farTower} stroke={palette.towerStroke} strokeWidth="0.7" />
            <rect x="526" y="28" width="38" height="76" rx="4" fill={palette.midTower} stroke={palette.towerStroke} strokeWidth="0.85" />
            {/* Central Tapered Architectural Monolith */}
            <path d="M572 104 L576 14 L594 8 L612 14 L616 104 Z" fill={palette.frontTower} stroke={palette.towerStroke} strokeWidth="1" />
            <line x1="594" y1="2" x2="594" y2="9" stroke={palette.bridgePylon} strokeWidth="1.6" />
            <circle cx="594" cy="3" r="2.2" fill={palette.pulseCyan} />
            <rect x="583" y="24" width="22" height="3" rx="1" fill={palette.windowLit} opacity="0.9" />
            <rect x="583" y="33" width="22" height="3" rx="1" fill={palette.windowWarm} opacity="0.8" />
            <rect x="583" y="42" width="22" height="3" rx="1" fill={palette.windowLit} opacity="0.7" />
            <rect x="624" y="34" width="34" height="70" rx="3" fill={palette.midTower} stroke={palette.towerStroke} strokeWidth="0.8" />
            <rect x="664" y="50" width="30" height="54" rx="3" fill={palette.farTower} stroke={palette.towerStroke} strokeWidth="0.7" />
            <rect x="631" y="44" width="20" height="2.5" rx="1" fill={palette.windowLit} opacity="0.75" />
            <rect x="534" y="38" width="22" height="2.5" rx="1" fill={palette.windowWarm} opacity="0.75" />
          </g>

          {/* Right Smart-City Financial & Utility Skyline */}
          <g>
            <rect x="970" y="50" width="26" height="54" rx="3" fill={palette.farTower} stroke={palette.towerStroke} strokeWidth="0.7" />
            <rect x="1002" y="30" width="34" height="74" rx="4" fill={palette.midTower} stroke={palette.towerStroke} strokeWidth="0.8" />
            <rect x="1042" y="16" width="36" height="88" rx="4" fill={palette.frontTower} stroke={palette.towerStroke} strokeWidth="0.95" />
            <line x1="1060" y1="6" x2="1060" y2="16" stroke={palette.bridgePylon} strokeWidth="1.5" />
            <circle cx="1060" cy="6" r="2.2" fill={palette.pulseCyan} />
            <rect x="1049" y="25" width="22" height="3" rx="1" fill={palette.windowLit} opacity="0.85" />
            <rect x="1049" y="34" width="22" height="3" rx="1" fill={palette.windowLit} opacity="0.65" />
            <rect x="1049" y="43" width="22" height="3" rx="1" fill={palette.windowWarm} opacity="0.8" />
            <rect x="1086" y="38" width="30" height="66" rx="3" fill={palette.midTower} stroke={palette.towerStroke} strokeWidth="0.8" />
            <rect x="1122" y="54" width="34" height="50" rx="3" fill={palette.farTower} stroke={palette.towerStroke} strokeWidth="0.7" />
            <rect x="1162" y="66" width="24" height="38" rx="2" fill={palette.midTower} stroke={palette.towerStroke} strokeWidth="0.7" />
          </g>

          {/* Left Cable-Stayed Arterial Bridge Pylon + Harp Fan Cables */}
          <g>
            {fanCables(332, 16, 102, [215, 240, 265, 290, 312, 352, 376, 400, 425, 452])}
            <path d="M326 106 L332 12 L338 106 Z" fill={palette.bridgePylon} />
            <circle cx="332" cy="12" r="2.4" fill={palette.pulseAmber} />
            {/* Steel Arch Span to Horizon */}
            <path d="M210 102 Q332 68 456 102" fill="none" stroke={palette.bridgePylon} strokeWidth="2.2" opacity="0.55" />
          </g>

          {/* Right Cable-Stayed Viaduct Bridge Pylon + Harp Fan Cables */}
          <g>
            {fanCables(834, 18, 102, [715, 742, 768, 794, 814, 854, 878, 902, 926, 952])}
            <path d="M828 106 L834 14 L840 106 Z" fill={palette.bridgePylon} />
            <circle cx="834" cy="14" r="2.4" fill={palette.pulseCyan} />
            <path d="M710 102 Q834 70 956 102" fill="none" stroke={palette.bridgePylon} strokeWidth="2.2" opacity="0.55" />
          </g>

          {/* Secondary Curved Overpass Flyover Interchange */}
          <path
            d="M 160 128 C 330 92, 500 94, 660 122 C 820 144, 980 100, 1185 112"
            fill="none"
            stroke={palette.overpass}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 160 128 C 330 92, 500 94, 660 122 C 820 144, 980 100, 1185 112"
            fill="none"
            stroke={palette.laneDash}
            strokeWidth="1.2"
            strokeDasharray="7 8"
            opacity="0.7"
          />

          {/* Bridge Pier Supports */}
          {[220, 332, 444, 594, 725, 834, 945, 1060].map((x) => (
            <rect
              key={`pier-${x}`}
              x={x - 3}
              y="108"
              width="6"
              height="42"
              rx="1.5"
              fill={palette.overpass}
              opacity="0.85"
            />
          ))}

          {/* Foreground Multi-Lane Expressway Deck */}
          <path
            d="M -20 118 Q 300 96, 600 112 T 1220 108 L 1220 132 Q 900 136, 600 132 T -20 138 Z"
            fill={palette.roadDeck}
          />
          {/* Luminous Guardrail Edge */}
          <path
            d="M -20 118 Q 300 96, 600 112 T 1220 108"
            fill="none"
            stroke={palette.roadEdge}
            strokeWidth="1.8"
          />
          {/* Center Highway Dashed Divider */}
          <path
            d="M -10 127 Q 300 108, 600 122 T 1210 119"
            fill="none"
            stroke={palette.laneDash}
            strokeWidth="1.6"
            strokeDasharray="12 10"
          />

          {/* Animated Kinetic Traffic Light Pulses along Highway Deck (disabled under reduceMotion) */}
          {!reduceMotion && (
            <>
              <motion.circle
                r="3.2"
                fill={palette.pulseCyan}
                initial={{ cx: 40, cy: 124, opacity: 0.9 }}
                animate={{
                  cx: [40, 320, 620, 920, 1180],
                  cy: [124, 110, 121, 124, 118],
                  opacity: [0.3, 1, 1, 1, 0.2],
                }}
                transition={{ duration: 7.5, repeat: Infinity, ease: 'linear' }}
              />
              <motion.circle
                r="2.8"
                fill={palette.pulseAmber}
                initial={{ cx: 1160, cy: 123, opacity: 0.9 }}
                animate={{
                  cx: [1160, 880, 600, 300, 30],
                  cy: [123, 127, 124, 112, 128],
                  opacity: [0.3, 1, 1, 1, 0.2],
                }}
                transition={{ duration: 8.8, repeat: Infinity, ease: 'linear' }}
              />
              <motion.circle
                r="2.4"
                fill={palette.pulseCyan}
                initial={{ cx: 220, cy: 115, opacity: 0.85 }}
                animate={{
                  cx: [220, 520, 840, 1140],
                  cy: [114, 117, 125, 117],
                  opacity: [0.25, 0.95, 0.95, 0.2],
                }}
                transition={{ duration: 6.4, delay: 2.1, repeat: Infinity, ease: 'linear' }}
              />
            </>
          )}
        </svg>

        {/* Subtle Architectural Reflection Veneer at Bottom Rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-white/35 dark:from-slate-950/60 to-transparent"
        />
      </div>

      {/* Synchronized Live Information Bar integrated smoothly beneath the Skyline Horizon */}
      <div className="px-6 sm:px-8 py-3 xl:py-3.5 border-t border-white/60 dark:border-white/12 bg-white/55 dark:bg-slate-950/55 backdrop-blur-xl">
        <motion.div
          key={activeSlideIndex}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: APPLE_EASE }}
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] xl:text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 text-[#1F3FAC] dark:text-blue-400">
                <Building2 className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                <span>InfraPulse Civic Infrastructure Pedestal</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/10 dark:bg-blue-500/20 text-[#1F3FAC] dark:text-blue-300 font-mono text-[10.5px] xl:text-[11px]">
                0{activeSlideIndex + 1}/0{totalSlides}
              </span>
            </div>

            <h1 className="text-[15px] sm:text-base xl:text-[17.5px] font-bold text-slate-900 dark:text-white leading-snug">
              {slideTitle}
            </h1>
            <p className="text-xs xl:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
              {slideDescription}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            {highlights.map((item, idx) => (
              <div
                key={item.label}
                className="px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-white/[0.08] border border-white/85 dark:border-white/14 shadow-xs min-w-[172px] xl:min-w-[192px] space-y-0.5"
              >
                <div className="flex items-center gap-1.5 text-[10.5px] xl:text-[11px] font-semibold text-[#1F3FAC] dark:text-blue-300">
                  {idx === 0 ? (
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                  ) : activeSlideIndex === 1 ? (
                    <GitBranch className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{item.label}</span>
                </div>
                <p className="text-xs xl:text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </LiquidSpotlightCard>
    </div>
  );
};
