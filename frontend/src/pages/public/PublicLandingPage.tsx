import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  Box,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Layers,
  MapPin,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { publicVisionService } from '../../services/publicVisionService';
import { PublicOverviewResponse, PublicProjectCard as PublicProjectCardModel } from '../../types/publicVision';
import {
  MediaProvenanceBadge,
  PublicProjectCard,
  PublicStatusBadge,
  formatMediaTypeLabel,
  formatPublicCategory,
  formatSafeDate,
} from '../../components/publicvision/PublicVisionBadges';
import { InteractiveInfra3DViewer } from '../../components/publicvision/InteractiveInfra3DViewer';
import { MapZoneData, WorkZoneMap } from '../../components/maps/WorkZoneMap';
import {
  APPLE_EASE,
  APPLE_SPRING,
  AnimatedNumber,
  LiquidSpotlightButton,
  LiquidSpotlightCard,
  MotionProgressFill,
  MotionRevealSection,
  MotionStaggerCard,
  MotionStaggerGrid,
} from '../../components/common/MotionPrimitives';

type ShowcaseFilter = 'ALL' | 'ONGOING' | 'COMPLETED';

export const PublicLandingPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [overview, setOverview] = useState<PublicOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | undefined>(undefined);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [showcaseFilter, setShowcaseFilter] = useState<ShowcaseFilter>('ALL');

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await publicVisionService.getOverview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load public project portal right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const timer = window.setTimeout(() => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [location.hash, loading]);

  const allProjects: PublicProjectCardModel[] = useMemo(() => {
    if (!overview) return [];
    const seen = new Set<string>();
    const combined: PublicProjectCardModel[] = [];
    for (const item of [
      ...overview.featuredProjects,
      ...overview.ongoingProjects,
      ...overview.completedProjects,
    ]) {
      if (!seen.has(item.publicId)) {
        seen.add(item.publicId);
        combined.push(item);
      }
    }
    return combined;
  }, [overview]);

  useEffect(() => {
    if (allProjects.length > 0 && !activeProjectId) {
      setActiveProjectId(allProjects[0].publicId);
    }
  }, [allProjects, activeProjectId]);

  const activeShowcase = useMemo(() => {
    if (allProjects.length === 0) return null;
    return allProjects.find((p) => p.publicId === activeProjectId) || allProjects[0];
  }, [allProjects, activeProjectId]);

  const filteredCorridors = useMemo(() => {
    if (!overview) return [];
    if (showcaseFilter === 'ONGOING') return overview.ongoingProjects;
    if (showcaseFilter === 'COMPLETED') return overview.completedProjects;
    return allProjects;
  }, [overview, allProjects, showcaseFilter]);

  const mapZones: MapZoneData[] = useMemo(() => {
    if (!overview) return [];
    return overview.mapPreviewZones.map((z) => ({
      id: z.zoneCode,
      code: z.zoneCode,
      name: z.zoneName,
      pinCode: z.pincode,
      locality: z.locality || undefined,
      district: z.district || undefined,
      state: z.state || undefined,
      projectId: z.projectPublicId,
      projectName: z.projectTitle,
      status: z.publicStatus,
      boundaryPolygonJson: z.boundaryPolygonJson,
      geofenceRadiusMeters: z.geofenceRadiusMeters,
      lat: Number(z.latitude),
      lng: Number(z.longitude),
    }));
  }, [overview]);

  const selectedZone = useMemo(
    () => overview?.mapPreviewZones.find((z) => z.zoneCode === selectedZoneId),
    [overview, selectedZoneId]
  );

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-[420px] rounded-3xl bg-white/60 dark:bg-slate-900/60" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, idx) => (
            <div key={idx} className="h-24 rounded-2xl bg-white/60 dark:bg-slate-900/60" />
          ))}
        </div>
        <div className="h-[460px] rounded-3xl bg-white/60 dark:bg-slate-900/60" />
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="rounded-3xl liquid-glass-panel p-8 text-center space-y-4 max-w-2xl mx-auto my-8">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Public Vision Portal Unavailable
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {error || 'No public project data could be loaded.'}
        </p>
        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry loading portal</span>
        </button>
      </div>
    );
  }

  const { stats } = overview;

  return (
    <div className="space-y-10">
      {/* 1. Visual-First Corridor Stage Hero */}
      <LiquidSpotlightCard
        hoverEffect="glow-only"
        spotlightTone="adaptive"
        spotlightSize={580}
        className="rounded-3xl liquid-glass-panel"
        contentClassName="relative z-10 p-5 sm:p-8 lg:p-10 space-y-6"
      >
        {activeShowcase ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch">
            {/* Left Info & Quick Actions (5 cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
                    See the Progress. Explore the Future.
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    Inspect real civic works across cities through corridor visuals, interactive 3D layers, and verified work progress.
                  </p>
                </div>

                {/* Animated Highlighted Corridor Snapshot Card */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeShowcase.publicId}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: APPLE_EASE }}
                  >
                    <LiquidSpotlightCard
                      hoverEffect="soft"
                      spotlightTone="adaptive"
                      spotlightSize={320}
                      className="rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/12 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 shadow-sm hover:shadow-[0_14px_30px_rgba(31,63,172,0.12)]"
                      contentClassName="relative z-10 p-5 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400">
                          {formatPublicCategory(activeShowcase.category)}
                        </span>
                        <PublicStatusBadge status={activeShowcase.status} />
                      </div>

                      <div>
                        <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                          {activeShowcase.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {[activeShowcase.cityLocality, activeShowcase.state].filter(Boolean).join(', ')}
                            {activeShowcase.primaryPincode ? ` (${activeShowcase.primaryPincode})` : ''}
                          </span>
                        </p>
                      </div>

                      {/* Real Progress Meter */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-medium text-slate-600 dark:text-slate-300">Verified Progress</span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {activeShowcase.publishedProgressPercent !== null &&
                            activeShowcase.publishedProgressPercent !== undefined
                              ? `${activeShowcase.publishedProgressPercent.toFixed(1)}%`
                              : 'In preparation'}
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <MotionProgressFill
                            percent={
                              activeShowcase.publishedProgressPercent !== null &&
                              activeShowcase.publishedProgressPercent !== undefined
                                ? Math.min(100, Math.max(activeShowcase.publishedProgressPercent > 0 ? 5 : 0, activeShowcase.publishedProgressPercent))
                                : 0
                            }
                            className={
                              activeShowcase.status === 'COMPLETED'
                                ? 'bg-emerald-500'
                                : activeShowcase.status === 'DELAYED'
                                ? 'bg-rose-500'
                                : 'bg-[#1F3FAC] dark:bg-blue-500'
                            }
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {activeShowcase.progressBasisLabel}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/75 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>Target {formatSafeDate(activeShowcase.targetCompletionDate)}</span>
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {activeShowcase.publicId}
                        </span>
                      </div>
                    </LiquidSpotlightCard>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#interactive-3d"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1F3FAC] hover:bg-[#2563EB] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(31,63,172,0.3)] text-white text-sm font-semibold transition-all duration-200 shadow-sm"
                >
                  <Box className="w-4 h-4" />
                  <span>Explore 3D Construction</span>
                </a>
                <Link
                  to={`/public/projects/${activeShowcase.publicId}`}
                  className="px-5 py-3 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                >
                  Open Project Details
                </Link>
              </div>
            </div>

            {/* Right Dominant Corridor Visual Canvas with 3D Optical Tilt & Crossfade */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeShowcase.publicId}
                  initial={{ opacity: 0, scale: 0.988 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.992 }}
                  transition={{ duration: 0.25, ease: APPLE_EASE }}
                  className="flex-1 flex flex-col"
                >
                  <LiquidSpotlightCard
                    hoverEffect="tilt"
                    spotlightTone="cobalt"
                    spotlightSize={420}
                    className="group flex-1 min-h-[300px] sm:min-h-[390px] lg:min-h-[430px] rounded-2xl bg-slate-200 dark:bg-slate-900 border border-white/75 dark:border-white/15 shadow-md hover:shadow-[0_24px_56px_rgba(6,16,52,0.42)]"
                    contentClassName="relative z-10 w-full h-full"
                  >
                    <Link
                      to={`/public/projects/${activeShowcase.publicId}`}
                      className="relative w-full h-full min-h-[300px] sm:min-h-[390px] lg:min-h-[430px] rounded-2xl overflow-hidden block"
                    >
                      {activeShowcase.heroImageUrl ? (
                        <img
                          src={activeShowcase.heroImageUrl}
                          alt={activeShowcase.title}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                          <Layers className="w-10 h-10" />
                          <span className="text-sm">No corridor visual uploaded yet</span>
                        </div>
                      )}

                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      />

                      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent flex flex-wrap items-end justify-between gap-3">
                        <div className="space-y-1 max-w-xl">
                          <p className="text-xs sm:text-sm font-medium text-white/95 line-clamp-2">
                            {activeShowcase.summary || activeShowcase.heroImageDisclosure}
                          </p>
                        </div>
                        {activeShowcase.heroImageMediaType && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/75 text-white text-xs font-medium backdrop-blur-md shrink-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
                            <span>{formatMediaTypeLabel(activeShowcase.heroImageMediaType)}</span>
                          </span>
                        )}
                      </div>
                    </Link>
                  </LiquidSpotlightCard>
                </motion.div>
              </AnimatePresence>

              {/* Subtle disclosure text when demonstration */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400" />
                  <span>
                    {stats.lastVerifiedAt
                      ? `Latest verified disclosure: ${formatSafeDate(stats.lastVerifiedAt)}`
                      : 'Verified public records'}
                  </span>
                </span>
                {activeShowcase.demonstration && (
                  <span className="font-medium text-amber-700 dark:text-amber-300">
                    {activeShowcase.heroImageDisclosure || 'Illustrative concept visual (Demonstration Data)'}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center space-y-2">
            <h1 className="text-3xl font-semibold text-slate-900 dark:text-white">
              InfraPulse Public Vision
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              No public corridors have been published yet.
            </p>
          </div>
        )}

        {/* Instant 1-Click City/Corridor Visual Switcher */}
        {allProjects.length > 1 && (
          <div className="pt-4 border-t border-slate-200/75 dark:border-white/10">
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
                <span>Switch city corridor to preview visuals and 3D construction stages</span>
              </p>
              <Link
                to="/public/projects"
                className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Browse full directory
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              {allProjects.slice(0, 8).map((proj) => {
                const isSelected = activeShowcase?.publicId === proj.publicId;
                return (
                  <LiquidSpotlightButton
                    key={proj.publicId}
                    type="button"
                    onClick={() => setActiveProjectId(proj.publicId)}
                    ariaPressed={isSelected}
                    hoverEffect="lift"
                    spotlightTone={isSelected ? 'cobalt' : 'adaptive'}
                    spotlightSize={170}
                    className={`group rounded-2xl p-2 text-left transition-colors border ${
                      isSelected
                        ? 'bg-[#1F3FAC] text-white border-[#1F3FAC] shadow-[0_10px_24px_rgba(31,63,172,0.3)]'
                        : 'bg-white/80 dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 border-slate-200/80 dark:border-white/10 hover:bg-white dark:hover:bg-slate-800 hover:border-blue-300/80 dark:hover:border-blue-400/35 hover:shadow-md'
                    }`}
                    contentClassName="relative z-10 w-full flex flex-col gap-1.5"
                  >
                    <div className="h-12 w-full rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                      {proj.heroImageUrl ? (
                        <img
                          src={proj.heroImageUrl}
                          alt={proj.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Layers className="w-4 h-4 opacity-50" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        {proj.cityLocality || proj.publicId}
                      </p>
                      <p
                        className={`text-[11px] truncate ${
                          isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {proj.publishedProgressPercent !== null && proj.publishedProgressPercent !== undefined
                          ? `${proj.publishedProgressPercent.toFixed(0)}% complete`
                          : formatPublicCategory(proj.category)}
                      </p>
                    </div>
                  </LiquidSpotlightButton>
                );
              })}
            </div>
          </div>
        )}
      </LiquidSpotlightCard>

      {/* 2. Glanceable Public Metrics Ribbon with Optical Spotlight & Spring Icons */}
      <MotionStaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MotionStaggerCard interactive={false}>
          <LiquidSpotlightCard
            hoverEffect="lift"
            spotlightTone="adaptive"
            spotlightSize={250}
            className="group rounded-2xl liquid-glass-panel hover:border-[#1F3FAC]/40 dark:hover:border-blue-400/40 h-full"
            contentClassName="relative z-10 p-5 flex items-center justify-between gap-3 h-full"
          >
            <div>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                Published Projects
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                <AnimatedNumber value={stats.totalPublishedProjects} />
              </p>
            </div>
            <motion.span
              whileHover={{ rotate: -6, scale: 1.15 }}
              transition={APPLE_SPRING}
              className="shrink-0"
            >
              <Layers className="w-8 h-8 text-[#1F3FAC] dark:text-blue-400 opacity-85" />
            </motion.span>
          </LiquidSpotlightCard>
        </MotionStaggerCard>
        <MotionStaggerCard interactive={false}>
          <LiquidSpotlightCard
            hoverEffect="lift"
            spotlightTone="cobalt"
            spotlightSize={250}
            className="group rounded-2xl liquid-glass-panel hover:border-[#1F3FAC]/40 dark:hover:border-blue-400/40 h-full"
            contentClassName="relative z-10 p-5 flex items-center justify-between gap-3 h-full"
          >
            <div>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                Active Corridors
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-[#1F3FAC] dark:text-blue-400 mt-1 tabular-nums">
                <AnimatedNumber value={stats.ongoingProjects} />
              </p>
            </div>
            <motion.span
              whileHover={{ rotate: -6, scale: 1.15 }}
              transition={APPLE_SPRING}
              className="shrink-0"
            >
              <Clock className="w-8 h-8 text-[#1F3FAC] dark:text-blue-400 opacity-85" />
            </motion.span>
          </LiquidSpotlightCard>
        </MotionStaggerCard>
        <MotionStaggerCard interactive={false}>
          <LiquidSpotlightCard
            hoverEffect="lift"
            spotlightTone="emerald"
            spotlightSize={250}
            className="group rounded-2xl liquid-glass-panel hover:border-emerald-400/50 dark:hover:border-emerald-400/40 h-full"
            contentClassName="relative z-10 p-5 flex items-center justify-between gap-3 h-full"
          >
            <div>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                Completed Projects
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                <AnimatedNumber value={stats.completedProjects} />
              </p>
            </div>
            <motion.span
              whileHover={{ rotate: -6, scale: 1.15 }}
              transition={APPLE_SPRING}
              className="shrink-0"
            >
              <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 opacity-85" />
            </motion.span>
          </LiquidSpotlightCard>
        </MotionStaggerCard>
        <MotionStaggerCard interactive={false}>
          <LiquidSpotlightCard
            hoverEffect="lift"
            spotlightTone="amber"
            spotlightSize={250}
            className="group rounded-2xl liquid-glass-panel hover:border-amber-400/45 dark:hover:border-amber-400/40 h-full"
            contentClassName="relative z-10 p-5 flex items-center justify-between gap-3 h-full"
          >
            <div>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                Geo-Mapped Zones
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                <AnimatedNumber value={stats.publishedWorkZones} />
              </p>
            </div>
            <motion.span
              whileHover={{ rotate: -6, scale: 1.15 }}
              transition={APPLE_SPRING}
              className="shrink-0"
            >
              <MapPin className="w-8 h-8 text-[#1F3FAC] dark:text-blue-400 opacity-85" />
            </motion.span>
          </LiquidSpotlightCard>
        </MotionStaggerCard>
      </MotionStaggerGrid>

      {/* 3. Live Interactive 3D Construction Layers Explorer */}
      {activeShowcase && (
        <MotionRevealSection>
          <section id="interactive-3d" className="space-y-4 scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
                  Interactive 3D Construction Demonstration
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Orbit underground trenches, utility conduits, drainage vaults, and resurfaced streets step-by-step for {activeShowcase.title}
                </p>
              </div>
              <Link
                to={`/public/projects/${activeShowcase.publicId}/3d`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-sm font-semibold text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
              >
                <Box className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
                <span>Open Full-Screen 3D Explorer</span>
              </Link>
            </div>

            <InteractiveInfra3DViewer
              projectPublicId={activeShowcase.publicId}
              projectTitle={activeShowcase.title}
              category={activeShowcase.category}
              status={activeShowcase.status}
              progressPercent={activeShowcase.publishedProgressPercent}
              measurementBasis={activeShowcase.progressBasisLabel}
              heightClass="h-[380px] sm:h-[460px]"
            />
          </section>
        </MotionRevealSection>
      )}

      {/* 4. All Published Projects Visual Card Grid */}
      <MotionRevealSection>
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
                Published Infrastructure Corridors
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Click any corridor visual or Explorer button to inspect project stages, 3D layers, and milestone updates
              </p>
            </div>
            <LayoutGroup id="public-corridor-filter">
              <div className="liquid-glass-capsule rounded-full p-1 inline-flex flex-wrap items-center gap-1 max-w-full">
                {(
                  [
                    { id: 'ALL', label: `All (${allProjects.length})` },
                    { id: 'ONGOING', label: `Ongoing (${overview.ongoingProjects.length})` },
                    { id: 'COMPLETED', label: `Completed (${overview.completedProjects.length})` },
                  ] as const
                ).map((tab) => {
                  const active = showcaseFilter === tab.id;
                  return (
                    <motion.button
                      key={tab.id}
                      type="button"
                      onClick={() => setShowcaseFilter(tab.id)}
                      whileHover={active ? undefined : { y: -1.5 }}
                      whileTap={{ scale: 0.97 }}
                      transition={APPLE_SPRING}
                      className={`relative px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-white'
                          : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="public-corridor-filter-pill"
                          transition={APPLE_SPRING}
                          className="absolute inset-0 rounded-full bg-[#1F3FAC] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_10px_rgba(31,63,172,0.3)] z-0"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>

          {filteredCorridors.length === 0 ? (
            <div className="rounded-3xl liquid-glass-panel p-10 text-center space-y-3">
              <Layers className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-base font-medium text-slate-800 dark:text-slate-200">
                No corridors match this filter right now.
              </p>
            </div>
          ) : (
            <MotionStaggerGrid
              key={showcaseFilter}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {filteredCorridors.map((project) => (
                <MotionStaggerCard key={project.publicId} interactive={false}>
                  <PublicProjectCard project={project} />
                </MotionStaggerCard>
              ))}
            </MotionStaggerGrid>
          )}
        </section>
      </MotionRevealSection>

      {/* 5. Interactive Project Map */}
      <MotionRevealSection>
        <LiquidSpotlightCard
          hoverEffect="glow-only"
          spotlightTone="adaptive"
          spotlightSize={520}
          className="rounded-3xl liquid-glass-panel scroll-mt-24"
          contentClassName="relative z-10 p-6 sm:p-8 space-y-5"
        >
          <section id="public-map-preview" className="space-y-5 scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
                  Interactive City Zone Map
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Click any pin or corridor polygon to inspect verified work boundaries
                </p>
              </div>
              <Link
                to="/public/projects"
                className="text-sm font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline"
              >
                Search by PIN code
              </Link>
            </div>

            {mapZones.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white/75 dark:bg-slate-900/60 text-center text-sm text-slate-600 dark:text-slate-300">
                No published work-zone geographic boundaries are available yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700 min-h-[380px]">
                  <WorkZoneMap
                    zones={mapZones}
                    selectedZoneId={selectedZoneId}
                    onSelectZone={(z) => setSelectedZoneId(z.id)}
                    onResetFilters={() => setSelectedZoneId(undefined)}
                    height="410px"
                  />
                </div>
                <LiquidSpotlightCard
                  hoverEffect="soft"
                  spotlightTone="adaptive"
                  spotlightSize={280}
                  className="lg:col-span-4 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/75 dark:border-slate-800"
                  contentClassName="relative z-10 p-5 flex flex-col justify-between gap-4 h-full"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {selectedZone ? (
                      <motion.div
                        key={selectedZone.zoneCode}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2, ease: APPLE_EASE }}
                        className="space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-semibold text-[#1F3FAC] dark:text-blue-400">
                            {selectedZone.zoneCode}
                          </span>
                          <PublicStatusBadge status={selectedZone.publicStatus} />
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                          {selectedZone.zoneName}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          Project: {selectedZone.projectTitle}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {[selectedZone.locality, selectedZone.district, selectedZone.state].filter(Boolean).join(', ')} (PIN {selectedZone.pincode})
                          </span>
                        </p>
                        <div className="pt-2 flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/public/projects/${selectedZone.projectPublicId}`)}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] hover:-translate-y-0.5 hover:shadow-md transition-all"
                          >
                            Inspect Project Details
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/public/projects/${selectedZone.projectPublicId}/3d`)}
                            className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 hover:-translate-y-0.5 transition-all"
                          >
                            Explore Zone in 3D
                          </button>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="empty-zone"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="space-y-2.5"
                      >
                        <MapPin className="w-6 h-6 text-[#1F3FAC] dark:text-blue-400" />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                          Select any zone on the map
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          Click any marker or boundary overlay to inspect its public status and jump into its 3D corridor view or project timeline.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800 pt-3">
                    Public corridor view omits contractor rosters, worker telemetry, and confidential security logs.
                  </p>
                </LiquidSpotlightCard>
              </div>
            )}
          </section>
        </LiquidSpotlightCard>
      </MotionRevealSection>

      {/* 6. Unobstructed Visual Gallery Strip with Optical Spotlight Cards */}
      {overview.previewMedia.length > 0 && (
        <MotionRevealSection>
          <section className="rounded-3xl liquid-glass-panel p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
                  Engineering Cutaways & Corridor Visuals
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Subsurface cross-sections and streetscapes across published corridors
                </p>
              </div>
              <Link
                to="/public/projects"
                className="text-sm font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline"
              >
                Inspect full galleries
              </Link>
            </div>

            <MotionStaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {overview.previewMedia.slice(0, 8).map((media) => (
                <MotionStaggerCard key={media.mediaCode} interactive={false}>
                  <LiquidSpotlightCard
                    hoverEffect="lift"
                    spotlightTone="adaptive"
                    spotlightSize={280}
                    className="group rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 hover:shadow-[0_18px_40px_rgba(31,63,172,0.14)] h-full"
                    contentClassName="relative z-10 h-full"
                  >
                    <Link
                      to={`/public/projects/${media.projectPublicId}`}
                      className="flex flex-col h-full"
                    >
                      <div className="h-48 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={media.contentUrl}
                          alt={media.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-500"
                        />
                      </div>
                      <div className="p-4 space-y-2 flex-1 flex flex-col">
                        <p className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 truncate">
                          {media.projectTitle}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                          {media.title}
                        </p>
                        <div className="pt-1 mt-auto">
                          <MediaProvenanceBadge
                            mediaType={media.mediaType}
                            demonstration={media.demonstration}
                          />
                        </div>
                      </div>
                    </Link>
                  </LiquidSpotlightCard>
                </MotionStaggerCard>
              ))}
            </MotionStaggerGrid>
          </section>
        </MotionRevealSection>
      )}

      {/* 7. Citizen Connect Footer CTA */}
      <MotionRevealSection>
        <LiquidSpotlightCard
          hoverEffect="glow-only"
          spotlightTone="adaptive"
          spotlightSize={520}
          className="rounded-3xl liquid-glass-panel scroll-mt-24"
          contentClassName="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
        >
          <section id="citizen-connect" className="w-full flex flex-col md:flex-row md:items-center justify-between gap-6 scroll-mt-24">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1F3FAC] dark:text-blue-400">
                <MessageSquarePlus className="w-4 h-4" />
                <span>Citizen Connect & Public Transparency</span>
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
                Your City. Your Voice.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Every published project separates approved milestone verification from illustrative visualizations so residents see clear facts alongside future corridor designs.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/public/projects"
                className="px-5 py-3 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] hover:-translate-y-0.5 hover:shadow-md transition-all"
              >
                Browse All Projects
              </Link>
              <Link
                to="/login"
                className="px-5 py-3 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-md transition-all"
              >
                Official Team Login
              </Link>
            </div>
          </section>
        </LiquidSpotlightCard>
      </MotionRevealSection>
    </div>
  );
};
