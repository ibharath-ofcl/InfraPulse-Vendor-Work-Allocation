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
} from 'recharts';
import {
  Gavel,
  FileCheck2,
  AlertTriangle,
  ShieldAlert,
  TrendingUp,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  ArrowUpRight,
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
      <div className="liquid-glass-panel rounded-[24px] p-8 text-center text-slate-600 dark:text-slate-300">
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
      color: 'text-blue-600 dark:text-blue-400',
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
      icon: Sparkles,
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
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="liquid-glass-panel rounded-[24px] p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">
            InfraPulse SmartBid Command Center
          </p>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">
            Smart Infrastructure Procurement Starts Here
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
            Manage transparent two-envelope tenders, verify real WorkerTrust manpower and heavy equipment availability, investigate bid anomalies, and bind awarded commitments directly to field execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('marketplace')}
            className="px-4 py-2.5 rounded-[14px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors"
          >
            Explore Tenders <ArrowUpRight className="w-4 h-4" />
          </button>
          {canResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              disabled={resettingDemo}
              className="px-4 py-2.5 rounded-[14px] bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
            >
              <RotateCcw className={`w-4 h-4 ${resettingDemo ? 'animate-spin' : ''}`} />
              {resettingDemo ? 'Resetting Demo...' : 'Reset Demo Scenario'}
            </button>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <MotionStaggerGrid className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <MotionStaggerCard key={item.label}>
              <button
                type="button"
                onClick={item.onClick}
                className="w-full text-left liquid-glass-panel rounded-[24px] p-5 hover:scale-[1.01] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5">
                      {item.valueText ? item.valueText : <AnimatedNumber value={item.value || 0} />}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{item.sub}</p>
                  </div>
                  <div className="p-2.5 rounded-[14px] bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70">
                    <Icon className={`w-5 h-5 ${item.color}`} />
                  </div>
                </div>
              </button>
            </MotionStaggerCard>
          );
        })}
      </MotionStaggerGrid>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="liquid-glass-panel rounded-[24px] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Tender Pipeline & Status</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Live distribution from PostgreSQL / H2 records</p>
            </div>
            <SmartBidBadge label={`${overview.totalTenders} TENDERS`} />
          </div>
          {statusData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-slate-500">No tender status data yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={86} label>
                    {statusData.map((_, i) => (
                      <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="liquid-glass-panel rounded-[24px] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {plannedActualData.length > 0 ? 'Bid-to-Execution Workforce Baseline vs Actual' : 'Contractor Bid Participation'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Real DB comparison without synthetic values</p>
            </div>
          </div>
          {plannedActualData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={plannedActualData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="projectCode" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="promisedWorkers" name="Promised Workers" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="actualWorkers" name="Actual Verified" fill="#0D9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : participationData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={participationData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" name="Submitted Bids" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-sm text-slate-500">No execution baselines or submissions yet.</div>
          )}
        </div>
      </div>

      {/* Procurement Insights & Recent Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="liquid-glass-panel rounded-[24px] p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            Evidence-Grounded Procurement Signals
          </h3>
          <ul className="space-y-2.5">
            {overview.procurementInsights.map((insight, idx) => (
              <li
                key={idx}
                className="p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 text-sm text-slate-700 dark:text-slate-200"
              >
                {insight}
              </li>
            ))}
          </ul>
        </div>

        <div className="liquid-glass-panel rounded-[24px] p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Recent Procurement Audit Events</h3>
          {overview.recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500">No SmartBid events logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {overview.recentActivity.map((ev, idx) => (
                <div
                  key={String(ev.id || idx)}
                  className="p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {String(ev.action || '').replace(/_/g, ' ')} — {String(ev.tenderNumber || '')}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {String(ev.actorName || 'System')} ({String(ev.actorRole || 'SYSTEM')})
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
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
