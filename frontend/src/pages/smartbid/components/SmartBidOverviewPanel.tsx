import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  Gavel,
  FileCheck2,
  AlertTriangle,
  ShieldAlert,
  TrendingUp,
  RotateCcw,
  ClipboardCheck,
  CheckCircle2,
  Store,
} from 'lucide-react';
import type { SmartBidAnalyticsDto, SmartBidDashboardOverviewDto } from '../../../types/smartbid';
import { AnimatedNumber, MotionStaggerCard, MotionStaggerGrid } from '../../../components/common/MotionPrimitives';
import { formatSmartBidCurrency, SmartBidBadge } from './SmartBidHelpers';

interface SmartBidOverviewPanelProps {
  overview: SmartBidDashboardOverviewDto | null;
  analytics: SmartBidAnalyticsDto | null;
  canResetDemo: boolean;
  resettingDemo: boolean;
  onResetDemo: () => void;
  onNavigateTab: (tab: 'marketplace' | 'create' | 'bids' | 'intelligence' | 'resources' | 'committee' | 'tracker') => void;
}

const CHART_PALETTE = ['#2563EB', '#0D9488', '#7C3AED', '#F59E0B', '#DC2626', '#0EA5E9'];

export const SmartBidOverviewPanel: React.FC<SmartBidOverviewPanelProps> = ({
  overview,
  analytics,
  canResetDemo,
  resettingDemo,
  onResetDemo,
  onNavigateTab,
}) => {
  if (!overview) {
    return (
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-8 text-center text-ink-secondary">
        No procurement overview metrics available yet. Create or publish a tender to initialize analytics.
      </div>
    );
  }

  const kpis = [
    {
      label: 'Open & Active Tenders',
      value: overview.openTenders,
      sub: `${overview.totalTenders} total (${overview.underEvaluationTenders} evaluating)`,
      icon: Gavel,
      color: 'text-[#2563EB] dark:text-blue-400',
      onClick: () => onNavigateTab('marketplace'),
    },
    {
      label: 'Submitted Proposals',
      value: overview.totalSubmittedBids,
      sub: `Avg ${overview.averageBidsPerTender.toFixed(1)} bids / tender`,
      icon: FileCheck2,
      color: 'text-teal-600 dark:text-teal-400',
      onClick: () => onNavigateTab('bids'),
    },
    {
      label: 'Pending Tech Evaluations',
      value: overview.pendingTechnicalEvaluations,
      sub: `${overview.openAnomaliesCount} anomaly flags to review`,
      icon: ClipboardCheck,
      color: 'text-indigo-600 dark:text-indigo-400',
      onClick: () => onNavigateTab('intelligence'),
    },
    {
      label: 'Resource Conflicts',
      value: overview.resourceConflictsCount,
      sub: 'WorkerTrust & machinery overlaps',
      icon: ShieldAlert,
      color: 'text-amber-600 dark:text-amber-400',
      onClick: () => onNavigateTab('resources'),
    },
    {
      label: 'Awarded Contract Value',
      valueText: formatSmartBidCurrency(overview.totalAwardedContractValue),
      sub: `${overview.awardedTenders} awarded (${overview.activeBaselinesCount} tracked)`,
      icon: TrendingUp,
      color: 'text-emerald-600 dark:text-emerald-400',
      onClick: () => onNavigateTab('committee'),
    },
    {
      label: 'Execution Deviations',
      value: overview.openDeviationsCount,
      sub: 'Promised vs actual field checks',
      icon: AlertTriangle,
      color: overview.openDeviationsCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
      onClick: () => onNavigateTab('tracker'),
    },
  ];

  const statusData = analytics?.tenderStatusDistribution || [];
  const plannedActualData = analytics?.plannedVsActualExecution || [];
  const participationData = analytics?.contractorParticipation || [];

  return (
    <div className="space-y-5">
      {/* Compact Action Strip (Avoids Double Header Bloat & Keeps Charts Above the Fold) */}
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <SmartBidBadge label={overview.openTenders > 0 ? 'ACTIVE_PROCUREMENT' : 'STANDBY'} />
          <p className="text-xs font-medium text-ink-secondary truncate">
            Two-envelope transparency enabled with live WorkerTrust manpower verification and contract commitment tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('marketplace')}
            className="px-3.5 py-2 rounded-[14px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
          >
            <Store className="w-3.5 h-3.5" />
            Explore Tenders
          </button>
          {canResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              disabled={resettingDemo}
              className="px-3.5 py-2 rounded-[14px] bg-surface-hover/70 border border-surface-border text-ink-primary text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-surface-hover transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resettingDemo ? 'animate-spin' : ''}`} />
              {resettingDemo ? 'Resetting Demo...' : 'Reset Demo Scenario'}
            </button>
          )}
        </div>
      </div>

      {/* Balanced 6-Card KPI Grid */}
      <MotionStaggerGrid className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <MotionStaggerCard key={item.label}>
              <button
                type="button"
                onClick={item.onClick}
                className="w-full text-left bg-surface-card border border-surface-border rounded-xl shadow-card p-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-muted truncate">{item.label}</p>
                    <p className="text-2xl font-bold text-ink-primary mt-1.5 truncate">
                      {item.valueText ? item.valueText : <AnimatedNumber value={item.value || 0} />}
                    </p>
                    <p className="text-xs text-ink-secondary mt-1 truncate">{item.sub}</p>
                  </div>
                  <div className="p-2.5 rounded-[14px] bg-slate-100/80 dark:bg-slate-800/80 border border-surface-border shrink-0">
                    <Icon className={`w-5 h-5 ${item.color}`} />
                  </div>
                </div>
              </button>
            </MotionStaggerCard>
          );
        })}
      </MotionStaggerGrid>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-ink-primary truncate">Tender Pipeline &amp; Status</h3>
              <p className="text-xs text-ink-secondary truncate">Live distribution across procurement states</p>
            </div>
            <SmartBidBadge label={`${overview.totalTenders} TENDERS`} />
          </div>
          {statusData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-ink-muted">No tender status data yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="label"
                    cx="50%"
                    cy="45%"
                    innerRadius={38}
                    outerRadius={66}
                    paddingAngle={3}
                  >
                    {statusData.map((_, i) => (
                      <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-ink-primary truncate">
                {plannedActualData.length > 0 ? 'Bid-to-Execution Workforce Baseline vs Actual' : 'Contractor Bid Participation'}
              </h3>
              <p className="text-xs text-ink-secondary truncate">Verified database telemetry without synthetic values</p>
            </div>
          </div>
          {plannedActualData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={plannedActualData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="projectCode" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="promisedWorkers" name="Promised Workers" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="actualWorkers" name="Actual Verified" fill="#0D9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : participationData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={participationData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" name="Submitted Bids" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-ink-muted">No execution baselines or submissions yet.</div>
          )}
        </div>
      </div>

      {/* Procurement Insights & Recent Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-3">
          <h3 className="text-base font-bold text-ink-primary flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            Evidence-Grounded Procurement Signals
          </h3>
          <ul className="space-y-2.5">
            {overview.procurementInsights.map((insight, idx) => (
              <li
                key={idx}
                className="p-3 rounded-[14px] bg-slate-50/70 dark:bg-slate-900/50 border border-surface-border text-xs sm:text-sm text-ink-primary"
              >
                {insight}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-3">
          <h3 className="text-base font-bold text-ink-primary">Recent Procurement Audit Events</h3>
          {overview.recentActivity.length === 0 ? (
            <p className="text-sm text-ink-muted">No SmartBid events logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
              {overview.recentActivity.map((ev, idx) => (
                <div
                  key={String(ev.id || idx)}
                  className="p-3 rounded-[14px] bg-slate-50/70 dark:bg-slate-900/50 border border-surface-border flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink-primary truncate">
                      {String(ev.action || '').replace(/_/g, ' ')} — {String(ev.tenderNumber || '')}
                    </p>
                    <p className="text-xs text-ink-secondary truncate">
                      {String(ev.actorName || 'System')} ({String(ev.actorRole || 'SYSTEM')})
                    </p>
                  </div>
                  <span className="text-[11px] text-ink-muted shrink-0">
                    {ev.createdAt ? new Date(String(ev.createdAt)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
