import React, { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Globe,
  Layers,
  MapPin,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { ProjectDetailResponse } from '../../types/project';
import { PublicPublicationConfig } from '../../types/publicVision';
import { WorkZoneItem } from '../../types/workZone';
import { buildProjectDemoStoryboard, getCategoryDemoProfile } from '../../utils/projectDemoCatalog';
import { InteractiveInfra3DViewer } from '../publicvision/InteractiveInfra3DViewer';
import { APPLE_EASE, APPLE_SPRING } from '../common/MotionPrimitives';

type DemoViewMode = 'SPLIT' | '3D' | 'STORYBOARD';

interface ProjectDemonstrationShowcaseProps {
  project: ProjectDetailResponse;
  workZones: WorkZoneItem[];
  publicConfig: PublicPublicationConfig | null;
  justCreated?: boolean;
  canManage?: boolean;
  publishingDemo?: boolean;
  onPublishDemo?: () => void;
}

export const ProjectDemonstrationShowcase: React.FC<ProjectDemonstrationShowcaseProps> = ({
  project,
  workZones,
  publicConfig,
  justCreated = false,
  canManage = false,
  publishingDemo = false,
  onPublishDemo,
}) => {
  const modeGroupId = useId();
  const [viewMode, setViewMode] = useState<DemoViewMode>('SPLIT');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);

  const profile = useMemo(() => getCategoryDemoProfile(project.projectType), [project.projectType]);
  const slides = useMemo(
    () => buildProjectDemoStoryboard(project, publicConfig, workZones.length),
    [project, publicConfig, workZones.length]
  );

  useEffect(() => {
    setActiveSlideIdx(0);
  }, [project.id]);

  useEffect(() => {
    if (!autoCycle || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoCycle, slides.length]);

  const currentSlide = slides[activeSlideIdx] || slides[0];
  const isPublishedPublic = Boolean(publicConfig?.publicCode && publicConfig.publicationStatus === 'PUBLISHED');

  return (
    <section
      id="project-demonstration"
      data-testid="project-demonstration-showcase"
      className="liquid-glass-panel rounded-3xl p-5 sm:p-6 mb-6 space-y-5 scroll-mt-24"
    >
      {/* Newly Registered Banner */}
      {justCreated && (
        <div className="p-4 rounded-2xl bg-emerald-500/12 dark:bg-emerald-500/15 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-ink-primary">
                Project {project.projectCode} Registered — Interactive Demonstration Ready
              </p>
              <p className="text-xs text-ink-secondary mt-0.5">
                Explore the live 3D subterranean model and stage-by-stage corridor walkthrough prepared for{' '}
                <strong>{project.projectName}</strong> in {project.district}, {project.state} (PIN {project.primaryPincode}).
              </p>
            </div>
          </div>
          {isPublishedPublic && publicConfig?.publicCode && (
            <Link
              to={`/public/projects/${publicConfig.publicCode}`}
              className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>View on Citizen Public Vision</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}

      {/* Demonstration Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="liquid-glass-lens-badge w-9 h-9 rounded-full flex items-center justify-center text-[#2563EB] dark:text-blue-400 shrink-0">
              <Box className="w-4 h-4 relative z-10" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-ink-primary">
              Live Project &amp; 3D Corridor Demonstration
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/12 text-[#1D4ED8] dark:text-blue-300 border border-blue-500/25">
              {profile.categoryLabel}
            </span>
            {isPublishedPublic ? (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                <Globe className="w-3 h-3" />
                <span>Public Vision Live</span>
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                Internal Demonstration
              </span>
            )}
          </div>
          <p className="text-xs text-ink-secondary max-w-3xl">
            {profile.engineeringSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* View Mode Segmented Capsule */}
          <LayoutGroup id={`demo-mode-${modeGroupId}`}>
            <div className="liquid-glass-capsule rounded-full p-1 inline-flex items-center gap-1">
              {(
                [
                  { id: 'SPLIT', label: '3D + Storyboard', icon: Layers },
                  { id: '3D', label: '3D Explorer', icon: Box },
                  { id: 'STORYBOARD', label: 'Visual Tour', icon: Eye },
                ] as const
              ).map((mode) => {
                const Icon = mode.icon;
                const active = viewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setViewMode(mode.id)}
                    className={`relative px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'text-white'
                        : 'text-ink-secondary hover:text-ink-primary hover:bg-white/60 dark:hover:bg-white/10'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`demo-mode-pill-${modeGroupId}`}
                        transition={APPLE_SPRING}
                        className="absolute inset-0 rounded-full bg-[#2563EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_10px_rgba(37,99,235,0.3)] z-0"
                      />
                    )}
                    <Icon className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>

          {isPublishedPublic && publicConfig?.publicCode ? (
            <Link
              to={`/public/projects/${publicConfig.publicCode}/3d`}
              className="liquid-glass-capsule px-3.5 py-2 rounded-full text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 inline-flex items-center gap-1.5 hover:bg-white/80 dark:hover:bg-white/15 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public 3D View</span>
            </Link>
          ) : (
            canManage &&
            onPublishDemo && (
              <button
                type="button"
                onClick={onPublishDemo}
                disabled={publishingDemo}
                className="px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(37,99,235,0.28)] cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{publishingDemo ? 'Publishing...' : 'Publish Demo to Public Vision'}</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Interactive Demonstration Stage */}
      <div
        className={`grid gap-5 items-stretch ${
          viewMode === 'SPLIT' ? 'grid-cols-1 xl:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {(viewMode === 'SPLIT' || viewMode === '3D') && (
          <div className={viewMode === 'SPLIT' ? 'xl:col-span-7 flex flex-col' : 'flex flex-col'}>
            <InteractiveInfra3DViewer
              projectPublicId={project.projectCode}
              projectTitle={project.projectName}
              category={project.projectType}
              status={project.status}
              progressPercent={project.progressPercentage}
              measurementBasis={`${project.progressPercentage.toFixed(1)}% physical progress across ${workZones.length} zone${workZones.length === 1 ? '' : 's'}`}
              heightClass={viewMode === '3D' ? 'h-[440px] sm:h-[520px]' : 'h-[360px] sm:h-[420px]'}
              compact={viewMode === 'SPLIT'}
            />
          </div>
        )}

        {(viewMode === 'SPLIT' || viewMode === 'STORYBOARD') && currentSlide && (
          <div className={viewMode === 'SPLIT' ? 'xl:col-span-5 flex flex-col' : 'flex flex-col'}>
            <div className="liquid-glass-panel rounded-3xl overflow-hidden flex flex-col flex-1 border border-white/60 dark:border-white/12">
              {/* Visual Viewport */}
              <div className="relative h-60 sm:h-64 bg-slate-900 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.img
                    key={currentSlide.id}
                    src={currentSlide.imageUrl}
                    alt={currentSlide.title}
                    initial={{ opacity: 0.25, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.2 }}
                    transition={{ duration: 0.32, ease: APPLE_EASE }}
                    className="w-full h-full object-cover"
                  />
                </AnimatePresence>

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-slate-950/35" />

                {/* Top Overlay Controls */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-slate-950/75 backdrop-blur-md text-white text-[11px] font-semibold border border-white/15">
                    {currentSlide.stageTag}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAutoCycle((p) => !p)}
                      aria-label={autoCycle ? 'Pause visual rotation' : 'Play visual rotation'}
                      title={autoCycle ? 'Pause rotation' : 'Auto-cycle stages'}
                      className="liquid-glass-circle w-8 h-8 text-slate-900 dark:text-white cursor-pointer"
                    >
                      {autoCycle ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
                      }
                      aria-label="Previous demonstration stage"
                      className="liquid-glass-circle w-8 h-8 text-slate-900 dark:text-white cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSlideIdx((prev) => (prev + 1) % slides.length)}
                      aria-label="Next demonstration stage"
                      className="liquid-glass-circle w-8 h-8 text-slate-900 dark:text-white cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Bottom Overlay Title */}
                <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/90 text-slate-950">
                      {currentSlide.provenanceLabel}
                    </span>
                    <span className="text-[11px] font-mono text-white/80">
                      {activeSlideIdx + 1} / {slides.length}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white line-clamp-1">
                    {currentSlide.title}
                  </h3>
                </div>
              </div>

              {/* Storyboard Content + Dynamic Project Facts */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {currentSlide.subtitle}
                  </p>

                  <div className="grid grid-cols-3 gap-2">
                    {currentSlide.keyFacts.map((fact) => (
                      <div
                        key={fact.label}
                        className="p-2.5 rounded-2xl bg-white/60 dark:bg-white/[0.06] border border-white/70 dark:border-white/10"
                      >
                        <span className="block text-[10px] font-medium text-ink-muted truncate">
                          {fact.label}
                        </span>
                        <span className="block text-xs font-bold text-ink-primary truncate mt-0.5">
                          {fact.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Stage Thumbnails Selector */}
                <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {slides.map((s, idx) => {
                      const active = idx === activeSlideIdx;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setActiveSlideIdx(idx);
                            setAutoCycle(false);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#2563EB] text-white shadow-sm'
                              : 'liquid-glass-capsule text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          Stage {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                  <Link
                    to={`/work-zones?search=${encodeURIComponent(project.projectCode)}`}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>View Work Zones</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
