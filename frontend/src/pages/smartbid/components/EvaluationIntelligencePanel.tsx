import React, { useState } from 'react';
import {
  Brain,
  Lock,
  AlertTriangle,
  HelpCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import type {
  AnomalyReviewStatus,
  BidComparisonRowDto,
  BidIntelligenceSummaryDto,
} from '../../../types/smartbid';
import { Modal } from '../../../components/common/Modal';
import { formatSmartBidCurrency, SmartBidBadge } from './SmartBidHelpers';

interface EvaluationIntelligencePanelProps {
  intelligence: BidIntelligenceSummaryDto | null;
  canReviewAnomaly: boolean;
  onRefresh: () => void;
}

export const EvaluationIntelligencePanel: React.FC<EvaluationIntelligencePanelProps> = ({
  intelligence,
  canReviewAnomaly,
  onRefresh,
}) => {
  const [explainRow, setExplainRow] = useState<BidComparisonRowDto | null>(null);
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});

  if (!intelligence) {
    return (
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-8 text-center text-sm text-slate-500">
        Select a tender with submitted proposals to view AI-Assisted Bid Intelligence, explainable scoring, and anomaly checks.
      </div>
    );
  }

  const handleAnomalyDecision = async (anomalyId: string, status: AnomalyReviewStatus) => {
    await smartbidService.reviewAnomaly(anomalyId, {
      reviewStatus: status,
      officerRemarks: remarkDrafts[anomalyId] || `Reviewed as ${status}`,
    });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header Explanation Banner */}
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            AI Bid Intelligence &amp; Explainable Comparison ({intelligence.tenderNumber})
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{intelligence.scoringMethodologyNote}</p>
        </div>
        <div className="flex items-center gap-2">
          <SmartBidBadge label={intelligence.financialOpened ? 'FINANCIAL_ENVELOPE_OPENED' : 'FINANCIAL_ENVELOPE_SEALED'} />
        </div>
      </div>

      {/* Comparison Matrix */}
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
          Side-by-Side Bid Comparison Matrix
        </h3>
        {intelligence.bidComparisons.length === 0 ? (
          <p className="text-sm text-slate-500">No submitted bids available on this tender yet.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Bid Comparison Matrix" className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3">Contractor &amp; Bid</th>
                  <th className="py-2.5 pr-3">Quoted Price</th>
                  <th className="py-2.5 pr-3">Duration</th>
                  <th className="py-2.5 pr-3">Tech Score</th>
                  <th className="py-2.5 pr-3">Weighted Score</th>
                  <th className="py-2.5 pr-3">Resource Reality</th>
                  <th className="py-2.5 pr-3">Flags</th>
                  <th className="py-2.5">Explainability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {intelligence.bidComparisons.map((row) => (
                  <tr key={row.bidId}>
                    <td className="py-3 pr-3">
                      <p className="font-bold text-slate-900 dark:text-white">{row.contractorName}</p>
                      <p className="text-slate-500">{row.bidNumber} • <SmartBidBadge label={row.status} /></p>
                    </td>
                    <td className="py-3 pr-3">
                      {row.financialVisible && row.quotedTotalAmount !== null ? (
                        <div>
                          <strong className="text-slate-900 dark:text-white">{formatSmartBidCurrency(row.quotedTotalAmount)}</strong>
                          {row.estimateVariancePct !== null && row.estimateVariancePct !== undefined && (
                            <span className="block text-[11px] text-slate-500">{row.estimateVariancePct > 0 ? `+${row.estimateVariancePct}%` : `${row.estimateVariancePct}%`} vs est.</span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold">
                          <Lock className="w-3.5 h-3.5" /> {row.financialRedactionReason || 'Sealed'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3">{row.proposedDurationDays || '-'} days</td>
                    <td className="py-3 pr-3 font-semibold">{row.technicalScore ?? '-'} / 100</td>
                    <td className="py-3 pr-3 font-bold text-blue-600 dark:text-blue-400">{row.weightedTotalScore ?? '-'} / 100</td>
                    <td className="py-3 pr-3"><SmartBidBadge label={row.resourceAdequacyStatus} /></td>
                    <td className="py-3 pr-3">
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">{row.validationFailCount} Fails</span>
                      <span className="block text-amber-600 dark:text-amber-400">{row.anomalyCount} Anomalies</span>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => setExplainRow(row)}
                        className="px-3 py-1.5 rounded-[14px] bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold inline-flex items-center gap-1 hover:bg-blue-500/25"
                      >
                        <HelpCircle className="w-3.5 h-3.5" /> Why this score?
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* AI Evidence-Grounded Findings & Per-Bid Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">AI Decision-Support Findings</h3>
            <span className="text-[11px] font-mono text-slate-500">{intelligence.aiInsights.source}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{intelligence.aiInsights.providerNote}</p>
          <ul className="space-y-2">
            {intelligence.aiInsights.evidenceGroundedFindings.map((f, i) => (
              <li key={i} className="p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-xs">
                {f}
              </li>
            ))}
          </ul>
          <div className="space-y-2 pt-1">
            {intelligence.aiInsights.perBidInsights.map((item) => (
              <div key={item.bidId} className="p-3 rounded-[14px] bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">{item.contractorName} ({item.bidNumber})</p>
                <p className="text-slate-700 dark:text-slate-300">{item.summary}</p>
                {item.strengthsCited.map((s, idx) => (
                  <p key={idx} className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1"><CheckCircle2 className="w-3 h-3 shrink-0" /> {s}</p>
                ))}
                {item.gapsOrWarningsCited.map((g, idx) => (
                  <p key={idx} className="text-amber-700 dark:text-amber-300 flex items-center gap-1"><AlertTriangle className="w-3 h-3 shrink-0" /> {g}</p>
                ))}
                <p className="text-[11px] text-slate-500">Sources: {item.sourceReferences.join(', ')}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Anomaly Detection & Human Review Queue */}
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Price, Schedule &amp; Resource Anomalies ({intelligence.anomalies.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Anomalies flag material deviations or missing breakdowns for officer clarification; they never trigger automatic fraud accusations.
          </p>
          {intelligence.anomalies.length === 0 ? (
            <div className="p-6 text-center text-xs text-emerald-700 dark:text-emerald-300 flex flex-col items-center gap-2">
              <ShieldCheck className="w-6 h-6" /> No bidding anomalies detected on this tender.
            </div>
          ) : (
            <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
              {intelligence.anomalies.map((a) => (
                <div key={a.id} className="p-3.5 rounded-[14px] bg-white/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{a.anomalyCode} • {a.contractorName}</span>
                    <div className="flex gap-1.5">
                      <SmartBidBadge label={a.severity} />
                      <SmartBidBadge label={a.reviewStatus} />
                    </div>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">{a.explanation}</p>
                  <p className="text-[11px] text-slate-500">Observed: {a.observedValue || '-'} | Baseline: {a.baselineValue || '-'} | Source: {a.evidenceReference}</p>
                  {canReviewAnomaly && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        value={remarkDrafts[a.id] || ''}
                        onChange={(e) => setRemarkDrafts((prev) => ({ ...prev, [a.id]: e.target.value }))}
                        placeholder="Officer / contractor clarification note..."
                        className="flex-1 min-w-[160px] px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      />
                      <button type="button" onClick={() => void handleAnomalyDecision(a.id, 'EXPLAINED')} className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold">
                        Mark Explained
                      </button>
                      <button type="button" onClick={() => void handleAnomalyDecision(a.id, 'CLOSED')} className="px-2.5 py-1 rounded bg-slate-700 text-white font-semibold">
                        Close
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Explainable Criterion Score Modal */}
      <Modal
        isOpen={Boolean(explainRow)}
        onClose={() => setExplainRow(null)}
        title={explainRow ? `Why did ${explainRow.contractorName} receive ${explainRow.weightedTotalScore}?` : 'Score Breakdown'}
        maxWidth="lg"
      >
        {explainRow && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-[14px] bg-blue-500/10 border border-blue-500/25">
              {explainRow.rankingBasisNote}
            </div>
            <div className="space-y-2.5">
              {explainRow.criteriaBreakdown.map((c) => (
                <div key={c.criterionId} className="p-3 rounded-[14px] border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>{c.criterionName} (Weight {c.weight}%)</span>
                    <span className="text-blue-600 dark:text-blue-400">Score: {c.evaluatorScore}/100 (+{c.weightedContribution} pts)</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">{c.explanation}</p>
                  <p className="text-[11px] text-slate-500">Evidence: {c.evidenceReference || 'Standard Submission'}</p>
                  {c.missingEvidence && <p className="text-rose-600 dark:text-rose-400">Missing / Gap: {c.missingEvidence}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
