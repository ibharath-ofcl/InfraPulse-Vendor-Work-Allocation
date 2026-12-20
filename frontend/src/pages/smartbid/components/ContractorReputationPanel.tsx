import React from 'react';
import { Award, CheckCircle2, Info } from 'lucide-react';
import type { ContractorReputationDto } from '../../../types/smartbid';
import { SmartBidBadge } from './SmartBidHelpers';

interface ContractorReputationPanelProps {
  reputations: ContractorReputationDto[];
}

export const ContractorReputationPanel: React.FC<ContractorReputationPanelProps> = ({ reputations }) => {
  return (
    <div className="space-y-5">
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5">
        <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
          <Award className="w-5 h-5 text-[#2563EB] dark:text-blue-400 shrink-0" />
          Contractor Digital Reputation (Verified InfraPulse Execution Records)
        </h2>
        <p className="text-xs text-ink-secondary mt-1">
          Computed strictly from real completed projects, QA inspections, rework actions, WorkerTrust headcount, and incident logs. Absence of prior history is never penalized as poor performance.
        </p>
      </div>

      {reputations.length === 0 ? (
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-8 text-center text-sm text-ink-muted">
          No contractor reputation records available.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {reputations.map((rep) => (
            <div key={rep.contractorId} className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono text-blue-600 dark:text-blue-400">{rep.contractorCode}</span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{rep.companyName}</h3>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <SmartBidBadge label={rep.vendorStatus} />
                  <SmartBidBadge label={rep.historyAvailabilityStatus} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-slate-500 block">Projects / Tasks</span>
                  <strong className="text-slate-900 dark:text-white">{rep.totalAssociatedProjects} proj • {rep.completedAssignments}/{rep.totalWorkAssignments}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">On-Time / QA</span>
                  <strong className="text-slate-900 dark:text-white">
                    {rep.onTimeCompletionRatePct !== null && rep.onTimeCompletionRatePct !== undefined ? `${rep.onTimeCompletionRatePct}%` : 'No History'} /{' '}
                    {rep.averageQualityScorePct !== null && rep.averageQualityScorePct !== undefined ? `${rep.averageQualityScorePct}%` : 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Verified Pool</span>
                  <strong className="text-slate-900 dark:text-white">{rep.verifiedApprovedWorkers} Crew • {rep.verifiedEquipmentAssets} Eq</strong>
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                {rep.historyAvailabilityStatus === 'NO_PRIOR_HISTORY' ? (
                  <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <span>{rep.explainableSummary}</span>
              </p>

              {rep.supportingProjectRecords.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-600 dark:text-slate-300">Underlying Project Evidence:</p>
                  {rep.supportingProjectRecords.map((pr) => (
                    <div key={pr.projectId} className="p-2.5 rounded-[14px] bg-white/50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-700/70 flex justify-between gap-2">
                      <span>{pr.projectCode}: {pr.projectName} ({pr.assignmentsCompleted}/{pr.assignmentsTotal} tasks)</span>
                      <span className="text-slate-500">Rework: {pr.reworkCount}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
