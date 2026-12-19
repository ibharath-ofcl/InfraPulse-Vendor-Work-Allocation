import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import {
  Box,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { publicVisionService } from '../../services/publicVisionService';
import {
  PublicMapZone,
  PublicMediaItem,
  PublicMediaType,
  PublicMilestone,
  PublicModelSummary,
  PublicProjectDetail,
  PublicTimelineEvent,
} from '../../types/publicVision';
import {
  MediaProvenanceBadge,
  PublicStatusBadge,
  formatPublicCategory,
  formatSafeDate,
} from '../../components/publicvision/PublicVisionBadges';
import { InteractiveInfra3DViewer } from '../../components/publicvision/InteractiveInfra3DViewer';
import { MapZoneData, WorkZoneMap } from '../../components/maps/WorkZoneMap';
import {
  APPLE_SPRING,
  AnimatedModalShell,
  AnimatedNumber,
  LiquidSpotlightCard,
  MotionProgressFill,
  MotionRevealSection,
  MotionStaggerCard,
  MotionStaggerGrid,
} from '../../components/common/MotionPrimitives';

const MEDIA_FILTERS: Array<{ id: 'ALL' | PublicMediaType; label: string }> = [
  { id: 'ALL', label: 'All visuals' },
  { id: 'ACTUAL_SITE_PHOTO', label: 'Actual site photos' },
  { id: 'APPROVED_ENGINEERING_RENDER', label: 'Engineering renders' },
  { id: 'AI_GENERATED_VISUALIZATION', label: 'AI concepts' },
  { id: 'ILLUSTRATIVE_DIAGRAM', label: 'Diagrams' },
];

export const PublicProjectDetailPage: React.FC = () => {
  const { publicId } = useParams<{ publicId: string }>();

  const [detail, setDetail] = useState<PublicProjectDetail | null>(null);
  const [milestones, setMilestones] = useState<PublicMilestone[]>([]);
  const [timeline, setTimeline] = useState<PublicTimelineEvent[]>([]);
  const [media, setMedia] = useState<PublicMediaItem[]>([]);
  const [models, setModels] = useState<PublicModelSummary[]>([]);
  const [zones, setZones] = useState<PublicMapZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mediaFilter, setMediaFilter] = useState<'ALL' | PublicMediaType>('ALL');
  const [lightboxItem, setLightboxItem] = useState<PublicMediaItem | null>(null);

  const loadProjectData = useCallback(async () => {
    if (!publicId) return;
    try {
      setLoading(true);
      setNotFound(false);
      setError(null);

      const proj = await publicVisionService.getProjectDetail(publicId);
      setDetail(proj);

      const [msRes, tlRes, medRes, modRes, mapRes] = await Promise.all([
        publicVisionService.getProjectMilestones(publicId),
        publicVisionService.getProjectTimeline(publicId),
        publicVisionService.getProjectMedia(publicId),
        publicVisionService.getProjectModels(publicId),
        publicVisionService.getProjectMapZones(publicId),
      ]);
      setMilestones(msRes);
      setTimeline(tlRes);
      setMedia(medRes);
      setModels(modRes);
      setZones(mapRes);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404 || status === 400) {
        setNotFound(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load published project details.');
      }
    } finally {
      setLoading(false);
    }
  }, [publicId]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem]);

  const filteredMedia = useMemo(() => {
    if (mediaFilter === 'ALL') return media;
    return media.filter((m) => m.mediaType === mediaFilter);
  }, [media, mediaFilter]);

  const mapZones: MapZoneData[] = useMemo(
    () =>
      zones.map((z) => ({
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
      })),
    [zones]
  );

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-56 rounded-3xl bg-white/60 dark:bg-slate-900/60" />
        <div className="h-44 rounded-3xl bg-white/60 dark:bg-slate-900/60" />
        <div className="h-72 rounded-3xl bg-white/60 dark:bg-slate-900/60" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="rounded-3xl liquid-glass-panel p-10 text-center space-y-4 max-w-2xl mx-auto my-8">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
          Published Project Not Found
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This public project reference is either unavailable, archived, or has not yet been approved for citizen publication.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            to="/public/projects"
            className="px-5 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] transition-colors"
          >
            Back to Project Directory
          </Link>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="rounded-3xl liquid-glass-panel p-8 text-center space-y-4 max-w-2xl mx-auto my-8">
        <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">
          {error || 'Unable to load project disclosure'}
        </p>
        <button
          type="button"
          onClick={loadProjectData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const { progress } = detail;

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <Link to="/public" className="hover:underline font-medium">
            Public Vision
          </Link>
          <span>/</span>
          <Link to="/public/projects" className="hover:underline font-medium">
            Projects
          </Link>
          <span>/</span>
          <span className="font-mono font-semibold text-slate-900 dark:text-white">{detail.publicId}</span>
        </div>
        {detail.demonstration && (
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-semibold">
            Demonstration Data Notice
          </span>
        )}
      </div>

      {/* 1. Project Overview & Lead Visual */}
      <LiquidSpotlightCard
        hoverEffect="glow-only"
        spotlightTone="adaptive"
        spotlightSize={560}
        className="rounded-3xl liquid-glass-panel"
        contentClassName="relative z-10 p-6 sm:p-8 space-y-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-white/90 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700">
                  {detail.publicId}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-[#1F3FAC] dark:text-blue-400">
                  {formatPublicCategory(detail.category)}
                </span>
                <PublicStatusBadge status={detail.status} />
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-slate-900 dark:text-white leading-tight">
                {detail.title}
              </h1>
              {detail.summary && (
                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
                  {detail.summary}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to={`/public/projects/${detail.publicId}/3d`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] hover:-translate-y-0.5 hover:shadow-md transition-all shadow-sm"
              >
                <Box className="w-4 h-4" />
                <span>Full-Screen 3D Explorer</span>
              </Link>
              <a
                href="#corridor-3d-explorer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-sm transition-all"
              >
                <span>Jump to 3D Layers</span>
              </a>
              <a
                href="#project-corridor-map"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 hover:-translate-y-0.5 hover:shadow-sm transition-all"
              >
                <MapPin className="w-4 h-4" />
                <span>View Zone Map</span>
              </a>
            </div>
          </div>

          {/* Unobstructed Lead Corridor Visual with 3D Optical Tilt */}
          <div className="lg:col-span-5">
            {media.length > 0 ? (
              <LiquidSpotlightCard
                hoverEffect="tilt"
                spotlightTone="cobalt"
                spotlightSize={360}
                className="group w-full h-64 sm:h-72 lg:h-full min-h-[250px] rounded-2xl bg-slate-200 dark:bg-slate-900 border border-white/75 dark:border-white/15 shadow-md hover:shadow-[0_22px_48px_rgba(6,16,52,0.4)]"
                contentClassName="relative z-10 w-full h-full"
              >
                <button
                  type="button"
                  onClick={() => setLightboxItem(media[0])}
                  className="relative w-full h-full overflow-hidden rounded-2xl block text-left"
                >
                  <img
                    src={media[0].contentUrl}
                    alt={media[0].title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent flex items-center justify-between gap-2 text-xs text-white">
                    <span className="font-medium truncate">{media[0].title}</span>
                    <span className="px-2 py-0.5 rounded bg-white/20 group-hover:bg-white/30 backdrop-blur-sm shrink-0 transition-colors">
                      Click to enlarge
                    </span>
                  </div>
                </button>
              </LiquidSpotlightCard>
            ) : (
              <div className="w-full h-64 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-center text-sm text-slate-500">
                Visual gallery updating
              </div>
            )}
          </div>
        </div>

        <MotionStaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200/70 dark:border-slate-800">
          <MotionStaggerCard interactive={false}>
            <LiquidSpotlightCard
              hoverEffect="lift"
              spotlightTone="adaptive"
              spotlightSize={220}
              className="group p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 h-full"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 group-hover:text-[#1F3FAC] dark:group-hover:text-blue-400 transition-colors" />
                <span>Public Authority</span>
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                {detail.publicAuthority || 'Disclosed Infrastructure Desk'}
              </p>
            </LiquidSpotlightCard>
          </MotionStaggerCard>
          <MotionStaggerCard interactive={false}>
            <LiquidSpotlightCard
              hoverEffect="lift"
              spotlightTone="adaptive"
              spotlightSize={220}
              className="group p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 h-full"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 group-hover:text-[#1F3FAC] dark:group-hover:text-blue-400 transition-colors" />
                <span>Corridor Location</span>
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                {[detail.cityLocality, detail.state].filter(Boolean).join(', ')}
                {detail.primaryPincode ? ` (${detail.primaryPincode})` : ''}
              </p>
            </LiquidSpotlightCard>
          </MotionStaggerCard>
          <MotionStaggerCard interactive={false}>
            <LiquidSpotlightCard
              hoverEffect="lift"
              spotlightTone="adaptive"
              spotlightSize={220}
              className="group p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 h-full"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 group-hover:text-[#1F3FAC] dark:group-hover:text-blue-400 transition-colors" />
                <span>Schedule Window</span>
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                {formatSafeDate(detail.startDate)} to {formatSafeDate(detail.targetCompletionDate)}
              </p>
            </LiquidSpotlightCard>
          </MotionStaggerCard>
          <MotionStaggerCard interactive={false}>
            <LiquidSpotlightCard
              hoverEffect="lift"
              spotlightTone="adaptive"
              spotlightSize={220}
              className="group p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 h-full"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 group-hover:text-[#1F3FAC] dark:group-hover:text-blue-400 transition-colors" />
                <span>Latest Published Update</span>
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                {formatSafeDate(detail.lastVerifiedUpdate)}
              </p>
            </LiquidSpotlightCard>
          </MotionStaggerCard>
        </MotionStaggerGrid>
      </LiquidSpotlightCard>

      {/* Embedded Interactive 3D Construction Demonstration */}
      <MotionRevealSection>
        <section id="corridor-3d-explorer" className="space-y-3 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
                Interactive 3D Construction View
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                Explore subterranean utilities, protective encasements, and road surface layers step by step
              </p>
            </div>
            <Link
              to={`/public/projects/${detail.publicId}/3d`}
              className="text-sm font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline"
            >
              Open Dedicated Full-Screen 3D Page
            </Link>
          </div>

          <InteractiveInfra3DViewer
            projectPublicId={detail.publicId}
            projectTitle={detail.title}
            category={detail.category}
            status={detail.status}
            progressPercent={progress.overallProgressPercent}
            measurementBasis={progress.measurementBasis}
            heightClass="h-[380px] sm:h-[450px]"
          />
        </section>
      </MotionRevealSection>

      {/* 2. Project Progress & Verified Milestones */}
      <MotionRevealSection>
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <LiquidSpotlightCard
            hoverEffect="glow-only"
            spotlightTone="adaptive"
            spotlightSize={420}
            className="lg:col-span-5 rounded-3xl liquid-glass-panel"
            contentClassName="relative z-10 p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Verified Public Progress
            </h2>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Published Completion
                </span>
                <span className="text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
                  {progress.progressAvailable && progress.overallProgressPercent !== null
                    ? `${progress.overallProgressPercent.toFixed(1)}%`
                    : 'Pending disclosure'}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <MotionProgressFill
                  percent={
                    progress.progressAvailable && progress.overallProgressPercent !== null
                      ? Math.min(100, Math.max(4, progress.overallProgressPercent))
                      : 0
                  }
                  className="bg-[#1F3FAC] dark:bg-blue-500"
                />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{progress.measurementBasis}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <LiquidSpotlightCard
                hoverEffect="soft"
                spotlightTone="emerald"
                spotlightSize={180}
                className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 hover:border-emerald-500/45"
              >
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300">Completed Milestones</p>
                <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  <AnimatedNumber value={progress.completedMilestones} />
                </p>
              </LiquidSpotlightCard>
              <LiquidSpotlightCard
                hoverEffect="soft"
                spotlightTone="adaptive"
                spotlightSize={180}
                className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 hover:border-blue-500/45"
              >
                <p className="text-[11px] text-blue-800 dark:text-blue-300">Active / Review</p>
                <p className="text-lg font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                  <AnimatedNumber value={progress.inProgressMilestones} />
                </p>
              </LiquidSpotlightCard>
              <LiquidSpotlightCard
                hoverEffect="soft"
                spotlightTone="neutral"
                spotlightSize={180}
                className="p-3 rounded-xl bg-slate-500/10 border border-slate-500/20 hover:border-slate-400/50"
              >
                <p className="text-[11px] text-slate-700 dark:text-slate-300">Upcoming</p>
                <p className="text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  <AnimatedNumber value={progress.upcomingMilestones} />
                </p>
              </LiquidSpotlightCard>
              <LiquidSpotlightCard
                hoverEffect="soft"
                spotlightTone="amber"
                spotlightSize={180}
                className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:border-rose-500/45"
              >
                <p className="text-[11px] text-rose-800 dark:text-rose-300">Delayed</p>
                <p className="text-lg font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                  <AnimatedNumber value={progress.delayedMilestones} />
                </p>
              </LiquidSpotlightCard>
            </div>

            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <p className="flex items-center justify-between">
                <span>Last quality inspection update</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {progress.lastInspectionUpdateAt
                    ? formatSafeDate(progress.lastInspectionUpdateAt)
                    : 'None recorded publicly'}
                </span>
              </p>
              {detail.progressDisclosureNote && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  {detail.progressDisclosureNote}
                </p>
              )}
            </div>
          </LiquidSpotlightCard>

          {/* Disclosed Milestones */}
          <LiquidSpotlightCard
            hoverEffect="glow-only"
            spotlightTone="adaptive"
            spotlightSize={460}
            className="lg:col-span-7 rounded-3xl liquid-glass-panel"
            contentClassName="relative z-10 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Published Milestones ({milestones.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Financial figures excluded unless approved
              </span>
            </div>

            {milestones.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white/75 dark:bg-slate-900/60 text-center space-y-2">
                <FileCheck2 className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  No milestones have been marked for public disclosure yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Authorized Project Managers release sanitized milestone progress after verification.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1 custom-scrollbar">
                {milestones.map((m) => (
                  <motion.div
                    key={m.milestoneReference}
                    whileHover={{ x: 4, y: -1 }}
                    transition={APPLE_SPRING}
                    className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 hover:shadow-sm flex flex-wrap items-start justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1 max-w-lg">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#1F3FAC] dark:text-blue-400">
                          {m.milestoneReference}
                        </span>
                        <PublicStatusBadge status={m.publicStatus} />
                        {m.delayed && (
                          <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                            Past target date
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {m.title}
                      </h3>
                      {m.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">{m.description}</p>
                      )}
                    </div>
                    <div className="text-right text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                      <p>Target: {formatSafeDate(m.plannedEndDate)}</p>
                      {m.actualCompletionDate && (
                        <p className="text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                          Completed: {formatSafeDate(m.actualCompletionDate)}
                        </p>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </LiquidSpotlightCard>
        </section>
      </MotionRevealSection>

      {/* 3. Public Media Gallery with Provenance Labels */}
      <MotionRevealSection>
        <section className="rounded-3xl liquid-glass-panel p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                Project Visuals & Verified Evidence
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Actual site photography and illustrative renders are clearly separated and labeled
              </p>
            </div>
            <LayoutGroup id="public-detail-media-filters">
              <div className="liquid-glass-capsule rounded-full p-1 inline-flex flex-wrap gap-1 max-w-full">
                {MEDIA_FILTERS.map((f) => {
                  const active = mediaFilter === f.id;
                  return (
                    <motion.button
                      key={f.id}
                      type="button"
                      onClick={() => setMediaFilter(f.id)}
                      whileHover={active ? undefined : { y: -1.5 }}
                      whileTap={{ scale: 0.97 }}
                      transition={APPLE_SPRING}
                      className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-white'
                          : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="public-detail-media-pill"
                          transition={APPLE_SPRING}
                          className="absolute inset-0 rounded-full bg-[#1F3FAC] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_10px_rgba(31,63,172,0.3)] z-0"
                        />
                      )}
                      <span className="relative z-10">{f.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>

          {filteredMedia.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white/75 dark:bg-slate-900/60 text-center text-xs text-slate-600 dark:text-slate-300">
              No approved visuals match this category yet.
            </div>
          ) : (
            <MotionStaggerGrid
              key={mediaFilter}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
            >
              {filteredMedia.map((item) => (
                <MotionStaggerCard key={item.mediaCode} interactive={false}>
                  <LiquidSpotlightCard
                    hoverEffect="lift"
                    spotlightTone="adaptive"
                    spotlightSize={300}
                    className="group rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 hover:shadow-[0_18px_36px_rgba(31,63,172,0.14)] h-full"
                    contentClassName="relative z-10 h-full"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxItem(item)}
                      className="w-full text-left flex flex-col h-full"
                    >
                      <div className="h-56 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={item.contentUrl}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-4 sm:p-5 space-y-2.5 flex-1 flex flex-col">
                        <MediaProvenanceBadge
                          mediaType={item.mediaType}
                          demonstration={item.demonstration}
                        />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        {item.caption && (
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                            {item.caption}
                          </p>
                        )}
                        <p className="text-xs font-medium text-amber-800 dark:text-amber-300 pt-1 mt-auto">
                          {item.disclosureText}
                        </p>
                      </div>
                    </button>
                  </LiquidSpotlightCard>
                </MotionStaggerCard>
              ))}
            </MotionStaggerGrid>
          )}
        </section>
      </MotionRevealSection>

      {/* 4. Project Timeline & Corridor Map */}
      <MotionRevealSection>
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-3xl liquid-glass-panel p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Public Project Timeline
            </h2>
            {timeline.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 py-4">
                No public timeline events recorded yet.
              </p>
            ) : (
              <ol className="space-y-4 border-l-2 border-[#1F3FAC]/30 dark:border-blue-500/30 pl-4 ml-1">
                {timeline.map((ev) => (
                  <li key={ev.eventId} className="space-y-1 hover:translate-x-1 transition-transform duration-200">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#1F3FAC] dark:text-blue-400">
                        {ev.eventType.replace(/_/g, ' ')}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {formatSafeDate(ev.eventDate)}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{ev.title}</h3>
                    {ev.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{ev.description}</p>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Source: {ev.sourceLabel}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div id="project-corridor-map" className="lg:col-span-7 rounded-3xl liquid-glass-panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Corridor Work-Zone Map ({zones.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">Public GIS Boundaries</span>
            </div>
            {mapZones.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white/75 dark:bg-slate-900/60 text-center text-xs text-slate-600 dark:text-slate-300">
                No mappable coordinates have been published for this corridor.
              </div>
            ) : (
              <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700">
                <WorkZoneMap zones={mapZones} height="340px" />
              </div>
            )}
          </div>
        </section>
      </MotionRevealSection>

      {/* 5. Explore Further with Optical Spotlight Action Cards */}
      <MotionRevealSection>
        <section className="rounded-3xl liquid-glass-panel p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <LiquidSpotlightCard
            hoverEffect="lift"
            spotlightTone="cobalt"
            spotlightSize={280}
            className="group rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/40 dark:hover:border-blue-400/40 hover:shadow-md"
          >
            <Link
              to={`/public/projects/${detail.publicId}/3d`}
              className="p-5 space-y-2 block h-full"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Box className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 transition-transform duration-200 group-hover:scale-110" />
                <span>Full-Screen 3D Experience</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {models.length > 0
                  ? 'Open the dedicated 3D construction layer view with step-by-step staging and exploded layer inspection.'
                  : 'Launch the illustrative 3D construction demonstration to orbit trench depth, utilities, and road surface layers.'}
              </p>
            </Link>
          </LiquidSpotlightCard>

          <LiquidSpotlightCard
            hoverEffect="lift"
            spotlightTone="emerald"
            spotlightSize={280}
            className="group rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-400/45 dark:hover:border-emerald-400/40 hover:shadow-md"
          >
            <a
              href="#project-corridor-map"
              className="p-5 space-y-2 block h-full"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform duration-200 group-hover:scale-110" />
                <span>Verified Corridor Zone Map</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Review geofenced street boundaries, active work-zone pins, and milestone completion records.
              </p>
            </a>
          </LiquidSpotlightCard>

          <LiquidSpotlightCard
            hoverEffect="lift"
            spotlightTone="adaptive"
            spotlightSize={280}
            className="group rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/40 dark:hover:border-blue-400/40 hover:shadow-md"
          >
            <Link
              to="/public/projects"
              className="p-5 space-y-2 block h-full"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <MessageSquarePlus className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 transition-transform duration-200 group-hover:scale-110" />
                <span>Compare Other City Corridors</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Browse all published infrastructure initiatives across India filtered by city, PIN code, and completion status.
              </p>
            </Link>
          </LiquidSpotlightCard>
        </section>
      </MotionRevealSection>

      {/* Lightbox Modal with Spring Scale Entrance */}
      <AnimatedModalShell
        open={Boolean(lightboxItem)}
        onClose={() => setLightboxItem(null)}
        ariaLabel={lightboxItem?.title || 'Project media lightbox'}
      >
        {lightboxItem && (
          <div className="w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {lightboxItem.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close visual preview"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={lightboxItem.contentUrl}
                alt={lightboxItem.title}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="p-5 space-y-2 text-xs">
              <MediaProvenanceBadge
                mediaType={lightboxItem.mediaType}
                demonstration={lightboxItem.demonstration}
              />
              {lightboxItem.caption && (
                <p className="text-slate-700 dark:text-slate-200 text-sm">{lightboxItem.caption}</p>
              )}
              <p className="text-amber-800 dark:text-amber-300 font-medium">
                {lightboxItem.disclosureText}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Source: {lightboxItem.sourceLabel} | Published {formatSafeDate(lightboxItem.publishedAt)}
              </p>
            </div>
          </div>
        )}
      </AnimatedModalShell>
    </div>
  );
};
