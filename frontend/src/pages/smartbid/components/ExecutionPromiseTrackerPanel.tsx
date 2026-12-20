import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, ClipboardList } from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import type {
  DeviationSeverity,
  DeviationType,
  ExecutionDeviationDto,
  ExecutionPromiseTrackerDto,
} from '../../../types/smartbid';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { Modal } from '../../../components/common/Modal';
import { formatSmartBidCurrency, SmartBidBadge } from './SmartBidHelpers';

interface ExecutionPromiseTrackerPanelProps {
  baselines: ExecutionPromiseTrackerDto[];
  canReportDeviation: boolean;
  canInvestigateDeviation: boolean;
  onRefresh: () => void;
}

const DEVIATION_TYPES: Array<{ value: DeviationType; label: string }> = [
  { value: 'WORKER_SHORTAGE', label: 'Worker Deployment Shortage' },
  { value: 'EQUIPMENT_SHORTAGE', label: 'Machinery / Equipment Shortage' },
  { value: 'MILESTONE_DELAY', label: 'Milestone Schedule Delay' },
  { value: 'QUALITY_REJECTION_RATE', label: 'Quality Rejection Variance' },
  { value: 'SCHEDULE_SLIPPAGE', label: 'Project Duration Slippage' },
  { value: 'COST_VARIANCE', label: 'BOQ / Contract Cost Variance' },
];

const SEVERITIES: Array<{ value: DeviationSeverity; label: string }> = [
  { value: 'LOW', label: 'LOW' },
  { value: 'MEDIUM', label: 'MEDIUM' },
  { value: 'HIGH', label: 'HIGH' },
  { value: 'CRITICAL', label: 'CRITICAL' },
];

