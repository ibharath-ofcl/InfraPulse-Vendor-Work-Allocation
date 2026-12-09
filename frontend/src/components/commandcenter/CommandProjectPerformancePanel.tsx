import React, { useState } from 'react';
import { Calendar, Building2, CheckCircle2, AlertTriangle, Clock, BarChart3, List } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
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
  const [viewMode, setViewMode] = useState<'list' | 'chart'>('list');

  const chartData = projects.map((p) => ({
    code: p.projectCode,
    name: p.projectName,
    planned: Number(p.plannedProgressPercent.toFixed(1)),
    actual: p.actualProgressPercent !== null ? Number(p.actualProgressPercent.toFixed(1)) : 0,
    insufficient: p.actualProgressPercent === null,
  }));

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col h-full">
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

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3 h-3" />
              Health Matrix
            </button>
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                viewMode === 'chart'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              Variance Chart
            </button>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
            {projects.length} {projects.length === 1 ? 'Project' : 'Projects'}
          </span>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No authorized infrastructure projects match the current filter criteria.
        </div>
      ) : viewMode === 'chart' ? (
        <div className="p-4 h-[360px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
              <XAxis dataKey="code" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value: any, name: any, item: any) =>
                  item?.payload?.insufficient && name === 'Actual Verified (%)'
                    ? ['Insufficient progress data', name]
                    : [`${value}%`, name]
                }
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="planned" name="Planned Elapsed (%)" fill="#64748B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="actual" name="Actual Verified (%)" fill="#2563EB" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto custom-scrollbar">
          {projects.map((p) => (
            <div
              key={p.projectId}
              className="py-3.5 px-4 sm:px-5 hover:bg-slate-50/70 transition-colors flex flex-col gap-3"
            >
              <div className="min-w-0 space-y-1.5">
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

              {/* Planned vs Actual Inline Progress Split */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50/80 border border-slate-200/80 rounded-xl p-2.5">
                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-slate-600 mb-1">
                    <span>Planned Timeline</span>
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
                    <span>Actual Recorded</span>
                    <span>
                      {p.actualProgressPercent !== null
                        ? `${p.actualProgressPercent.toFixed(1)}% (${p.completedAssignments}/${p.totalAssignments} pkgs)`
                        : 'Insufficient progress data'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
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
