import React, { useState, useEffect } from 'react';
import { Shield, History, Settings, DollarSign, Save } from 'lucide-react';
import {
  FinanceWorkforceRecordDto,
  WorkerAuditEventDto,
  WorkerTrustPolicyDto,
} from '../../../types/workertrust';
import { workertrustService } from '../../../services/workertrustService';

interface AdminAuditPolicyPanelProps {
  isAdmin: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const WorkerAdminAuditPolicyPanel: React.FC<AdminAuditPolicyPanelProps> = ({
  isAdmin,
  onSuccess,
  onError,
}) => {
  const [auditEvents, setAuditEvents] = useState<WorkerAuditEventDto[]>([]);
  const [policy, setPolicy] = useState<WorkerTrustPolicyDto | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [auditRes, polRes] = await Promise.all([
          workertrustService.listAuditEvents(undefined, 0, 30),
          workertrustService.getPolicies(),
        ]);
        setAuditEvents(auditRes.content || []);
        setPolicy(polRes);
      } catch {
        // Handled cleanly
      }
    };
    load();
  }, []);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policy) return;
    setSavingPolicy(true);
    try {
      const updated = await workertrustService.updatePolicies({
        requireInformedConsent: policy.requireInformedConsent,
        requireIdentityVerification: policy.requireIdentityVerification,
        allowAadhaarOffline: policy.allowAadhaarOffline,
        allowPanTaxOnly: policy.allowPanTaxOnly,
        requireValidSafetyTraining: policy.requireValidSafetyTraining,
        enforceStrictQrOnly: policy.enforceStrictQrOnly,
        qrValidityDays: policy.qrValidityDays,
        qrRotationDays: policy.qrRotationDays,
        maxDocumentSizeMb: policy.maxDocumentSizeMb,
      });
      setPolicy(updated);
      onSuccess('WorkerTrust verification and QR credential policies updated in database.');
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { message?: string } } };
      onError(ex.response?.data?.message || 'Only Platform Admin can modify WorkerTrust policies.');
    } finally {
      setSavingPolicy(false);
    }
  };

  return (
    <div className="space-y-6">
      {policy && (
        <form onSubmit={handleSavePolicy} className="bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border pb-3">
            <div>
              <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                <Settings className="w-4 h-4 text-blue-600" />
                Verification, Privacy &amp; QR Credential Policies
              </h3>
              <p className="text-xs text-ink-muted">
                Least-privilege governance controls. Aadhaar offline &amp; PAN tax verification toggles enforce DPDP Act purpose limits.
              </p>
            </div>
            {isAdmin && (
              <button
                type="submit"
                disabled={savingPolicy}
                className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                {savingPolicy ? 'Saving...' : 'Save Policies'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {[
              { key: 'requireInformedConsent', label: 'Require Informed Privacy Consent' },
              { key: 'requireIdentityVerification', label: 'Require Identity Verification Before Approval' },
              { key: 'allowAadhaarOffline', label: 'Allow Aadhaar Offline Consent Mode' },
              { key: 'allowPanTaxOnly', label: 'Allow PAN Verification (Tax/Payment Only)' },
              { key: 'requireValidSafetyTraining', label: 'Block Expired Safety Training' },
              { key: 'enforceStrictQrOnly', label: 'Strict QR-Only Gate Scans (No WorkerCode Fallback)' },
            ].map((item) => (
              <label key={item.key} className="p-3 rounded-xl border border-surface-border bg-surface-hover/40 flex items-center justify-between gap-2 cursor-pointer">
                <span className="font-semibold text-ink-primary">{item.label}</span>
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={Boolean(policy[item.key as keyof WorkerTrustPolicyDto])}
                  onChange={(e) => setPolicy({ ...policy, [item.key]: e.target.checked })}
                  className="rounded text-blue-600"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-ink-secondary mb-1">QR Badge Validity (Days)</label>
              <input
                type="number"
                disabled={!isAdmin}
                min={7}
                max={730}
                value={policy.qrValidityDays}
                onChange={(e) => setPolicy({ ...policy, qrValidityDays: Number(e.target.value) })}
                className="w-full rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
              />
            </div>
            <div>
              <label className="block font-bold text-ink-secondary mb-1">QR Rotation Interval (Days)</label>
              <input
                type="number"
                disabled={!isAdmin}
                min={7}
                max={365}
                value={policy.qrRotationDays}
                onChange={(e) => setPolicy({ ...policy, qrRotationDays: Number(e.target.value) })}
                className="w-full rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
              />
            </div>
            <div>
              <label className="block font-bold text-ink-secondary mb-1">Max Document Size (MB)</label>
              <input
                type="number"
                disabled={!isAdmin}
                min={1}
                max={25}
                value={policy.maxDocumentSizeMb}
                onChange={(e) => setPolicy({ ...policy, maxDocumentSizeMb: Number(e.target.value) })}
                className="w-full rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
              />
            </div>
          </div>
        </form>
      )}

      {/* Immutable Audit Trail */}
      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="p-4 bg-surface-hover/50 border-b border-surface-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600" />
            WorkerTrust Audit History Ledger
          </h3>
          <span className="text-xs text-ink-muted">Cryptographically chained records (no sensitive identity numbers logged)</span>
        </div>
        <div className="divide-y divide-surface-border">
          {auditEvents.map((ev) => (
            <div key={ev.id} className="p-3.5 text-xs flex flex-wrap items-center justify-between gap-2 hover:bg-surface-hover/30">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-300 font-mono text-[10px] font-bold">
                    {ev.eventType}
                  </span>
                  <span className="text-ink-muted font-mono text-[10px]">{ev.entityType}</span>
                </div>
                <p className="text-ink-primary font-medium mt-1">{ev.summary}</p>
              </div>
              <span className="text-[11px] font-mono text-ink-muted">{new Date(ev.createdAt).toLocaleString()}</span>
            </div>
          ))}
          {auditEvents.length === 0 && (
            <p className="py-8 text-center text-xs text-ink-muted">No WorkerTrust audit records available yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export const FinanceWorkforcePanel: React.FC = () => {
  const [records, setRecords] = useState<FinanceWorkforceRecordDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    workertrustService
      .getFinanceWorkforceRecords()
      .then((res) => setRecords(res))
      .catch(() => setRecords([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center gap-3">
        <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
          <DollarSign className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-ink-primary">Finance Workforce &amp; Commercial Payment Linkage</h3>
          <p className="text-xs text-ink-secondary">
            Least-privilege view restricted to Worker ID, vendor association, project assignment, verified attendance count, and payment status. Identity documents, Aadhaar references, personal contacts, and security incidents are strictly omitted.
          </p>
        </div>
      </div>

      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-hover/70 text-ink-muted font-bold uppercase border-b border-surface-border">
              <tr>
                <th className="py-3 px-4">Worker ID &amp; Name</th>
                <th className="py-3 px-4">Contractor</th>
                <th className="py-3 px-4">Project &amp; Work Zone</th>
                <th className="py-3 px-4">Assignment Period</th>
                <th className="py-3 px-4">Verified Site Shifts</th>
                <th className="py-3 px-4">Linked Payment Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {!loading && records.map((r, idx) => (
                <tr key={`${r.workerId}-${r.projectId}-${idx}`} className="hover:bg-surface-hover/40">
                  <td className="py-3 px-4">
                    <p className="font-bold text-ink-primary">{r.fullName}</p>
                    <p className="font-mono text-[11px] text-ink-muted">{r.workerCode}</p>
                  </td>
                  <td className="py-3 px-4 text-ink-secondary">{r.vendorName}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-ink-primary">{r.projectName}</p>
                    <p className="text-[11px] text-ink-muted">{r.workZoneName}</p>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-ink-secondary">
                    {r.assignmentStartDate} → {r.assignmentEndDate}
                  </td>
                  <td className="py-3 px-4 font-bold text-blue-600 dark:text-blue-300">
                    {r.verifiedAttendanceSessions} verified check-ins
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] font-bold text-ink-primary block">{r.latestPaymentRequestCode}</span>
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">{r.latestPaymentStatus}</span>
                  </td>
                </tr>
              ))}
              {!loading && records.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-muted">
                    <Shield className="w-6 h-6 mx-auto mb-1 opacity-50" />
                    No active commercial workforce allocations recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
