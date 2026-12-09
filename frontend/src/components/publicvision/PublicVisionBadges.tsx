import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Layers, MapPin, ShieldCheck } from 'lucide-react';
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

export const PublicStatusBadge: React.FC<{ status: PublicProjectStatus | string }> = ({ status }) => {
  const palette: Record<string, string> = {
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
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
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

  return (
    <article className="group rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-white/80 dark:border-white/12 shadow-[0_12px_32px_rgba(15,23,42,0.08)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.38)] backdrop-blur-xl overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(31,63,172,0.14)]">
      <div className="relative h-48 bg-slate-100 dark:bg-slate-800 overflow-hidden">
        {project.heroImageUrl ? (
          <img
            src={project.heroImageUrl}
            alt={project.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 gap-2">
            <Layers className="w-8 h-8" />
            <span className="text-xs font-medium">No published visual yet</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent pointer-events-none" />
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
          <span className="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-white/90 dark:bg-slate-950/85 text-slate-900 dark:text-slate-100 shadow-sm">
            {project.publicId}
          </span>
          <PublicStatusBadge status={project.status} />
        </div>
        {project.heroImageMediaType && (
          <div className="absolute bottom-2.5 left-3 right-3">
            <MediaProvenanceBadge
              mediaType={project.heroImageMediaType}
              demonstration={project.demonstration}
            />
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col gap-3.5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-[#1F3FAC] dark:text-blue-400">
              {formatPublicCategory(project.category)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {project.cityLocality || 'India'}
                {project.primaryPincode ? `, ${project.primaryPincode}` : ''}
              </span>
            </span>
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
            {project.title}
          </h3>
          {project.summary && (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
              {project.summary}
            </p>
          )}
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">Published Progress</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {hasProgress ? `${project.publishedProgressPercent!.toFixed(1)}%` : 'Pending disclosure'}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                project.status === 'COMPLETED'
                  ? 'bg-emerald-500'
                  : project.status === 'DELAYED'
                  ? 'bg-rose-500'
                  : 'bg-[#1F3FAC] dark:bg-blue-500'
              }`}
              style={{ width: `${hasProgress ? Math.min(100, Math.max(4, project.publishedProgressPercent!)) : 0}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{project.progressBasisLabel}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Started {formatSafeDate(project.startDate)}</span>
          </div>
          <div className="text-right">
            <span>Target {formatSafeDate(project.targetCompletionDate)}</span>
          </div>
        </div>

        <div className="pt-2 mt-auto flex flex-wrap items-center gap-2">
          <Link
            to={`/public/projects/${project.publicId}`}
            className="flex-1 text-center py-2 px-4 rounded-xl bg-[#1F3FAC] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors shadow-sm"
          >
            View project
          </Link>
          {project.hasApproved3dModel && (
            <Link
              to={`/public/projects/${project.publicId}/3d`}
              className="py-2 px-3 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Explore in 3D
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};
