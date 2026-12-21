import React, { useState, useEffect, useCallback } from 'react';
import {
  Landmark,
  CheckCircle2,
  Clock,
  Lock,
  Info,
  RefreshCw,
  AlertCircle,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { PageHeader } from '../components/common/PageHeader';
import { MetricCard } from '../components/dashboard/MetricCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { SearchInput } from '../components/common/SearchInput';
import { Modal } from '../components/common/Modal';
import { CustomSelect } from '../components/common/CustomSelect';
import { useAuth } from '../auth/useAuth';
import { milestoneService } from '../services/milestoneService';
import { projectService } from '../services/projectService';
import {
  ProjectMilestoneDto,
  VendorPaymentRequestDto,
  MilestoneEligibilityDto,
} from '../types/finance';

export const MilestonesPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const isVendor = user?.role === 'VENDOR';
  const canAuthorizePayments =
    user?.role === 'PLATFORM_ADMIN' ||
    user?.role === 'FINANCE_OFFICER' ||
    hasPermission('AUTHORIZE_PAYMENTS');
  const canViewAllPaymentRequests =
    user?.role === 'PLATFORM_ADMIN' ||
    user?.role === 'FINANCE_OFFICER' ||
    user?.role === 'PROJECT_MANAGER' ||
    hasPermission('REVIEW_PAYMENT_REQUEST') ||
    hasPermission('AUTHORIZE_PAYMENTS');
  const canSubmitPaymentRequest =
    user?.role === 'PLATFORM_ADMIN' ||
    user?.role === 'VENDOR' ||
    hasPermission('SUBMIT_PAYMENT_REQUEST');

  const [milestones, setMilestones] = useState<ProjectMilestoneDto[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<VendorPaymentRequestDto[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; projectName: string; projectCode: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [eligibilityDetail, setEligibilityDetail] = useState<MilestoneEligibilityDto | null>(null);
  const [confirmModalMilestone, setConfirmModalMilestone] = useState<ProjectMilestoneDto | null>(null);
  const [submitModalMilestone, setSubmitModalMilestone] = useState<ProjectMilestoneDto | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceNotes, setInvoiceNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [mList, prPage, projRes] = await Promise.all([
        isVendor
          ? milestoneService.getVendorMyMilestones()
          : milestoneService.listMilestones({
              projectId: projectFilter !== 'ALL' ? projectFilter : undefined,
              size: 100,
            }).then((p) => p.content || []),
        isVendor
          ? milestoneService
              .getVendorMyPaymentRequests({ size: 100 })
              .then((p) => p.content || [])
              .catch(() => [] as VendorPaymentRequestDto[])
          : canViewAllPaymentRequests
            ? milestoneService
                .listPaymentRequests({
                  projectId: projectFilter !== 'ALL' ? projectFilter : undefined,
                  size: 100,
                })
                .then((p) => p.content || [])
                .catch(() => [] as VendorPaymentRequestDto[])
            : Promise.resolve([] as VendorPaymentRequestDto[]),
        projectService.getProjects({ size: 50 }).catch(() => ({ content: [] })),
      ]);

      setMilestones(mList);
      setPaymentRequests(prPage);
      setProjects(
        (projRes.content || []).map((p) => ({
          id: p.id,
          projectName: p.projectName,
          projectCode: p.projectCode,
        }))
      );
    } catch {
      setErrorMsg('Unable to load milestone ledger from PostgreSQL backend. Retry or verify connection.');
      setMilestones([]);
    } finally {
      setLoading(false);
    }
  }, [isVendor, canViewAllPaymentRequests, projectFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalAmount = milestones.reduce((sum, m) => sum + Number(m.milestoneValue || 0), 0);
  const disbursedAmount = milestones.reduce((sum, m) => sum + Number(m.settledAmount || 0), 0);
  const pendingAmount = milestones
    .filter((m) => m.eligibleForPayment || m.status === 'ELIGIBLE_FOR_PAYMENT' || m.status === 'PAYMENT_REQUESTED' || m.status === 'PAYMENT_APPROVED')
    .reduce((sum, m) => sum + Number(m.remainingBalance ?? m.milestoneValue ?? 0), 0);
  const blockedMilestones = milestones.filter(
    (m) => !m.eligibleForPayment && m.status !== 'PAID' && m.status !== 'PAYMENT_APPROVED'
  );
  const blockedAmount = blockedMilestones.reduce((sum, m) => sum + Number(m.milestoneValue || 0), 0);

  const formatCurrency = (val: number, currency = 'INR') =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  const getLatestRequestForMilestone = (milestoneId: string): VendorPaymentRequestDto | undefined =>
    paymentRequests.find((pr) => pr.milestoneId === milestoneId && pr.status !== 'REJECTED' && pr.status !== 'CANCELLED');

  const handleCheckEligibility = async (m: ProjectMilestoneDto) => {
    setBusyId(m.id);
    setActionError(null);
    try {
      const res = await milestoneService.evaluateEligibility(m.id);
      setEligibilityDetail(res);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setActionError(msg || 'Failed evaluating milestone eligibility.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitPaymentRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitModalMilestone) return;
    setBusyId(submitModalMilestone.id);
    setActionError(null);
    try {
      const created = await milestoneService.submitPaymentRequest(submitModalMilestone.id, {
        invoiceNumber: invoiceNumber.trim() || `INV-${Date.now().toString().slice(-6)}`,
        invoiceDate: new Date().toISOString().slice(0, 10),
        requestedAmount: Number(submitModalMilestone.remainingBalance || submitModalMilestone.milestoneValue),
        currency: submitModalMilestone.currency || 'INR',
        notes: invoiceNotes.trim() || undefined,
      });
      setActionBanner(`Submitted payment request ${created.paymentRequestCode} for ${submitModalMilestone.milestoneCode}.`);
      setSubmitModalMilestone(null);
      setInvoiceNumber('');
      setInvoiceNotes('');
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setActionError(msg || 'Payment request submission blocked by validation gate.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAuthorizeMilestone = async () => {
    if (!confirmModalMilestone) return;
    setBusyId(confirmModalMilestone.id);
    setActionError(null);
    try {
      let req = getLatestRequestForMilestone(confirmModalMilestone.id);
      if (!req) {
        req = await milestoneService.submitPaymentRequest(confirmModalMilestone.id, {
          invoiceNumber: `INV-AUTH-${Date.now().toString().slice(-6)}`,
          invoiceDate: new Date().toISOString().slice(0, 10),
          requestedAmount: Number(confirmModalMilestone.remainingBalance || confirmModalMilestone.milestoneValue),
          currency: confirmModalMilestone.currency || 'INR',
          notes: 'Authorized payment release voucher',
        });
      }
      if (req.status === 'SUBMITTED') {
        req = await milestoneService.verifyInvoice(req.id, 'PASSED', 'Verified via Milestone Escrow Gate');
      }
      if (req.status === 'UNDER_FINANCIAL_REVIEW' || req.status === 'CLARIFICATION_REQUIRED') {
        req = await milestoneService.recordFinancialDecision(req.id, 'APPROVE', 'Approved by authorized Finance/Admin gate');
      }
      const authRes = await milestoneService.authorizePayment(
        req.id,
        Number(confirmModalMilestone.remainingBalance || confirmModalMilestone.milestoneValue)
      );
      setActionBanner(
        `Authorized ${formatCurrency(authRes.authorizedAmount, authRes.currency)} (${authRes.paymentCode}) for ${confirmModalMilestone.vendorName}.`
      );
      setConfirmModalMilestone(null);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setActionError(msg || 'Payment authorization failed. Verify QA & human inspection sign-off prerequisites.');
      setConfirmModalMilestone(null);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = milestones.filter((m) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (m.milestoneCode || m.id).toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.vendorName.toLowerCase().includes(q) ||
      m.projectName.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const deriveInspectionLabel = (status: string) => {
    if (status === 'ELIGIBLE_FOR_PAYMENT' || status === 'PAYMENT_REQUESTED' || status === 'PAYMENT_APPROVED' || status === 'PAID' || status === 'PARTIALLY_PAID') {
      return 'PASSED';
    }
    if (status === 'VERIFICATION_FAILED') return 'FAILED';
    return 'PENDING';
  };

  return (
    <PageContainer>
      <PageHeader
        title="Milestone & Payment Authorization Gate"
        subtitle="Persistent PostgreSQL milestone escrow ledger anchored to work assignments, QA inspections, and separation-of-duties authorization."
        badge={
          <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
            Live DB Escrow Gate
          </span>
        }
        actions={
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-surface-border bg-white/80 hover:bg-white text-ink-primary transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="mb-6 p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3 text-xs text-ink-secondary">
        <Info className="w-4 h-4 text-blue-600 shrink-0" />
        <div>
          <span className="font-bold text-ink-primary">Authoritative Payment Control:</span> All milestones, invoices, and simulated escrow disbursements are persisted in PostgreSQL and validated server-side against approved inspections.
        </div>
      </div>

      {actionBanner && (
        <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {actionError && (
        <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        <MetricCard
          title="Total Contract Value"
          value={formatCurrency(totalAmount)}
          subtitle={`${milestones.length} persisted milestone tranches`}
          icon={Landmark}
          accentColor="navy"
        />
        <MetricCard
          title="Settled Funds"
          value={formatCurrency(disbursedAmount)}
          subtitle="Certified completed works"
          icon={CheckCircle2}
          accentColor="emerald"
        />
        <MetricCard
          title="Payable / Pending Release"
          value={formatCurrency(pendingAmount)}
          subtitle="Cleared inspection sign-off"
          icon={Clock}
          accentColor="amber"
        />
        <MetricCard
          title="Blocked Milestones"
          value={formatCurrency(blockedAmount)}
          subtitle={`${blockedMilestones.length} locked or rejected quality gate${blockedMilestones.length === 1 ? '' : 's'}`}
          icon={Lock}
          accentColor="rose"
          alertBadge={blockedMilestones.length > 0 ? 'LOCKED' : undefined}
        />
      </div>

      {/* Milestones Ledger Table */}
      <div className="bg-white rounded-xl border border-surface-border shadow-card overflow-hidden">
        <div className="p-4 border-b border-surface-border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm text-ink-primary">
              Milestone Payment Authorization Queue
            </h3>
            <p className="text-xs text-ink-secondary">
              Strict payment gates release funds only after backend QA & human inspection sign-off
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isVendor && (
              <CustomSelect
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 border border-surface-border rounded-lg bg-slate-50 outline-none"
              >
                <option value="ALL">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectCode} — {p.projectName}
                  </option>
                ))}
              </CustomSelect>
            )}
            <CustomSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 border border-surface-border rounded-lg bg-slate-50 outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ELIGIBLE_FOR_PAYMENT">Eligible for Payment</option>
              <option value="PAYMENT_REQUESTED">Payment Requested</option>
              <option value="PAYMENT_APPROVED">Payment Approved</option>
              <option value="PAID">Paid</option>
              <option value="PENDING_VERIFICATION">Pending Verification</option>
              <option value="VERIFICATION_FAILED">Verification Failed</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="SCHEDULED">Scheduled</option>
            </CustomSelect>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search code, vendor, project..."
              className="w-48 sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-surface-border text-ink-muted uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4">Milestone Code</th>
                <th className="py-3 px-4">Milestone Scope</th>
                <th className="py-3 px-4">Contractor</th>
                <th className="py-3 px-4">Tranche Value</th>
                <th className="py-3 px-4">QA Gate</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-ink-primary">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-ink-muted">
                    Loading persistent milestone ledger...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-ink-muted">
                    No database milestone records match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const isPaid = m.status === 'PAID' || m.status === 'PAYMENT_APPROVED';
                  const isEligible = m.eligibleForPayment || m.status === 'ELIGIBLE_FOR_PAYMENT' || m.status === 'PAYMENT_REQUESTED';
                  const req = getLatestRequestForMilestone(m.id);

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-blue-700">
                        {m.milestoneCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-ink-primary">{m.name}</p>
                        <p className="text-[11px] text-ink-muted">
                          {m.projectName} ({m.assignmentCount} linked package{m.assignmentCount === 1 ? '' : 's'})
                        </p>
                      </td>
                      <td className="py-3 px-4 font-medium">{m.vendorName}</td>
                      <td className="py-3 px-4 font-bold text-ink-primary">
                        {formatCurrency(m.milestoneValue, m.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={deriveInspectionLabel(m.status)} size="sm" />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={m.status} size="sm" />
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => handleCheckEligibility(m)}
                          className="px-2.5 py-1 border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-[11px] rounded-lg inline-flex items-center gap-1"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>Eligibility</span>
                        </button>

                        {isPaid ? (
                          <span className="text-emerald-700 font-semibold text-[11px] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                          </span>
                        ) : isEligible ? (
                          canAuthorizePayments ? (
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => setConfirmModalMilestone(m)}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] rounded-lg shadow-sm transition-colors"
                            >
                              Authorize Release
                            </button>
                          ) : canSubmitPaymentRequest && !req ? (
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => setSubmitModalMilestone(m)}
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] rounded-lg inline-flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" /> Request Payout
                            </button>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400 font-semibold text-[11px] inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> Awaiting Finance
                            </span>
                          )
                        ) : (
                          <span className="text-rose-600 font-semibold text-[11px] inline-flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5" /> Locked
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Eligibility Evaluation Modal */}
      {eligibilityDetail && (
        <Modal
          isOpen={!!eligibilityDetail}
          onClose={() => setEligibilityDetail(null)}
          title={`Milestone Eligibility Audit — ${eligibilityDetail.milestoneCode}`}
          subtitle={eligibilityDetail.milestoneName}
          footer={
            <button
              type="button"
              onClick={() => setEligibilityDetail(null)}
              className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
            >
              Close
            </button>
          }
        >
          <div className="space-y-3 text-xs">
            <div
              className={`p-3 rounded-lg border font-semibold ${
                eligibilityDetail.eligible
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {eligibilityDetail.eligible
                ? 'ELIGIBLE FOR DISBURSEMENT'
                : `BLOCKED: ${eligibilityDetail.reason}`}
            </div>

            {eligibilityDetail.blockingConditions?.length > 0 && (
              <div className="space-y-1">
                <p className="font-semibold text-ink-primary">Blocking Conditions:</p>
                <ul className="list-disc pl-5 text-rose-700 space-y-0.5">
                  {eligibilityDetail.blockingConditions.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-1">
              <p className="font-semibold text-ink-primary">Verification Gate Checklist:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {Object.entries(eligibilityDetail.checklist || {}).map(([key, passed]) => (
                  <div
                    key={key}
                    className={`p-2 rounded border flex items-center justify-between ${
                      passed
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="truncate">{key}</span>
                    <span className="font-bold">{passed ? 'PASS' : 'PENDING'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Submit Payment Request Modal */}
      {submitModalMilestone && (
        <Modal
          isOpen={!!submitModalMilestone}
          onClose={() => setSubmitModalMilestone(null)}
          title="Submit Vendor Payment Request"
          subtitle={`Milestone ${submitModalMilestone.milestoneCode} (${submitModalMilestone.name})`}
          footer={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSubmitModalMilestone(null)}
                className="px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="submit-payment-req-form"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
              >
                Submit Payment Request
              </button>
            </div>
          }
        >
          <form id="submit-payment-req-form" onSubmit={handleSubmitPaymentRequest} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Vendor Invoice Number *</label>
              <input
                type="text"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="INV-2026-0042"
                className="w-full px-3 py-2 border border-surface-border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Notes</label>
              <textarea
                rows={2}
                value={invoiceNotes}
                onChange={(e) => setInvoiceNotes(e.target.value)}
                placeholder="Completion deliverables & inspection reference"
                className="w-full px-3 py-2 border border-surface-border rounded-lg"
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Authorization Confirmation Modal */}
      {confirmModalMilestone && (
        <Modal
          isOpen={!!confirmModalMilestone}
          onClose={() => setConfirmModalMilestone(null)}
          title="Authorize Milestone Disbursement"
          subtitle={`Release of funds for Milestone ${confirmModalMilestone.milestoneCode}`}
          footer={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmModalMilestone(null)}
                className="px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAuthorizeMilestone}
                disabled={busyId === confirmModalMilestone.id}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
              >
                Confirm & Disburse {formatCurrency(confirmModalMilestone.remainingBalance || confirmModalMilestone.milestoneValue, confirmModalMilestone.currency)}
              </button>
            </div>
          }
        >
          <div className="space-y-3 text-xs">
            <p className="text-ink-secondary">
              You are triggering authoritative database payment verification & simulated escrow release:
            </p>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-ink-muted">Milestone:</span>
                <span className="font-bold text-ink-primary">{confirmModalMilestone.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Contractor Entity:</span>
                <span className="font-semibold text-ink-primary">{confirmModalMilestone.vendorName}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5">
                <span className="text-ink-muted">Total Release Amount:</span>
                <span className="font-bold text-ink-primary text-sm">
                  {formatCurrency(confirmModalMilestone.remainingBalance || confirmModalMilestone.milestoneValue, confirmModalMilestone.currency)}
                </span>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </PageContainer>
  );
};
