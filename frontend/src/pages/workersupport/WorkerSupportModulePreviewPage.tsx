import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Compass, FileBadge2, ShieldCheck } from 'lucide-react';
import { useWorkerSupport } from './WorkerSupportContext';

export const WorkerSupportModulePreviewPage: React.FC<{
  module: 'schemes' | 'recommendations' | 'assistant';
}> = ({ module }) => {
  const { homeData } = useWorkerSupport();

  const meta = {
    schemes: {
      title: 'Government Welfare Scheme Catalogue',
      desc: 'Verified Central & State construction worker welfare schemes (e-Shram, TNUWWB, PMAY, scholarships) with direct official HTTPS portal redirection are scheduled next in Phase 5.',
      icon: FileBadge2,
      count: `${homeData?.activeSchemesCount ?? 0} verified catalogued schemes`,
    },
    recommendations: {
      title: 'My Explainable Welfare Recommendations',
      desc: 'Rule-based scheme matching (no black-box AI scores) based on opt-in worker support profile attributes will activate in Phase 6.',
      icon: Compass,
      count: `${homeData?.recommendationsCount ?? 0} computed recommendations`,
    },
    assistant: {
      title: 'Grounded Multilingual Welfare Assistant',
      desc: 'Grounded Q&A grounded strictly over verified facilities and government scheme rules with FastAPI + deterministic fallback will activate in Phase 7.',
      icon: Bot,
      count: 'Multilingual & citation-grounded assistant',
    },
  }[module];

  const Icon = meta.icon;

  return (
    <div className="rounded-3xl liquid-glass-panel p-6 sm:p-8 border border-surface-border space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <span className="p-3 rounded-2xl bg-[#1F3FAC]/12 text-[#1F3FAC] dark:text-blue-400">
          <Icon className="w-6 h-6" />
        </span>
        <div>
          <h1 className="text-lg font-bold text-ink-primary">{meta.title}</h1>
          <p className="text-xs font-semibold text-ink-muted">{meta.count}</p>
        </div>
      </div>

      <p className="text-sm text-ink-secondary leading-relaxed">{meta.desc}</p>

      <div className="rounded-2xl bg-surface-card border border-surface-border p-3.5 text-xs text-ink-secondary flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>
          Meanwhile, Nearby Essential Places, Leaflet/OSM Map Navigation, Food &amp; Stay, Healthcare, Safe Drinking Water, and Saved Places are active right now.
        </span>
      </div>

      <Link
        to="/worker-support/nearby"
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
      >
        <span>Explore Nearby Essential Places</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
};
