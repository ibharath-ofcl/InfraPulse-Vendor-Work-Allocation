import React, { useState, useEffect } from 'react';
import { ShieldCheck, CheckCircle2, AlertTriangle, Link2 } from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import type { TenderAuditEventDto, TenderDetailDto } from '../../../types/smartbid';
import { SmartBidBadge } from './SmartBidHelpers';

interface SmartBidAuditPanelProps {
  tender: TenderDetailDto | null;
}

export const SmartBidAuditPanel: React.FC<SmartBidAuditPanelProps> = ({ tender }) => {
  const [events, setEvents] = useState<TenderAuditEventDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyReport, setVerifyReport] = useState<Record<string, unknown> | null>(null);
  const [filterText, setFilterText] = useState('');

  const loadEvents = async () => {
    setLoading(true);
    try {
      const list = await smartbidService.listAuditEvents(tender?.id);
      setEvents(list);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setVerifyReport(null);
    loadEvents();
  }, [tender?.id]);

  const handleVerifyChain = async () => {
    if (!tender) return;
    setVerifying(true);
    try {
      const res = await smartbidService.verifyAuditChain(tender.id);
      setVerifyReport(res);
    } catch (err: any) {
      setVerifyReport({
        valid: false,
        error: err?.response?.data?.message || 'Unable to verify audit chain.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const filtered = events.filter((e) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      e.action.toLowerCase().includes(q) ||
      (e.actorName || '').toLowerCase().includes(q) ||
      (e.eventData || '').toLowerCase().includes(q)
    );
  });

  const isChainValid = verifyReport ? Boolean(verifyReport.valid ?? verifyReport.chainValid ?? !verifyReport.error) : null;

  return (
    <div className="space-y-5">
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-ink-primary flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#2563EB] dark:text-blue-400 shrink-0" />
            Tamper-Evident SHA-256 Procurement Audit Ledger
          </h2>
          <p className="text-xs text-ink-secondary mt-1">
            Append-only cryptographic hash chain recording tender publication, bid timestamps, COI declarations, envelope openings, evaluations, awards, and deviations.
          </p>
        </div>
        {tender && (
          <button
            type="button"
            onClick={handleVerifyChain}
            disabled={verifying}
            className="px-4 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(5,150,105,0.3)] flex items-center gap-1.5 shrink-0 transition cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {verifying ? 'Verifying Chain...' : `Verify ${tender.tenderNumber} Chain`}
          </button>
        )}
      </div>

      {verifyReport && (
        <div
          className={`rounded-3xl p-4 text-xs border flex items-start gap-2.5 ${
            isChainValid
              ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30'
          }`}
        >
          {isChainValid ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
          <div className="space-y-1">
            <p className="font-bold">
              {isChainValid ? 'SHA-256 Chain Integrity Verified — Zero Tampering Detected' : 'Chain Verification Warning'}
            </p>
            <pre className="text-[11px] font-mono whitespace-pre-wrap opacity-90">
              {JSON.stringify(verifyReport, null, 2)}
            </pre>
          </div>
        </div>
      )}

      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by action, actor, or payload..."
            className="liquid-glass-pill-input w-full sm:w-80 px-4 py-2 rounded-full text-xs text-ink-primary placeholder:text-ink-muted"
          />
          <span className="text-xs text-slate-500">{filtered.length} audit records</span>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500 py-6 text-center">Loading SHA-256 ledger...</p>
        ) : filtered.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">No audit events recorded for the current filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                  <th className="py-2 pr-3">Seq</th>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Hash Chain (Prev → Curr)</th>
                  <th className="py-2">Event Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {filtered.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 pr-3 font-mono text-slate-500">#{ev.sequenceNumber}</td>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {new Date(ev.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3">
                      <span className="font-semibold text-slate-900 dark:text-white block">{ev.actorName || 'System'}</span>
                      <span className="text-[11px] text-slate-500">{ev.actorRole || 'AUTOMATED'}</span>
                    </td>
                    <td className="py-2 pr-3">
                      <SmartBidBadge label={ev.action} />
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      <span title={ev.previousHash}>{ev.previousHash.slice(0, 10)}...</span> →{' '}
                      <strong title={ev.currentHash} className="text-blue-600 dark:text-blue-400">
                        {ev.currentHash.slice(0, 12)}...
                      </strong>
                    </td>
                    <td className="py-2 text-slate-700 dark:text-slate-300 max-w-md break-words">
                      {ev.eventData}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
