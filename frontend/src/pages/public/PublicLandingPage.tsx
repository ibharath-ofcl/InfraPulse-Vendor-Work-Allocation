import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Box,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { publicVisionService } from '../../services/publicVisionService';
import { PublicOverviewResponse } from '../../types/publicVision';
import {
  MediaProvenanceBadge,
  PublicProjectCard,
  formatSafeDate,
} from '../../components/publicvision/PublicVisionBadges';
import { MapZoneData, WorkZoneMap } from '../../components/maps/WorkZoneMap';

export const PublicLandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<PublicOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | undefined>(undefined);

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
        <div className="h-64 rounded-3xl bg-white/60 dark:bg-slate-900/60" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, idx) => (
            <div key={idx} className="h-28 rounded-2xl bg-white/60 dark:bg-slate-900/60" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[...Array(3)].map((_, idx) => (
            <div key={idx} className="h-80 rounded-2xl bg-white/60 dark:bg-slate-900/60" />
          ))}
        </div>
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
    <div className="space-y-12">
      {/* 1. Hero Section */}
      <section className="rounded-3xl liquid-glass-panel p-6 sm:p-10 lg:p-12 overflow-hidden relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
              Building Tomorrow. Showing Every Step Today.
            </h1>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed max-w-2xl">
              Explore the infrastructure transforming your community. Discover project plans, follow verified construction milestones, experience future infrastructure in 3D, and help make your city better.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/public/projects"
                className="px-5 py-3 rounded-xl bg-[#1F3FAC] hover:bg-[#2563EB] text-white text-sm font-semibold transition-colors shadow-sm"
              >
                Explore Projects
              </Link>
              <a
                href="#public-map-preview"
                className="px-5 py-3 rounded-xl bg-white/85 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 transition-colors"
              >
                Interactive Project Map
              </a>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400" />
                <span>
                  {stats.lastVerifiedAt
                    ? `Latest published update on ${formatSafeDate(stats.lastVerifiedAt)}`
                    : 'Awaiting initial public publication'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Verified disclosure records only</span>
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-white/80 dark:border-white/12 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Published Public Metrics
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Verified DB Totals
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <p className="text-xs text-slate-600 dark:text-slate-300">Published Projects</p>
                  <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1">
                    {stats.totalPublishedProjects}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <p className="text-xs text-slate-600 dark:text-slate-300">Ongoing Corridors</p>
                  <p className="text-2xl font-semibold text-[#1F3FAC] dark:text-blue-400 mt-1">
                    {stats.ongoingProjects}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <p className="text-xs text-slate-600 dark:text-slate-300">Completed Projects</p>
                  <p className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                    {stats.completedProjects}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <p className="text-xs text-slate-600 dark:text-slate-300">Published Work Zones</p>
                  <p className="text-2xl font-semibold text-slate-900 dark:text-white mt-1">
                    {stats.publishedWorkZones}
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/40 flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  Verified Public Milestones
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {stats.verifiedMilestones}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Infrastructure Projects */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
              Featured Infrastructure Initiatives
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              High-priority civic corridors published for transparent milestone tracking
            </p>
          </div>
          <Link
            to="/public/projects"
            className="px-4 py-2 rounded-xl bg-white/85 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 transition-colors"
          >
            Browse full directory
          </Link>
        </div>

        {overview.featuredProjects.length === 0 ? (
          <div className="rounded-2xl liquid-glass-panel p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No Featured Public Projects Published Yet
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Once Administrators or Project Managers approve and publish projects to Public Vision, featured corridors appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {overview.featuredProjects.map((project) => (
              <PublicProjectCard key={project.publicId} project={project} />
            ))}
          </div>
        )}
      </section>

      {/* 3. Ongoing vs Completed Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl liquid-glass-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Ongoing Construction
            </h2>
            <Link
              to="/public/projects?phase=ONGOING"
              className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline"
            >
              Filter ongoing
            </Link>
          </div>
          {overview.ongoingProjects.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300 py-4">
              No ongoing public projects are currently listed.
            </p>
          ) : (
            <div className="space-y-3">
              {overview.ongoingProjects.map((item) => (
                <Link
                  key={item.publicId}
                  to={`/public/projects/${item.publicId}`}
                  className="block p-4 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-[#1F3FAC]/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {item.cityLocality || 'India'}
                        {item.primaryPincode ? ` PIN ${item.primaryPincode}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 shrink-0">
                      {item.publishedProgressPercent !== null
                        ? `${item.publishedProgressPercent.toFixed(0)}%`
                        : item.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl liquid-glass-panel p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Recently Completed Works
            </h2>
            <Link
              to="/public/projects?phase=COMPLETED"
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              View completed
            </Link>
          </div>
          {overview.completedProjects.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300 py-4">
              No completed projects are published in this directory view yet.
            </p>
          ) : (
            <div className="space-y-3">
              {overview.completedProjects.map((item) => (
                <Link
                  key={item.publicId}
                  to={`/public/projects/${item.publicId}`}
                  className="block p-4 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-500/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {item.cityLocality || 'India'} Target {formatSafeDate(item.targetCompletionDate)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Completed</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Interactive Project Map Preview */}
      <section id="public-map-preview" className="rounded-3xl liquid-glass-panel p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
              Published Corridor & Zone Map
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Select a published zone marker to inspect approved project location boundaries
            </p>
          </div>
          {selectedZone && (
            <button
              type="button"
              onClick={() => navigate(`/public/projects/${selectedZone.projectPublicId}`)}
              className="px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold hover:bg-[#2563EB] transition-colors"
            >
              Open {selectedZone.projectPublicId}
            </button>
          )}
        </div>

        {mapZones.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white/70 dark:bg-slate-900/60 text-center space-y-2">
            <MapPin className="w-7 h-7 mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No published work-zone coordinates available
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700">
              <WorkZoneMap
                zones={mapZones}
                selectedZoneId={selectedZoneId}
                onSelectZone={(z) => setSelectedZoneId(z.id)}
                onResetFilters={() => setSelectedZoneId(undefined)}
                height="380px"
              />
            </div>
            <div className="lg:col-span-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 p-4 flex flex-col justify-between gap-4">
              {selectedZone ? (
                <div className="space-y-3">
                  <span className="text-xs font-mono font-semibold text-[#1F3FAC] dark:text-blue-400">
                    {selectedZone.zoneCode}
                  </span>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {selectedZone.zoneName}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Project: {selectedZone.projectTitle}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Location: {selectedZone.locality || selectedZone.district}, PIN {selectedZone.pincode}
                  </p>
                  <Link
                    to={`/public/projects/${selectedZone.projectPublicId}`}
                    className="inline-block w-full text-center py-2.5 px-4 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold hover:bg-[#2563EB] transition-colors"
                  >
                    View Project Progress
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {mapZones.length} Active Public Zones Mapped
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Click any marker or boundary overlay on the map to inspect public location metadata and jump straight to the verified project record.
                  </p>
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800 pt-3">
                Public corridor view omits contractor rosters, live worker locations, and internal safety logs.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 5. Public Visualization & Photo Archive across All Projects */}
      <section className="rounded-3xl liquid-glass-panel p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
              Public Visualization & Photo Archive
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Corridor renders, cutaways, and engineering specifications across all published projects with source labels
            </p>
          </div>
          <Link
            to="/public/projects"
            className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline"
          >
            Inspect full gallery per project
          </Link>
        </div>

        {overview.previewMedia.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-white/70 dark:bg-slate-900/60">
            <Layers className="w-6 h-6 mx-auto text-slate-400 mb-2" />
            <p className="text-xs text-slate-600 dark:text-slate-300">
              No approved site photos or visualizations published yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {overview.previewMedia.slice(0, 8).map((media) => (
              <Link
                key={media.mediaCode}
                to={`/public/projects/${media.projectPublicId}`}
                className="group rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 overflow-hidden flex flex-col"
              >
                <div className="relative h-40 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={media.contentUrl}
                    alt={media.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute bottom-2 left-2 right-2">
                    <MediaProvenanceBadge
                      mediaType={media.mediaType}
                      demonstration={media.demonstration}
                    />
                  </div>
                </div>
                <div className="p-3.5 space-y-1 flex-1">
                  <p className="text-[11px] font-semibold text-[#1F3FAC] dark:text-blue-400 truncate">
                    {media.projectTitle}
                  </p>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                    {media.title}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                    {media.disclosureText}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 6. Featured 3D Infrastructure Experience & Citizen Connect */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl liquid-glass-panel p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#1F3FAC]/12 dark:bg-blue-500/20 flex items-center justify-center">
              <Box className="w-5 h-5 text-[#1F3FAC] dark:text-blue-400" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Interactive 3D Infrastructure Explorer
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {overview.hasApproved3dModels
                ? 'Approved 3D engineering models are available on eligible public project detail pages for interactive layer exploration.'
                : 'Projects onboarded with approved engineering BIM or glTF models display an Explore in 3D workspace. Full interactive WebGL exploration is scheduled in Module 3.'}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Supported Engineering Layers
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Multi-layer road wearing courses, sub-surface drainage conduits, bridge deck foundations, and cutaway inspection views once verified models are approved.
            </p>
          </div>
        </div>

        <div
          id="citizen-connect"
          className="lg:col-span-7 rounded-3xl liquid-glass-panel p-6 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F3FAC] dark:text-blue-400">
              <MessageSquarePlus className="w-4 h-4" />
              <span>Citizen Connect Roadmap</span>
            </div>
            <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
              Your City. Your Voice.
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Every published project separates approved milestone verification from unverified estimates. In Module 5, citizens will be able to submit geolocated pothole, barricade, or drainage reports directly from site QR notices with verified public tracking references.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/public/projects"
              className="px-5 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-sm font-semibold hover:bg-[#2563EB] transition-colors"
            >
              Inspect Public Projects
            </Link>
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-xl bg-white/85 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-sm font-semibold hover:bg-white dark:hover:bg-slate-700 transition-colors"
            >
              Official Team Login
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
