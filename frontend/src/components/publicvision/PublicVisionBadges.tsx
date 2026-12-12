import React from 'react';
import { Link } from 'react-router-dom';
import { Box, Calendar, Layers, MapPin, ShieldCheck } from 'lucide-react';
import {
  LiquidSpotlightCard,
  MotionProgressFill,
} from '../common/MotionPrimitives';
import {
  PublicMediaType,
  PublicProjectCard as PublicProjectCardModel,
  PublicProjectStatus,
  PublicPublicationStatus,
} from '../../types/publicVision';

export const formatPublicStatus = (status: PublicProjectStatus | string): string => {
  switch (status) {
    case 'NOT_STARTED':
      return 'Not started';
    case 'PLANNED':
      return 'Planned';
    case 'IN_PROGRESS':
      return 'In progress';
    case 'AWAITING_INSPECTION':
      return 'Awaiting inspection';
    case 'APPROVED':
      return 'Approved';
    case 'COMPLETED':
      return 'Completed';
    case 'ON_HOLD':
      return 'On hold';
    case 'DELAYED':
      return 'Delayed';
    default:
      return status.replace(/_/g, ' ').toLowerCase();
  }
};

export const formatPublicCategory = (category: string): string => {
  return category
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

export const formatMediaTypeLabel = (mediaType: PublicMediaType): string => {
  switch (mediaType) {
    case 'ACTUAL_SITE_PHOTO':
      return 'Actual site photograph';
    case 'AI_GENERATED_VISUALIZATION':
      return 'AI illustrative visualization';
    case 'APPROVED_ENGINEERING_RENDER':
      return 'Approved engineering render';
    case 'APPROVED_3D_MODEL':
      return 'Approved 3D model';
    case 'ILLUSTRATIVE_DIAGRAM':
      return 'Illustrative diagram';
    default:
      return 'Project visual';
  }
};

export const formatSafeDate = (value: string | null | undefined): string => {
  if (!value) return 'Pending schedule';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const PublicStatusBadge: React.FC<{
  status: PublicProjectStatus | string;
  solidOverlay?: boolean;
}> = ({ status, solidOverlay = false }) => {
  const palette: Record<string, string> = solidOverlay
    ? {
        IN_PROGRESS: 'bg-white/95 dark:bg-slate-950/90 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/40 shadow-sm',
        COMPLETED: 'bg-white/95 dark:bg-slate-950/90 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40 shadow-sm',
        APPROVED: 'bg-white/95 dark:bg-slate-950/90 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40 shadow-sm',
        AWAITING_INSPECTION: 'bg-white/95 dark:bg-slate-950/90 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/40 shadow-sm',
        DELAYED: 'bg-white/95 dark:bg-slate-950/90 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/40 shadow-sm',
        ON_HOLD: 'bg-white/95 dark:bg-slate-950/90 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/40 shadow-sm',
        PLANNED: 'bg-white/95 dark:bg-slate-950/90 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/20 shadow-sm',
        NOT_STARTED: 'bg-white/95 dark:bg-slate-950/90 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/20 shadow-sm',
      }
    : {
        IN_PROGRESS: 'bg-blue-500/12 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border-blue-500/25',
        COMPLETED: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/25',
        APPROVED: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/25',
        AWAITING_INSPECTION: 'bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300 border-sky-500/25',
        DELAYED: 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 border-rose-500/25',
        ON_HOLD: 'bg-amber-500/12 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/25',
        PLANNED: 'bg-slate-500/12 text-slate-700 dark:bg-slate-500/25 dark:text-slate-300 border-slate-400/25',
        NOT_STARTED: 'bg-slate-500/12 text-slate-700 dark:bg-slate-500/25 dark:text-slate-300 border-slate-400/25',
      };
  const cls = palette[status] ?? palette.PLANNED;
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border backdrop-blur-md ${cls}`}>
      {formatPublicStatus(status)}
    </span>
  );
};

export const PublicationWorkflowBadge: React.FC<{ status: PublicPublicationStatus }> = ({ status }) => {
  const palette: Record<PublicPublicationStatus, string> = {
    DRAFT: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700',
    PENDING_REVIEW: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 border-amber-300 dark:border-amber-700',
    APPROVED: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200 border-blue-300 dark:border-blue-700',
    PUBLISHED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700',
    UNPUBLISHED: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200 border-orange-300 dark:border-orange-700',
    ARCHIVED: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-300 dark:border-slate-700',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${palette[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const MediaProvenanceBadge: React.FC<{
  mediaType: PublicMediaType;
  demonstration?: boolean;
}> = ({ mediaType, demonstration }) => {
  const isPhoto = mediaType === 'ACTUAL_SITE_PHOTO';
  const cls = isPhoto
    ? 'bg-emerald-600/90 text-white'
    : 'bg-slate-900/80 dark:bg-slate-950/85 text-white';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold backdrop-blur-md ${cls}`}>
        <ShieldCheck className="w-3 h-3 shrink-0" />
        <span>{formatMediaTypeLabel(mediaType)}</span>
      </span>
      {demonstration && (
        <span className="inline-flex items-center px-2 py-1 rounded-md text-[11px] font-medium bg-amber-500/90 text-slate-950">
          Demonstration Data
        </span>
      )}
    </div>
  );
};

