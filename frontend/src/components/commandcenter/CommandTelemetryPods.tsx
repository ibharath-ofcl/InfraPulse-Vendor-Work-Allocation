import React from 'react';
import { motion } from 'framer-motion';
import { FolderKanban, ShieldCheck, ShieldAlert, Landmark } from 'lucide-react';
import { CommandCenterKpis, CommandRoleSection } from '../../types/commandCenter';
import { useTheme } from '../../context/ThemeContext';
import {
  APPLE_EASE,
  AnimatedNumber,
  MotionStaggerCard,
  MotionStaggerGrid,
} from '../common/MotionPrimitives';

interface Props {
  kpis: CommandCenterKpis;
  roleSection: CommandRoleSection;
  isFinance: boolean;
  onNavigate: (path: string) => void;
}

const formatInr = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0);

export const CommandTelemetryPods: React.FC<Props> = ({
  kpis,
  roleSection,
  isFinance,
  onNavigate,
}) => {
  const { siteSettings } = useTheme();
  const showSafetyHighlight = siteSettings.enableWorkerTrustBadges;
  const showAlertHighlight = siteSettings.enableOperationalAlerts;
  const totalProjSafe = Math.max(1, kpis.totalProjects);
  const activePct = Math.round((kpis.activeProjects / totalProjSafe) * 100);
  const completedPct = Math.round((kpis.completedProjects / totalProjSafe) * 100);
  const delayedPct = Math.round((kpis.delayedProjects / totalProjSafe) * 100);

  return (
    <section aria-label="Command Center Domain Telemetry">
      <MotionStaggerGrid className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Pod 1: Portfolio & Zone Posture */}
      <MotionStaggerCard className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-blue-50 text-[#1D4ED8] border border-blue-200/80">
              <FolderKanban className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Portfolio &amp; Corridors</h2>
              <p className="text-[11px] text-slate-500">{kpis.totalWorkZones} geospatial zones</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/projects')}
            className="text-xl font-extrabold text-slate-900 hover:text-[#2563EB] transition-colors"
            title="Inspect project portfolio"
          >
            <AnimatedNumber value={kpis.totalProjects} />
          </button>
        </div>

        {/* Proportional Execution Bar */}
        <div className="space-y-1.5">
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: `${activePct}%` }}
              transition={{ duration: 0.6, ease: APPLE_EASE }}
              className="bg-[#2563EB] h-full"
              title={`Active: ${kpis.activeProjects}`}
            />
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: `${completedPct}%` }}
              transition={{ duration: 0.6, delay: 0.08, ease: APPLE_EASE }}
              className="bg-emerald-500 h-full"
              title={`Completed: ${kpis.completedProjects}`}
            />
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: `${delayedPct}%` }}
              transition={{ duration: 0.6, delay: 0.16, ease: APPLE_EASE }}
              className="bg-rose-500 h-full"
              title={`Delayed: ${kpis.delayedProjects}`}
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => onNavigate('/projects')}
              className="text-left px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 hover:border-blue-300"
            >
              <span className="block text-slate-500">Active</span>
              <span className="font-bold text-[#1D4ED8]">{kpis.activeProjects}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/projects')}
              className="text-left px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 hover:border-emerald-300"
            >
              <span className="block text-slate-500">Completed</span>
              <span className="font-bold text-emerald-700">{kpis.completedProjects}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/projects')}
              className="text-left px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 hover:border-rose-300"
            >
              <span className="block text-slate-500">Delayed</span>
              <span className="font-bold text-rose-700">{kpis.delayedProjects}</span>
            </button>
          </div>
        </div>
      </MotionStaggerCard>

      {/* Pod 2: Workforce & Site Security (WorkerTrust) */}
      <MotionStaggerCard className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Workforce &amp; Site Access</h2>
              <p className="text-[11px] text-slate-500">
                {isFinance ? 'Privacy restricted telemetry' : `${kpis.activeVendors} active contractors`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/workertrust')}
            className="text-xl font-extrabold text-slate-900 hover:text-emerald-700 transition-colors"
            title="Approved WorkerTrust workers"
          >
            <AnimatedNumber value={kpis.approvedWorkers} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => !isFinance && onNavigate('/workertrust')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">On Site</span>
            <span className="font-bold text-teal-700">
              {isFinance ? 'Restricted' : kpis.workersOnSite}
            </span>
          </button>
          <button
            type="button"
            onClick={() => !isFinance && onNavigate('/workertrust')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">Incidents</span>
            <span
              className={`font-bold ${
                showSafetyHighlight && !isFinance && kpis.openSafetyIncidents > 0
                  ? 'text-rose-700'
                  : 'text-slate-700'
              }`}
            >
              {isFinance ? 'Restricted' : kpis.openSafetyIncidents}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/vendors')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">Vendors</span>
            <span className="font-bold text-amber-700">{kpis.activeVendors}</span>
          </button>
        </div>
      </MotionStaggerCard>

      {/* Pod 3: Quality & Dependency Gates */}
      <MotionStaggerCard className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/80">
              <ShieldAlert className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-xs font-bold text-slate-900">QA &amp; Dependency Gates</h2>
              <p className="text-[11px] text-slate-500">Blocked stages &amp; inspection queue</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/quality-inspection')}
            className="text-xl font-extrabold text-slate-900 hover:text-rose-700 transition-colors"
            title="Pending quality inspections"
          >
            <AnimatedNumber value={kpis.pendingInspections} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => onNavigate('/work-dependencies')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">Blocked</span>
            <span
              className={`font-bold ${
                showAlertHighlight && kpis.blockedAssignments > 0 ? 'text-rose-700' : 'text-slate-700'
              }`}
            >
              {kpis.blockedAssignments}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/human-review')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">QA Fails</span>
            <span className="font-bold text-rose-700">{kpis.failedInspections}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/corrective-actions')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">Rework CA</span>
            <span className="font-bold text-amber-700">{kpis.outstandingCorrectiveActions}</span>
          </button>
        </div>
      </MotionStaggerCard>

      {/* Pod 4: Milestone & Escrow Readiness */}
      <MotionStaggerCard className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-card flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200/80">
              <Landmark className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Milestones &amp; Escrow</h2>
              <p className="text-[11px] text-slate-500">Verification &amp; financial gate</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/milestones')}
            className="text-xl font-extrabold text-slate-900 hover:text-amber-700 transition-colors"
            title="Pending milestone approvals"
          >
            <AnimatedNumber value={kpis.pendingMilestoneApprovals} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => onNavigate('/milestones')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">Approvals</span>
            <span className="font-bold text-amber-700">{roleSection.pendingManagerApprovals}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/milestones')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">Pay Reqs</span>
            <span className="font-bold text-blue-700">{roleSection.pendingPaymentRequestsCount}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/milestones')}
            className="text-left px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <span className="block text-slate-500">Authorized</span>
            <span className="font-bold text-emerald-700 truncate block">
              {formatInr(roleSection.authorizedExpenditureTotal)}
            </span>
          </button>
        </div>
      </MotionStaggerCard>
      </MotionStaggerGrid>
    </section>
  );
};
