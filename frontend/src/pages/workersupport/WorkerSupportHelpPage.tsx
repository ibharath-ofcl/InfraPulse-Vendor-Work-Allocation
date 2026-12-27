import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Flag, PhoneCall, ShieldCheck } from 'lucide-react';
import { workerSupportService } from '../../services/workerSupportService';
import { FacilityIssueReportItem } from '../../types/workerSupport';
import { useWorkerSupport } from './WorkerSupportContext';

export const WorkerSupportHelpPage: React.FC = () => {
  const { homeData, isWorkerSession, selectedOperatorWorkerId, loading: contextLoading } =
    useWorkerSupport();
  const [issues, setIssues] = useState<FacilityIssueReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  const workerIdParam = isWorkerSession ? undefined : selectedOperatorWorkerId;

  useEffect(() => {
    if (!isWorkerSession && !workerIdParam) {
      if (!contextLoading) {
        setIssues([]);
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    void workerSupportService
      .listMyIssues(workerIdParam)
      .then(setIssues)
      .catch(() => setIssues([]))
      .finally(() => setLoading(false));
  }, [contextLoading, isWorkerSession, workerIdParam]);

  return (
    <div className="space-y-4">
      <div className="rounded-[24px] liquid-glass-panel p-5 border border-surface-border">
        <h1 className="text-lg sm:text-xl font-bold text-ink-primary">Help, Emergency Contacts &amp; My Safety Reports</h1>
        <p className="text-xs text-ink-secondary mt-0.5">
          Direct national emergency numbers, e-Shram &amp; Labour Welfare helplines, WorkerTrust privacy guarantees, and tracking of essential facility issues you reported.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <a
          href="tel:108"
          className="rounded-[24px] liquid-glass-panel p-4 border border-rose-500/35 hover:border-rose-500 transition-colors flex items-center gap-3"
        >
          <span className="p-3 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <PhoneCall className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase text-rose-600 dark:text-rose-400">Ambulance Emergency</p>
            <p className="text-lg font-bold text-ink-primary">Dial 108</p>
            <p className="text-[11px] text-ink-secondary">24x7 Medical Emergency Response</p>
          </div>
        </a>

        <a
          href="tel:112"
          className="rounded-[24px] liquid-glass-panel p-4 border border-blue-500/35 hover:border-blue-500 transition-colors flex items-center gap-3"
        >
          <span className="p-3 rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
            <PhoneCall className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">National Helpline</p>
            <p className="text-lg font-bold text-ink-primary">Dial 112</p>
            <p className="text-[11px] text-ink-secondary">Police, Fire &amp; Disaster Assistance</p>
          </div>
        </a>

        <a
          href="tel:14434"
          className="rounded-[24px] liquid-glass-panel p-4 border border-indigo-500/35 hover:border-indigo-500 transition-colors flex items-center gap-3"
        >
          <span className="p-3 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            <PhoneCall className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase text-indigo-600 dark:text-indigo-400">e-Shram Helpdesk</p>
            <p className="text-lg font-bold text-ink-primary">Dial 14434</p>
            <p className="text-[11px] text-ink-secondary">Unorganised &amp; Migrant Labour Support</p>
          </div>
        </a>

        <div className="rounded-[24px] liquid-glass-panel p-4 border border-emerald-500/35 flex items-center gap-3">
          <span className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">Data Privacy Guarantee</p>
            <p className="text-xs font-semibold text-ink-primary">Zero Raw Aadhaar / GPS Tracking</p>
            <p className="text-[11px] text-ink-secondary">
              {homeData?.safetyNotice || 'GPS is opt-in and never blocks welfare eligibility.'}
            </p>
          </div>
        </div>
      </div>

      {/* Worker Submitted Issue Reports */}
      <section className="rounded-[24px] liquid-glass-panel p-5 border border-surface-border space-y-3">
        <h2 className="text-sm font-bold text-ink-primary flex items-center gap-2">
          <Flag className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
          <span>My Submitted Facility Reports ({issues.length})</span>
        </h2>

        {loading ? (
          <p className="text-xs text-ink-secondary">Loading safety reports...</p>
        ) : issues.length === 0 ? (
          <p className="text-xs text-ink-secondary">
            You have not reported any broken water points, hygiene concerns, or closed facilities yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-2xl bg-surface-card/85 border border-surface-border p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ink-primary">{issue.facilityName}</span>
                    <span className="text-[10px] font-mono text-ink-muted">{issue.issueCode}</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      issue.status === 'RESOLVED'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {issue.status === 'RESOLVED' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <AlertCircle className="w-3 h-3" />
                    )}
                    {issue.status}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary">
                  {issue.issueType.replace(/_/g, ' ')} ({issue.severity}): {issue.description}
                </p>
                {issue.resolutionNotes && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 rounded-xl p-2">
                    Supervisor Resolution ({issue.resolvedByName || 'Site Team'}): {issue.resolutionNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
