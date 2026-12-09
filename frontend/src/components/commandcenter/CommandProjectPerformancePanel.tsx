import React from 'react';
import { Calendar, Building2, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { CommandProjectPerformance } from '../../types/commandCenter';

interface Props {
  projects: CommandProjectPerformance[];
  onOpenProject: (projectId: string) => void;
}

const HEALTH_STYLE: Record<string, string> = {
  HEALTHY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  AT_RISK: 'bg-amber-50 text-amber-800 border-amber-200',
  CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200',
  ON_HOLD: 'bg-slate-100 text-slate-700 border-slate-200',
  PLANNED: 'bg-blue-50 text-blue-700 border-blue-200',
};

const QUALITY_STYLE: Record<string, string> = {
  PASSING: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ATTENTION_REQUIRED: 'bg-amber-50 text-amber-800 border-amber-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  NO_INSPECTIONS: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const CommandProjectPerformancePanel: React.FC<Props> = ({
  projects,
  onOpenProject,
}) => {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#2563EB]" />
            Project Performance &amp; Health Matrix
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Planned elapsed timeline vs. verified package completion from persisted project &amp; quality records
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
          {projects.length} {projects.length === 1 ? 'Project' : 'Projects'}
        </span>
      </div>

      {projects.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No authorized infrastructure projects match the current filter criteria.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto custom-scrollbar">
          {projects.map((p) => (
            <div
              key={p.projectId}
              className="py-3.5 px-4 sm:px-5 hover:bg-slate-50/70 transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-4"
            >
              {/* Left: Identity & Vendors */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProject(p.projectId)}
                    className="text-sm font-bold text-slate-900 hover:text-[#2563EB] transition-colors text-left"
                  >
                    {p.projectName}
                  </button>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-50 text-[#1D4ED8] border border-blue-200 font-semibold">
                    {p.projectCode}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                      HEALTH_STYLE[p.projectHealth] || 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {p.projectHealth.replace(/_/g, ' ')}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                      p.delayed
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {p.delayed ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {p.delayStatus}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                      QUALITY_STYLE[p.qualityStatus] || 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    QA: {p.qualityStatus.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>Location: {p.location}</span>
                  <span>PM: {p.projectManagerName}</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {p.startDate} to {p.targetEndDate}
                  </span>
                  <span>
                    Vendors: {p.assignedVendors.length > 0 ? p.assignedVendors.join(', ') : 'Unassigned'}
                  </span>
                </div>
              </div>

              {/* Right: Planned vs Actual Progress */}
              <div className="w-full xl:w-[340px] shrink-0 space-y-2 bg-slate-50/80 border border-slate-200/80 rounded-xl p-3">
                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-slate-600 mb-1">
                    <span>Planned Timeline Progress</span>
                    <span>{p.plannedProgressPercent.toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-500 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, p.plannedProgressPercent))}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-slate-800 mb-1">
                    <span>Actual Recorded Progress</span>
                    <span>
                      {p.actualProgressPercent !== null
                        ? `${p.actualProgressPercent.toFixed(1)}% (${p.completedAssignments}/${p.totalAssignments} pkgs)`
                        : 'Insufficient progress data'}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        p.delayed ? 'bg-amber-500' : 'bg-[#2563EB]'
                      }`}
                      style={{
                        width: `${
                          p.actualProgressPercent !== null
                            ? Math.min(100, Math.max(0, p.actualProgressPercent))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
