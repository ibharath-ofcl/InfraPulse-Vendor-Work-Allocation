import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
      <section className="rounded-3xl liquid-glass-panel p-6 sm:p-8 space-y-6">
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] transition-colors shadow-sm"
              >
                <Box className="w-4 h-4" />
                <span>Full-Screen 3D Explorer</span>
              </Link>
              <a
                href="#corridor-3d-explorer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 transition-colors"
              >
                <span>Jump to 3D Layers</span>
              </a>
              <a
                href="#project-corridor-map"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 transition-colors"
              >
                <MapPin className="w-4 h-4" />
                <span>View Zone Map</span>
              </a>
            </div>
          </div>

          {/* Unobstructed Lead Corridor Visual */}
          <div className="lg:col-span-5">
            {media.length > 0 ? (
              <button
                type="button"
                onClick={() => setLightboxItem(media[0])}
                className="group relative w-full h-64 sm:h-72 lg:h-full min-h-[250px] rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-900 border border-white/75 dark:border-white/12 shadow-md block text-left"
              >
                <img
                  src={media[0].contentUrl}
                  alt={media[0].title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent flex items-center justify-between gap-2 text-xs text-white">
                  <span className="font-medium truncate">{media[0].title}</span>
                  <span className="px-2 py-0.5 rounded bg-white/20 backdrop-blur-sm shrink-0">Click to enlarge</span>
                </div>
              </button>
            ) : (
              <div className="w-full h-64 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-center text-sm text-slate-500">
                Visual gallery updating
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200/70 dark:border-slate-800">
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>Public Authority</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
              {detail.publicAuthority || 'Disclosed Infrastructure Desk'}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>Corridor Location</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
              {[detail.cityLocality, detail.state].filter(Boolean).join(', ')}
              {detail.primaryPincode ? ` (${detail.primaryPincode})` : ''}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Schedule Window</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
              {formatSafeDate(detail.startDate)} to {formatSafeDate(detail.targetCompletionDate)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Latest Published Update</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
              {formatSafeDate(detail.lastVerifiedUpdate)}
            </p>
          </div>
        </div>
      </section>

      {/* Embedded Interactive 3D Construction Demonstration */}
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

      {/* 2. Project Progress & Verified Milestones */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl liquid-glass-panel p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Verified Public Progress
          </h2>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Published Completion
              </span>
              <span className="text-xl font-semibold text-slate-900 dark:text-white">
                {progress.progressAvailable && progress.overallProgressPercent !== null
                  ? `${progress.overallProgressPercent.toFixed(1)}%`
                  : 'Pending disclosure'}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1F3FAC] dark:bg-blue-500 transition-all duration-500"
                style={{
                  width: `${
                    progress.progressAvailable && progress.overallProgressPercent !== null
                      ? Math.min(100, Math.max(4, progress.overallProgressPercent))
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{progress.measurementBasis}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300">Completed Milestones</p>
              <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                {progress.completedMilestones}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
              <p className="text-[11px] text-blue-800 dark:text-blue-300">Active / Review</p>
              <p className="text-lg font-semibold text-blue-700 dark:text-blue-300">
                {progress.inProgressMilestones}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-500/10 border border-slate-500/20">
              <p className="text-[11px] text-slate-700 dark:text-slate-300">Upcoming</p>
              <p className="text-lg font-semibold text-slate-900 dark:text-white">
                {progress.upcomingMilestones}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
              <p className="text-[11px] text-rose-800 dark:text-rose-300">Delayed</p>
              <p className="text-lg font-semibold text-rose-700 dark:text-rose-300">
                {progress.delayedMilestones}
              </p>
            </div>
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
        </div>

        {/* Disclosed Milestones */}
        <div className="lg:col-span-7 rounded-3xl liquid-glass-panel p-6 space-y-4">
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
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {milestones.map((m) => (
                <div
                  key={m.milestoneReference}
                  className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3"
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
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Public Media Gallery with Provenance Labels */}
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
          <div className="flex flex-wrap gap-1.5">
            {MEDIA_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMediaFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  mediaFilter === f.id
                    ? 'bg-[#1F3FAC] text-white'
                    : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredMedia.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white/75 dark:bg-slate-900/60 text-center text-xs text-slate-600 dark:text-slate-300">
            No approved visuals match this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMedia.map((item) => (
              <button
                key={item.mediaCode}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="group text-left rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 overflow-hidden hover:shadow-lg transition-all flex flex-col"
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
            ))}
          </div>
        )}
      </section>

      {/* 4. Project Timeline & Corridor Map */}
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
                <li key={ev.eventId} className="space-y-1">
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

      {/* 5. Explore Further */}
      <section className="rounded-3xl liquid-glass-panel p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to={`/public/projects/${detail.publicId}/3d`}
          className="p-5 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 space-y-2 hover:shadow-md transition-all block"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Box className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
            <span>Full-Screen 3D Experience</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {models.length > 0
              ? 'Open the dedicated 3D construction layer view with step-by-step staging and exploded layer inspection.'
              : 'Launch the illustrative 3D construction demonstration to orbit trench depth, utilities, and road surface layers.'}
          </p>
        </Link>

        <a
          href="#project-corridor-map"
          className="p-5 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 space-y-2 hover:shadow-md transition-all block"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Verified Corridor Zone Map</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Review geofenced street boundaries, active work-zone pins, and milestone completion records.
          </p>
        </a>

        <Link
          to="/public/projects"
          className="p-5 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 space-y-2 hover:shadow-md transition-all block"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <MessageSquarePlus className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
            <span>Compare Other City Corridors</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Browse all published infrastructure initiatives across India filtered by city, PIN code, and completion status.
          </p>
        </Link>
      </section>

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-w-4xl w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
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
        </div>
      )}
    </div>
  );
};
