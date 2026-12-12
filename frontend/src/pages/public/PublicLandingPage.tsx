import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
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
      <section className="rounded-3xl liquid-glass-panel p-5 sm:p-8 lg:p-10 space-y-6">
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
                    className="rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/12 p-5 space-y-3.5 shadow-sm"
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
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${
                            activeShowcase.publishedProgressPercent !== null &&
                            activeShowcase.publishedProgressPercent !== undefined
                              ? Math.min(100, Math.max(activeShowcase.publishedProgressPercent > 0 ? 5 : 0, activeShowcase.publishedProgressPercent))
                              : 0
                          }%`,
                        }}
                        transition={{ duration: 0.45, ease: APPLE_EASE }}
                        className={`h-full rounded-full ${
                          activeShowcase.status === 'COMPLETED'
                            ? 'bg-emerald-500'
                            : activeShowcase.status === 'DELAYED'
                            ? 'bg-rose-500'
                            : 'bg-[#1F3FAC] dark:bg-blue-500'
                        }`}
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
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#interactive-3d"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1F3FAC] hover:bg-[#2563EB] text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  <Box className="w-4 h-4" />
                  <span>Explore 3D Construction</span>
                </a>
                <Link
                  to={`/public/projects/${activeShowcase.publicId}`}
                  className="px-5 py-3 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 transition-colors"
                >
                  Open Project Details
                </Link>
              </div>
            </div>

            {/* Right Dominant Corridor Visual Canvas with smooth crossfade */}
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
                  <Link
                    to={`/public/projects/${activeShowcase.publicId}`}
                    className="group relative flex-1 min-h-[300px] sm:min-h-[390px] lg:min-h-[430px] rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-900 border border-white/70 dark:border-white/10 shadow-md block"
                  >
                    {activeShowcase.heroImageUrl ? (
                      <img
                        src={activeShowcase.heroImageUrl}
                        alt={activeShowcase.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                        <Layers className="w-10 h-10" />
                        <span className="text-sm">No corridor visual uploaded yet</span>
                      </div>
                    )}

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
                  <button
                    key={proj.publicId}
                    type="button"
                    onClick={() => setActiveProjectId(proj.publicId)}
                    className={`group rounded-2xl p-2 text-left transition-all border flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-[#1F3FAC] text-white border-[#1F3FAC] shadow-md'
                        : 'bg-white/80 dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 border-slate-200/80 dark:border-white/10 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="h-12 w-full rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                      {proj.heroImageUrl ? (
                        <img
                          src={proj.heroImageUrl}
                          alt={proj.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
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
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 2. Glanceable Public Metrics Ribbon with animated count-up */}
      <MotionStaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MotionStaggerCard className="rounded-2xl liquid-glass-panel p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
              Published Projects
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              <AnimatedNumber value={stats.totalPublishedProjects} />
            </p>
          </div>
          <Layers className="w-8 h-8 text-[#1F3FAC] dark:text-blue-400 opacity-80 shrink-0" />
        </MotionStaggerCard>
        <MotionStaggerCard className="rounded-2xl liquid-glass-panel p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
              Active Corridors
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-[#1F3FAC] dark:text-blue-400 mt-1 tabular-nums">
              <AnimatedNumber value={stats.ongoingProjects} />
            </p>
          </div>
          <Clock className="w-8 h-8 text-[#1F3FAC] dark:text-blue-400 opacity-80 shrink-0" />
        </MotionStaggerCard>
        <MotionStaggerCard className="rounded-2xl liquid-glass-panel p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
              Completed Projects
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              <AnimatedNumber value={stats.completedProjects} />
            </p>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 opacity-80 shrink-0" />
        </MotionStaggerCard>
        <MotionStaggerCard className="rounded-2xl liquid-glass-panel p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
              Geo-Mapped Zones
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              <AnimatedNumber value={stats.publishedWorkZones} />
            </p>
          </div>
          <MapPin className="w-8 h-8 text-[#1F3FAC] dark:text-blue-400 opacity-80 shrink-0" />
        </MotionStaggerCard>
      </MotionStaggerGrid>

      {/* 3. Live Interactive 3D Construction Layers Explorer */}
      {activeShowcase && (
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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-sm font-semibold text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors"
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
      )}

      {/* 4. All Published Projects Visual Card Grid */}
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
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'ALL', label: `All (${allProjects.length})` },
                { id: 'ONGOING', label: `Ongoing (${overview.ongoingProjects.length})` },
                { id: 'COMPLETED', label: `Completed (${overview.completedProjects.length})` },
              ] as const
            ).map((tab) => {
              const active = showcaseFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setShowcaseFilter(tab.id)}
                  className={`relative px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                    active
                      ? 'text-white'
                      : 'bg-white/80 dark:bg-slate-900/75 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 hover:bg-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="public-corridor-filter-pill"
                      transition={APPLE_SPRING}
                      className="absolute inset-0 rounded-xl bg-[#1F3FAC] shadow-sm z-0"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredCorridors.length === 0 ? (
          <div className="rounded-3xl liquid-glass-panel p-10 text-center space-y-3">
            <Layers className="w-8 h-8 mx-auto text-slate-400" />
            <p className="text-base font-medium text-slate-800 dark:text-slate-200">
              No corridors match this filter right now.
            </p>
          </div>
        ) : (
          <MotionStaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCorridors.map((project) => (
              <MotionStaggerCard key={project.publicId} interactive={false}>
                <PublicProjectCard project={project} />
              </MotionStaggerCard>
            ))}
          </MotionStaggerGrid>
        )}
      </section>

      {/* 5. Interactive Project Map */}
      <section id="public-map-preview" className="rounded-3xl liquid-glass-panel p-6 sm:p-8 space-y-5 scroll-mt-24">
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
            <div className="lg:col-span-4 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/75 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
              {selectedZone ? (
                <div className="space-y-3">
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
                      className="w-full py-2.5 px-4 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] transition-colors"
                    >
                      Inspect Project Details
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/public/projects/${selectedZone.projectPublicId}/3d`)}
                      className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                    >
                      Explore Zone in 3D
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <MapPin className="w-6 h-6 text-[#1F3FAC] dark:text-blue-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Select any zone on the map
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Click any marker or boundary overlay to inspect its public status and jump into its 3D corridor view or project timeline.
                  </p>
                </div>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800 pt-3">
                Public corridor view omits contractor rosters, worker telemetry, and confidential security logs.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 6. Unobstructed Visual Gallery Strip */}
      {overview.previewMedia.length > 0 && (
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {overview.previewMedia.slice(0, 8).map((media) => (
              <Link
                key={media.mediaCode}
                to={`/public/projects/${media.projectPublicId}`}
                className="group rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 overflow-hidden flex flex-col hover:shadow-lg transition-all"
              >
                <div className="h-48 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={media.contentUrl}
                    alt={media.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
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
            ))}
          </div>
        </section>
      )}

      {/* 7. Citizen Connect Footer CTA */}
      <section
        id="citizen-connect"
        className="rounded-3xl liquid-glass-panel p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 scroll-mt-24"
      >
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
            className="px-5 py-3 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] transition-colors"
          >
            Browse All Projects
          </Link>
          <Link
            to="/login"
            className="px-5 py-3 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 transition-colors"
          >
            Official Team Login
          </Link>
        </div>
      </section>
    </div>
  );
};
