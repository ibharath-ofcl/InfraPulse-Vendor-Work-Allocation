import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, RefreshCw } from 'lucide-react';
import { publicVisionService } from '../../services/publicVisionService';
import { PublicProjectDetail } from '../../types/publicVision';
import { InteractiveInfra3DViewer } from '../../components/publicvision/InteractiveInfra3DViewer';
import { LiquidSpotlightCard, MotionRevealSection } from '../../components/common/MotionPrimitives';
import {
  PublicStatusBadge,
  formatPublicCategory,
  formatSafeDate,
} from '../../components/publicvision/PublicVisionBadges';

export const PublicProject3DPage: React.FC = () => {
  const { publicId } = useParams<{ publicId: string }>();
  const [detail, setDetail] = useState<PublicProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!publicId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await publicVisionService.getProjectDetail(publicId);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load 3D project workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [publicId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-3xl bg-white/60 dark:bg-slate-900/60" />
        <div className="h-[540px] rounded-3xl bg-white/60 dark:bg-slate-900/60" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="rounded-3xl liquid-glass-panel p-8 text-center space-y-4 max-w-xl mx-auto">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          3D Explorer Unavailable
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{error}</p>
        <div className="flex justify-center gap-3">
          <Link
            to="/public/projects"
            className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Back to Directory
          </Link>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <LiquidSpotlightCard
        hoverEffect="glow-only"
        spotlightTone="adaptive"
        spotlightSize={520}
        className="rounded-3xl liquid-glass-panel"
        contentClassName="relative z-10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              to={`/public/projects/${detail.publicId}`}
              className="inline-flex items-center gap-1.5 font-semibold text-[#1F3FAC] dark:text-blue-400 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Project Details</span>
            </Link>
            <span className="text-slate-400">/</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {detail.publicId}
            </span>
            <PublicStatusBadge status={detail.status} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            {detail.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-4">
            <span>{formatPublicCategory(detail.category)}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {detail.cityLocality} ({detail.primaryPincode})
              </span>
            </span>
            <span>Target Completion: {formatSafeDate(detail.targetCompletionDate)}</span>
          </p>
        </div>

        <Link
          to={`/public/projects/${detail.publicId}`}
          className="px-4 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold hover:bg-[#2563EB] hover:-translate-y-0.5 hover:shadow-md transition-all"
        >
          View Photos, Map & Timeline
        </Link>
      </LiquidSpotlightCard>

      <MotionRevealSection>
        <InteractiveInfra3DViewer
          projectPublicId={detail.publicId}
          projectTitle={detail.title}
          category={detail.category}
          status={detail.status}
          progressPercent={detail.progress.overallProgressPercent}
          measurementBasis={detail.progress.measurementBasis}
          heightClass="h-[520px] sm:h-[600px]"
        />
      </MotionRevealSection>
    </div>
  );
};