export const PublicProjectCard: React.FC<{ project: PublicProjectCardModel }> = ({ project }) => {
  const hasProgress = project.publishedProgressPercent !== null && project.publishedProgressPercent !== undefined;

  const progressPercent = hasProgress
    ? Math.min(100, Math.max(project.publishedProgressPercent! > 0 ? 5 : 0, project.publishedProgressPercent!))
    : 0;

  return (
    <LiquidSpotlightCard
      hoverEffect="lift"
      spotlightTone="adaptive"
      spotlightSize={340}
      className="group rounded-3xl bg-white/85 dark:bg-slate-900/80 border border-white/85 dark:border-white/12 hover:border-[#1F3FAC]/35 dark:hover:border-blue-400/35 shadow-[0_14px_36px_rgba(15,23,42,0.08)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.42)] hover:shadow-[0_22px_48px_rgba(31,63,172,0.16)] backdrop-blur-xl h-full"
      contentClassName="relative z-10 h-full flex flex-col"
    >
      <article className="h-full flex flex-col">
      {/* Unobstructed full-bleed project visual */}
      <Link to={`/public/projects/${project.publicId}`} className="relative h-56 sm:h-60 bg-slate-100 dark:bg-slate-800 overflow-hidden block">
        {project.heroImageUrl ? (
          <img
            src={project.heroImageUrl}
            alt={project.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 gap-2">
            <Layers className="w-9 h-9" />
            <span className="text-xs font-medium">Awaiting corridor visual</span>
          </div>
        )}
        <div className="absolute top-3.5 right-3.5">
          <PublicStatusBadge status={project.status} solidOverlay />
        </div>
      </Link>

      <div className="p-5 sm:p-6 flex-1 flex flex-col gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-[#1F3FAC] dark:text-blue-400">
              {formatPublicCategory(project.category)}
            </span>
            <span className="inline-flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>
                {project.cityLocality || 'India'}
                {project.primaryPincode ? `, ${project.primaryPincode}` : ''}
              </span>
            </span>
          </div>

          <h3 className="text-lg font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
            <Link to={`/public/projects/${project.publicId}`} className="hover:text-[#1F3FAC] dark:hover:text-blue-400 transition-colors">
              {project.title}
            </Link>
          </h3>

          {project.summary && (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
              {project.summary}
            </p>
          )}
        </div>

        {/* Visual Progress Meter */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-slate-600 dark:text-slate-300 font-medium">Construction Progress</span>
            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
              {hasProgress ? `${project.publishedProgressPercent!.toFixed(1)}%` : 'In preparation'}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200/85 dark:bg-slate-800 overflow-hidden">
            <MotionProgressFill
              percent={progressPercent}
              className={
                project.status === 'COMPLETED'
                  ? 'bg-emerald-500'
                  : project.status === 'DELAYED'
                  ? 'bg-rose-500'
                  : 'bg-[#1F3FAC] dark:bg-blue-500'
              }
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
            {project.progressBasisLabel}
          </p>
        </div>

        {/* Clean Provenance & Timeline Strip */}
        <div className="pt-2.5 border-t border-slate-200/75 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Target {formatSafeDate(project.targetCompletionDate)}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {project.publicId}
            </span>
          </div>

          {project.heroImageMediaType && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
                <span>{formatMediaTypeLabel(project.heroImageMediaType)}</span>
              </span>
              {project.demonstration && (
                <span className="font-medium text-amber-700 dark:text-amber-300">
                  Demonstration Data
                </span>
              )}
            </div>
          )}
        </div>

        <div className="pt-1 mt-auto grid grid-cols-2 gap-2.5">
          <Link
            to={`/public/projects/${project.publicId}`}
            className="text-center py-2.5 px-3 rounded-xl bg-[#1F3FAC] hover:bg-[#2563EB] text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm"
          >
            View Project
          </Link>
          <Link
            to={`/public/projects/${project.publicId}/3d`}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/95 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Box className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
            <span>Explore 3D</span>
          </Link>
        </div>
      </div>
      </article>
    </LiquidSpotlightCard>
  );
};