export const ExecutionPromiseTrackerPanel: React.FC<ExecutionPromiseTrackerPanelProps> = ({
  baselines,
  canReportDeviation,
  canInvestigateDeviation,
  onRefresh,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [devType, setDevType] = useState<DeviationType>('WORKER_SHORTAGE');
  const [devSeverity, setDevSeverity] = useState<DeviationSeverity>('HIGH');
  const [promisedVal, setPromisedVal] = useState('');
  const [actualVal, setActualVal] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [explanation, setExplanation] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [investigateTarget, setInvestigateTarget] = useState<ExecutionDeviationDto | null>(null);
  const [reviewStatus, setReviewStatus] = useState('RESOLVED');
  const [pmNotes, setPmNotes] = useState('');

  useEffect(() => {
    if (baselines.length > 0 && !baselines.some((b) => b.projectId === selectedProjectId)) {
      setSelectedProjectId(baselines[0].projectId);
    }
  }, [baselines]);

  const handleRecordDeviation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !promisedVal.trim() || !actualVal.trim() || !explanation.trim()) {
      setFeedback({ type: 'error', msg: 'Please fill in promised value, actual observed value, and factual explanation.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await smartbidService.recordDeviation(selectedProjectId, {
        deviationType: devType,
        promisedValue: promisedVal.trim(),
        actualValue: actualVal.trim(),
        severity: devSeverity,
        evidenceReference: evidenceRef.trim() || undefined,
        explanation: explanation.trim(),
      });
      setPromisedVal('');
      setActualVal('');
      setEvidenceRef('');
      setExplanation('');
      setFeedback({ type: 'success', msg: 'Execution commitment deviation logged and notifications dispatched.' });
      onRefresh();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Unable to record execution deviation.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleInvestigateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!investigateTarget || !pmNotes.trim()) {
      setFeedback({ type: 'error', msg: 'Investigation notes are required.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await smartbidService.investigateDeviation(investigateTarget.id, reviewStatus, pmNotes.trim());
      setInvestigateTarget(null);
      setPmNotes('');
      setFeedback({ type: 'success', msg: 'Deviation investigation updated and audited.' });
      onRefresh();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Failed to update deviation investigation.' });
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = baselines.map((b) => ({
    name: b.projectCode,
    promisedWorkers: b.promisedWorkers,
    actualWorkers: b.actualVerifiedAssignedWorkers,
    promisedEquipment: b.promisedEquipmentTotal,
    actualEquipment: b.actualCommittedEquipmentTotal,
  }));

  return (
    <div className="space-y-5">
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          Bid-to-Execution Promise Verification Engine
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Compares winning contractor commitments made at bid time against live WorkerTrust headcount, verified equipment commitments, milestones, and QA outcomes.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-[16px] p-4 text-sm font-medium border flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {baselines.length === 0 ? (
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-8 text-center text-sm text-slate-500">
          No awarded execution baselines found yet. Approve a tender award in Committee & Award to freeze a contract baseline.
        </div>
      ) : (
        <>
          <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Promised vs Actual Site Deployment Across Awarded Projects
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="promisedWorkers" name="Promised Workers" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="actualWorkers" name="Verified Assigned Workers" fill="#0D9488" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="promisedEquipment" name="Promised Equipment" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="actualEquipment" name="Committed Equipment" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-4">
            {baselines.map((b) => (
              <div key={b.baselineId} className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono text-blue-600 dark:text-blue-400">
                      <span>{b.projectCode}</span>
                      <span>•</span>
                      <span>{b.tenderNumber}</span>
                      <span>•</span>
                      <span>{b.awardNumber}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{b.projectName}</h3>
                    <p className="text-xs text-slate-500">
                      Contractor: <strong>{b.contractorName}</strong>
                      {b.vendorAgreementCode ? ` • Agreement ${b.vendorAgreementCode}` : ''}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <span className="text-slate-500 block">Promised vs Contract Value</span>
                    <strong className="text-slate-900 dark:text-white">
                      {formatSmartBidCurrency(b.promisedAmount)} / {formatSmartBidCurrency(b.contractAgreementValue)}
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div className="rounded-[14px] p-3 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-500 block">Workforce</span>
                    <strong className="text-slate-900 dark:text-white">
                      {b.actualVerifiedAssignedWorkers} / {b.promisedWorkers} workers
                    </strong>
                  </div>
                  <div className="rounded-[14px] p-3 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-500 block">Machinery</span>
                    <strong className="text-slate-900 dark:text-white">
                      {b.actualCommittedEquipmentTotal} / {b.promisedEquipmentTotal} units
                    </strong>
                  </div>
                  <div className="rounded-[14px] p-3 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-500 block">Schedule Days</span>
                    <strong className="text-slate-900 dark:text-white">
                      {b.actualElapsedDays} / {b.promisedDurationDays} days
                    </strong>
                  </div>
                  <div className="rounded-[14px] p-3 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-500 block">Milestones</span>
                    <strong className="text-slate-900 dark:text-white">
                      {b.completedProjectMilestones} / {b.actualProjectMilestones} done
                    </strong>
                  </div>
                  <div className="rounded-[14px] p-3 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-500 block">QA Pass Rate</span>
                    <strong className="text-slate-900 dark:text-white">
                      {b.passedQualityAssessments} / {b.totalQualityAssessments} ({b.openCorrectiveActions} open CAPA)
                    </strong>
                  </div>
                </div>

                {/* Deviation List */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-amber-600" />
                    Recorded Execution Deviations ({b.deviations.length})
                  </h4>
                  {b.deviations.length === 0 ? (
                    <p className="text-xs text-slate-500">All tracked execution indicators align with bid commitments.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                            <th className="py-2 pr-3">Code</th>
                            <th className="py-2 pr-3">Type</th>
                            <th className="py-2 pr-3">Promised vs Actual</th>
                            <th className="py-2 pr-3">Severity</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2 pr-3">Explanation</th>
                            {canInvestigateDeviation && <th className="py-2 text-right">Action</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                          {b.deviations.map((d) => (
                            <tr key={d.id}>
                              <td className="py-2 pr-3 font-mono text-slate-700 dark:text-slate-300">{d.deviationCode}</td>
                              <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">{d.deviationType.replace(/_/g, ' ')}</td>
                              <td className="py-2 pr-3">
                                <span className="text-slate-500">{d.promisedValue}</span> →{' '}
                                <strong className="text-rose-700 dark:text-rose-300">{d.actualValue}</strong>
                              </td>
                              <td className="py-2 pr-3">
                                <SmartBidBadge label={d.severity} />
                              </td>
                              <td className="py-2 pr-3">
                                <SmartBidBadge label={d.reviewStatus} />
                              </td>
                              <td className="py-2 pr-3 text-slate-600 dark:text-slate-300 max-w-xs">
                                {d.explanation}
                                {d.pmInvestigationNotes && (
                                  <span className="block text-[11px] text-blue-600 dark:text-blue-400 mt-0.5">
                                    PM: {d.pmInvestigationNotes}
                                  </span>
                                )}
                              </td>
                              {canInvestigateDeviation && (
                                <td className="py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInvestigateTarget(d);
                                      setReviewStatus(d.reviewStatus === 'DETECTED' ? 'UNDER_INVESTIGATION' : d.reviewStatus);
                                      setPmNotes(d.pmInvestigationNotes || '');
                                    }}
                                    className="px-2.5 py-1 rounded-[10px] text-[11px] font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                                  >
                                    Review
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Field Engineer / PM Record Deviation Form */}
      {canReportDeviation && baselines.length > 0 && (
        <form onSubmit={handleRecordDeviation} className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            Report Field Execution Commitment Variance
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">Awarded Project</label>
              <CustomSelect
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full min-w-0 rounded-[14px]"
                options={baselines.map((b) => ({ value: b.projectId, label: `${b.projectCode} — ${b.projectName}` }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">Deviation Type</label>
              <CustomSelect
                value={devType}
                onChange={(e) => setDevType(e.target.value as DeviationType)}
                className="w-full min-w-0 rounded-[14px]"
                options={DEVIATION_TYPES}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">Severity</label>
              <CustomSelect
                value={devSeverity}
                onChange={(e) => setDevSeverity(e.target.value as DeviationSeverity)}
                className="w-full min-w-0 rounded-[14px]"
                options={SEVERITIES}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={promisedVal}
              onChange={(e) => setPromisedVal(e.target.value)}
              placeholder="Promised Value (e.g. 2 Excavators)"
              className="px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={actualVal}
              onChange={(e) => setActualVal(e.target.value)}
              placeholder="Actual Observed Value (e.g. 1 Excavator on site)"
              className="px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={evidenceRef}
              onChange={(e) => setEvidenceRef(e.target.value)}
              placeholder="Site Log / WorkerTrust Attendance Ref (optional)"
              className="px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <textarea
            rows={2}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Factual site inspection observation comparing contractor promise vs actual mobilization..."
            className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />

          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition"
          >
            Log Deviation Notice
          </button>
        </form>
      )}

      {/* Investigate Deviation Modal */}
      <Modal
        isOpen={Boolean(investigateTarget)}
        onClose={() => setInvestigateTarget(null)}
        title={`Review Deviation ${investigateTarget?.deviationCode || ''}`}
        maxWidth="md"
      >
        <form onSubmit={handleInvestigateSubmit} className="space-y-4">
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <p><strong>Type:</strong> {investigateTarget?.deviationType}</p>
            <p><strong>Variance:</strong> {investigateTarget?.promisedValue} → {investigateTarget?.actualValue}</p>
            <p><strong>Site Report:</strong> {investigateTarget?.explanation}</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">Review Outcome</label>
            <CustomSelect
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value)}
              className="w-full min-w-0 rounded-[14px]"
              options={[
                { value: 'UNDER_INVESTIGATION', label: 'Under Investigation' },
                { value: 'EXPLAINED', label: 'Explained by Contractor' },
                { value: 'ACCEPTED_VARIANCE', label: 'Approved Equivalence / Variance' },
                { value: 'RESOLVED', label: 'Resolved — Mobilization Restored' },
              ]}
            />
          </div>
          <textarea
            rows={3}
            required
            value={pmNotes}
            onChange={(e) => setPmNotes(e.target.value)}
            placeholder="Document corrective action notice, contractor response, or verified mobilization proof..."
            className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInvestigateTarget(null)}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
            >
              Save Investigation Decision
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
