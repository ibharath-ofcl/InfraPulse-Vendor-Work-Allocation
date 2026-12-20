import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  KycAuthorizationStatus,
  VerificationReceiptDto,
  WorkerShiftAuthorizationDto,
  WorkerSummaryResponse,
  WorkerVerifyResponse,
  ShiftAuthorizationValidationResponse,
} from '../../../types/workertrust';
import { ProjectResponse } from '../../../types/project';
import { WorkZoneItem } from '../../../types/workZone';
import { workertrustService } from '../../../services/workertrustService';
import { workZoneService } from '../../../services/workZoneService';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { WorkerKycReceiptDialog } from './WorkerKycReceiptDialog';

interface WorkerKycGovernancePanelProps {
  canReviewOrRevoke: boolean;
  projects: ProjectResponse[];
  workers: WorkerSummaryResponse[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const getStatusBadgeClasses = (status: KycAuthorizationStatus) => {
  switch (status) {
    case 'AUTHORIZED':
    case 'VERIFIED':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'MANUAL_REVIEW_REQUIRED':
    case 'INCONCLUSIVE':
    case 'PENDING':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'REVOKED':
    case 'FAILED':
    case 'EXPIRED':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
    default:
      return 'bg-surface-hover text-ink-secondary border-surface-border';
  }
};

export const WorkerKycGovernancePanel: React.FC<WorkerKycGovernancePanelProps> = ({
  canReviewOrRevoke,
  projects,
  workers,
  onSuccess,
  onError,
}) => {
  const [sessions, setSessions] = useState<WorkerVerifyResponse[]>([]);
  const [authorizations, setAuthorizations] = useState<WorkerShiftAuthorizationDto[]>([]);
  const [sessionFilter, setSessionFilter] = useState<KycAuthorizationStatus | 'ALL'>('ALL');
  const [authFilter, setAuthFilter] = useState<KycAuthorizationStatus | 'ALL'>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Receipt modal state
  const [activeReceipt, setActiveReceipt] = useState<VerificationReceiptDto | null>(null);

  // Manual Review modal state
  const reviewDialogRef = useRef<HTMLDialogElement>(null);
  const reviewTitleId = useId();
  const [reviewSession, setReviewSession] = useState<WorkerVerifyResponse | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [reviewNotes, setReviewNotes] = useState('');
  const [confirmPhysicalPresence, setConfirmPhysicalPresence] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Revoke Authorization modal state
  const revokeDialogRef = useRef<HTMLDialogElement>(null);
  const revokeTitleId = useId();
  const [revokeAuthTarget, setRevokeAuthTarget] = useState<WorkerShiftAuthorizationDto | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [submittingRevoke, setSubmittingRevoke] = useState(false);

  // Quick Authorization Validator state
  const [valWorkerId, setValWorkerId] = useState('');
  const [valProjectId, setValProjectId] = useState('');
  const [valZones, setValZones] = useState<WorkZoneItem[]>([]);
  const [valZoneId, setValZoneId] = useState('');
  const [valAuthRef, setValAuthRef] = useState('');
  const [valResult, setValResult] = useState<ShiftAuthorizationValidationResponse | null>(null);
  const [validating, setValidating] = useState(false);

  const loadGovernanceData = useCallback(async () => {
    setLoading(true);
    try {
      const [sessPage, authPage] = await Promise.all([
        workertrustService.listKycSessions({
          projectId: projectFilter || undefined,
          status: sessionFilter,
          page: 0,
          size: 20,
        }),
        workertrustService.listShiftAuthorizations({
          projectId: projectFilter || undefined,
          status: authFilter,
          page: 0,
          size: 20,
        }),
      ]);
      setSessions(sessPage.content || []);
      setAuthorizations(authPage.content || []);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Unable to load Video KYC sessions and authorizations.');
    } finally {
      setLoading(false);
    }
  }, [projectFilter, sessionFilter, authFilter, onError]);

  useEffect(() => {
    loadGovernanceData();
  }, [loadGovernanceData]);

  useEffect(() => {
    if (!valProjectId && projects.length > 0) {
      setValProjectId(projects[0].id);
    }
  }, [projects, valProjectId]);

  useEffect(() => {
    if (!valProjectId) return;
    workZoneService
      .getWorkZones({ projectId: valProjectId, size: 50 })
      .then((res) => {
        const list = res.content || [];
        setValZones(list);
        if (list.length > 0 && !list.some((z) => z.id === valZoneId)) {
          setValZoneId(list[0].id);
        }
      })
      .catch(() => setValZones([]));
  }, [valProjectId, valZoneId]);

  // Native <dialog> sync for review modal
  useEffect(() => {
    const dialog = reviewDialogRef.current;
    if (!dialog) return;
    if (reviewSession) {
      if (!dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    } else if (dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    }
  }, [reviewSession]);

  // Native <dialog> sync for revoke modal
  useEffect(() => {
    const dialog = revokeDialogRef.current;
    if (!dialog) return;
    if (revokeAuthTarget) {
      if (!dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    } else if (dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    }
  }, [revokeAuthTarget]);

  const handleOpenReceipt = async (refOrSessionId: string, inlineReceipt?: VerificationReceiptDto) => {
    if (inlineReceipt) {
      setActiveReceipt(inlineReceipt);
      return;
    }
    try {
      const receipt = await workertrustService.getKycVerificationReceipt(refOrSessionId);
      setActiveReceipt(receipt);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Verification audit receipt unavailable.');
    }
  };

  const handleSubmitManualReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewSession || !reviewNotes.trim()) {
      onError('Mandatory review rationale notes are required.');
      return;
    }
    setSubmittingReview(true);
    try {
      const issuedAuth = await workertrustService.submitManualKycDecision(reviewSession.sessionId, {
        decision: reviewDecision,
        notes: reviewNotes.trim(),
        confirmPhysicalGatePresence: confirmPhysicalPresence,
      });
      if (issuedAuth) {
        onSuccess(`Manual verification APPROVED. Shift reference ${issuedAuth.publicReference} issued.`);
      } else {
        onSuccess(`Verification session ${reviewSession.sessionReference} marked REJECTED.`);
      }
      setReviewSession(null);
      setReviewNotes('');
      setConfirmPhysicalPresence(false);
      await loadGovernanceData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Unable to submit supervisor decision.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeAuthTarget || !revokeReason.trim()) {
      onError('A revocation reason is mandatory.');
      return;
    }
    setSubmittingRevoke(true);
    try {
      const updated = await workertrustService.revokeShiftAuthorization(
        revokeAuthTarget.publicReference,
        revokeReason.trim(),
      );
      onSuccess(`Shift authorization ${updated.publicReference} revoked cleanly.`);
      setRevokeAuthTarget(null);
      setRevokeReason('');
      await loadGovernanceData();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Failed to revoke shift authorization.');
    } finally {
      setSubmittingRevoke(false);
    }
  };

  const handleValidateReference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valWorkerId || !valProjectId || !valZoneId) {
      onError('Select worker, project, and work zone to validate authorization.');
      return;
    }
    setValidating(true);
    try {
      const res = await workertrustService.validateShiftAuthorization({
        workerId: valWorkerId,
        projectId: valProjectId,
        workZoneId: valZoneId,
        authorizationReference: valAuthRef.trim() || undefined,
      });
      setValResult(res);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      onError(e.response?.data?.message || 'Shift authorization check failed.');
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Filters Bar */}
      <div className="bg-surface-card p-4 rounded-2xl border border-surface-border shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[200px]">
            <CustomSelect
              aria-label="Filter KYC governance by project"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary py-2 px-3"
            >
              <option value="">All Authorized Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectName} ({p.projectCode})
                </option>
              ))}
            </CustomSelect>
          </div>
          <div className="min-w-[190px]">
            <CustomSelect
              aria-label="Filter KYC verification sessions by status"
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value as KycAuthorizationStatus | 'ALL')}
              className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary py-2 px-3"
            >
              <option value="ALL">All Verification Sessions</option>
              <option value="MANUAL_REVIEW_REQUIRED">Manual Review Required</option>
              <option value="INCONCLUSIVE">Inconclusive</option>
              <option value="AUTHORIZED">Authorized</option>
              <option value="FAILED">Failed</option>
              <option value="PENDING">Pending</option>
            </CustomSelect>
          </div>
        </div>

        <button
          type="button"
          onClick={loadGovernanceData}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-surface-hover hover:bg-surface-hover/80 border border-surface-border text-ink-primary text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Records
        </button>
      </div>

      {/* Section 1: Supervisor Manual Review Queue & KYC Attempts */}
      <div className="bg-surface-card rounded-[24px] border border-surface-border shadow-card overflow-hidden">
        <div className="p-5 border-b border-surface-border bg-surface-hover/40 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Pre-Shift Verification Sessions &amp; Manual Review Queue
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Low-light, low-accuracy GPS, or ambiguous frames route cleanly to authorized human review
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-surface-card border border-surface-border text-xs font-semibold text-ink-secondary">
            {sessions.length} records shown
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-hover/60 border-b border-surface-border text-ink-muted font-bold">
              <tr>
                <th className="py-3.5 px-4">Session Ref &amp; Worker</th>
                <th className="py-3.5 px-4">Project / Zone / Shift</th>
                <th className="py-3.5 px-4">Pipeline Checks</th>
                <th className="py-3.5 px-4">Geofence (EPSG:4326)</th>
                <th className="py-3.5 px-4">Overall Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {sessions.map((s) => {
                const needsReview =
                  canReviewOrRevoke &&
                  (s.overallStatus === 'MANUAL_REVIEW_REQUIRED' ||
                    s.overallStatus === 'INCONCLUSIVE' ||
                    s.manualReviewRequired) &&
                  s.reviewStatus !== 'APPROVED' &&
                  s.reviewStatus !== 'REJECTED';

                return (
                  <tr key={s.sessionId} className="hover:bg-surface-hover/35 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-mono font-bold text-ink-primary">{s.sessionReference}</p>
                      <p className="font-semibold text-ink-secondary">{s.workerName}</p>
                      <p className="font-mono text-[11px] text-ink-muted">{s.workerCode}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-ink-primary">{s.projectCode}</p>
                      <p className="text-ink-secondary">{s.zoneCode}</p>
                      <p className="font-mono text-[11px] text-ink-muted">{s.shiftCode}</p>
                    </td>
                    <td className="py-3.5 px-4 space-y-1">
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-surface-hover border border-surface-border text-ink-primary">
                          OCR: {s.ocrStatus || 'N/A'} ({s.maskedDocumentReference || 'No Ref'})
                        </span>
                        <span className="px-2 py-0.5 rounded bg-surface-hover border border-surface-border text-ink-primary">
                          Face: {s.faceMatchTier || s.faceMatchStatus || 'N/A'}
                          {s.faceMatchScore !== undefined && s.faceMatchScore !== null
                            ? ` (${(s.faceMatchScore * 100).toFixed(0)}%)`
                            : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-surface-hover border border-surface-border text-ink-primary">
                          Live: {s.livenessStatus || 'N/A'}
                        </span>
                      </div>
                      {s.blockingOrReviewReasons && s.blockingOrReviewReasons.length > 0 && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          {s.blockingOrReviewReasons[0]}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-ink-primary">
                        {(s.geofenceStatus || 'UNVERIFIED_NO_GPS').replace(/_/g, ' ')}
                      </p>
                      {s.distanceMeters !== undefined && s.distanceMeters !== null && (
                        <p className="text-[11px] text-ink-muted">{s.distanceMeters.toFixed(1)}m from zone</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full font-bold text-[11px] border ${getStatusBadgeClasses(s.overallStatus)}`}
                      >
                        {s.overallStatus.replace(/_/g, ' ')}
                      </span>
                      {s.publicAuthorizationReference && (
                        <p className="font-mono text-[11px] text-blue-600 dark:text-blue-300 mt-1">
                          {s.publicAuthorizationReference}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      {(s.publicAuthorizationReference || s.verificationReceipt) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenReceipt(
                              s.publicAuthorizationReference || s.sessionReference,
                              s.verificationReceipt,
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-surface-hover border border-surface-border hover:bg-blue-500/10 text-ink-primary font-semibold inline-flex items-center gap-1"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      )}
                      {needsReview && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewSession(s);
                            setReviewDecision('APPROVED');
                            setReviewNotes('');
                            setConfirmPhysicalPresence(false);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold"
                        >
                          Review Case
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-muted">
                    No Pre-Shift Video KYC sessions match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Shift Authorizations Registry & Quick Validator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface-card rounded-[24px] border border-surface-border shadow-card overflow-hidden">
          <div className="p-5 border-b border-surface-border bg-surface-hover/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Issued Shift Authorizations
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Shift-bound RS256 credentials enforcing gate entry, evidence upload, and work execution
              </p>
            </div>
            <div className="min-w-[160px]">
              <CustomSelect
                aria-label="Filter shift authorizations by status"
                value={authFilter}
                onChange={(e) => setAuthFilter(e.target.value as KycAuthorizationStatus | 'ALL')}
                className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary py-1.5 px-3"
              >
                <option value="ALL">All Statuses</option>
                <option value="AUTHORIZED">Authorized</option>
                <option value="REVOKED">Revoked</option>
                <option value="EXPIRED">Expired</option>
              </CustomSelect>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-hover/60 border-b border-surface-border text-ink-muted font-bold">
                <tr>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Worker &amp; Scope</th>
                  <th className="py-3 px-4">Expires</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {authorizations.map((a) => (
                  <tr key={a.id} className="hover:bg-surface-hover/35 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-mono font-bold text-ink-primary">{a.publicReference}</p>
                      <p className="font-mono text-[10px] text-ink-muted">Key {a.signingKeyVersion}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-ink-primary">
                        {a.workerName} ({a.workerCode})
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        {a.projectCode} / {a.zoneCode} / {a.shiftCode}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-ink-secondary">
                      {new Date(a.expiresAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] border ${getStatusBadgeClasses(a.status)}`}
                      >
                        {a.status}
                      </span>
                      {a.revocationReason && (
                        <p className="text-[11px] text-red-600 dark:text-red-300 mt-0.5">
                          {a.revocationReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenReceipt(a.publicReference, a.receipt)}
                        className="px-2.5 py-1.5 rounded-xl bg-surface-hover border border-surface-border text-ink-primary font-semibold"
                      >
                        Receipt
                      </button>
                      {canReviewOrRevoke && a.status === 'AUTHORIZED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRevokeAuthTarget(a);
                            setRevokeReason('');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-700 dark:text-red-300 font-semibold inline-flex items-center gap-1"
                        >
                          <Ban className="w-3 h-3" />
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {authorizations.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-ink-muted">
                      No shift authorizations recorded for current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Card: Server-Side Shift Token / Reference Validator */}
        <div className="bg-surface-card p-5 rounded-[24px] border border-surface-border shadow-card space-y-4">
          <div>
            <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Shift Authorization Validator
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Validate a worker reference against project, work zone, expiry, and revocation registry
            </p>
          </div>

          <form onSubmit={handleValidateReference} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-ink-secondary mb-1">Worker *</label>
              <CustomSelect
                required
                value={valWorkerId}
                onChange={(e) => setValWorkerId(e.target.value)}
                className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
              >
                <option value="">Select worker...</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.fullName} ({w.workerCode})
                  </option>
                ))}
              </CustomSelect>
            </div>
            <div>
              <label className="block font-semibold text-ink-secondary mb-1">Project *</label>
              <CustomSelect
                required
                value={valProjectId}
                onChange={(e) => setValProjectId(e.target.value)}
                className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectName} ({p.projectCode})
                  </option>
                ))}
              </CustomSelect>
            </div>
            <div>
              <label className="block font-semibold text-ink-secondary mb-1">Work Zone *</label>
              <CustomSelect
                required
                value={valZoneId}
                onChange={(e) => setValZoneId(e.target.value)}
                className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2"
              >
                <option value="">Select work zone...</option>
                {valZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.zoneName} ({z.zoneCode})
                  </option>
                ))}
              </CustomSelect>
            </div>
            <div>
              <label className="block font-semibold text-ink-secondary mb-1">
                Authorization Reference (Optional)
              </label>
              <input
                type="text"
                value={valAuthRef}
                onChange={(e) => setValAuthRef(e.target.value)}
                placeholder="WORKER-AUTH-2026-..."
                className="w-full text-xs font-mono rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2.5"
              />
            </div>

            <button
              type="submit"
              disabled={validating || !valWorkerId || !valProjectId || !valZoneId}
              className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs disabled:opacity-50"
            >
              {validating ? 'Validating on Backend...' : 'Validate Authorization'}
            </button>
          </form>

          {valResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                valResult.valid
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-200'
                  : 'bg-red-500/10 border-red-500/35 text-red-700 dark:text-red-200'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {valResult.valid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-500" />
                )}
                <span>{valResult.valid ? 'VALID SHIFT AUTHORIZATION' : `BLOCKED (${valResult.status})`}</span>
              </div>
              {valResult.blockingReason && <p>{valResult.blockingReason}</p>}
              {valResult.publicReference && (
                <p className="font-mono text-[11px]">Ref: {valResult.publicReference}</p>
              )}
              {valResult.receipt && (
                <button
                  type="button"
                  onClick={() => setActiveReceipt(valResult.receipt!)}
                  className="mt-1 px-2.5 py-1 rounded-lg bg-surface-card border border-surface-border text-ink-primary font-semibold text-[11px]"
                >
                  Open SHA-256 Receipt
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Native <dialog>: Manual Supervisor Review */}
      <dialog
        ref={reviewDialogRef}
        aria-labelledby={reviewTitleId}
        onClose={() => setReviewSession(null)}
        onClick={(e) => {
          if (e.target === reviewDialogRef.current) setReviewSession(null);
        }}
        className="infrapulse-native-dialog m-auto w-full max-w-lg rounded-[24px] bg-surface-card text-ink-primary border border-surface-border shadow-modal p-0 overflow-hidden"
      >
        {reviewSession && (
          <form onSubmit={handleSubmitManualReview} className="text-xs">
            <div className="px-6 py-4 bg-surface-hover/50 border-b border-surface-border flex items-center justify-between">
              <div>
                <h3 id={reviewTitleId} className="text-sm font-bold text-ink-primary">
                  Supervisor Verification Review
                </h3>
                <p className="text-[11px] text-ink-muted font-mono">{reviewSession.sessionReference}</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewSession(null)}
                aria-label="Close review modal"
                className="p-1.5 rounded-xl text-ink-muted hover:text-ink-primary hover:bg-surface-hover"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-surface-hover/40 border border-surface-border space-y-1">
                <p className="font-bold text-ink-primary">
                  {reviewSession.workerName} ({reviewSession.workerCode})
                </p>
                <p className="text-ink-secondary">
                  {reviewSession.projectCode} / {reviewSession.zoneCode} / {reviewSession.shiftCode}
                </p>
                {reviewSession.blockingOrReviewReasons?.length > 0 && (
                  <p className="text-amber-700 dark:text-amber-300 font-medium">
                    Reason flagged: {reviewSession.blockingOrReviewReasons.join('; ')}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-ink-secondary mb-1.5">Supervisor Decision *</label>
                <CustomSelect
                  value={reviewDecision}
                  onChange={(e) => setReviewDecision(e.target.value as 'APPROVED' | 'REJECTED')}
                  className="w-full text-xs rounded-xl border border-surface-border bg-surface-card text-ink-primary p-2.5"
                >
                  <option value="APPROVED">Approve Verification &amp; Issue Shift Authorization</option>
                  <option value="REJECTED">Reject Verification Session</option>
                </CustomSelect>
              </div>

              {reviewDecision === 'APPROVED' && reviewSession.geofenceStatus !== 'VERIFIED' && (
                <label className="p-3 rounded-xl border border-amber-500/35 bg-amber-500/10 flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmPhysicalPresence}
                    onChange={(e) => setConfirmPhysicalPresence(e.target.checked)}
                    className="mt-0.5 rounded text-blue-600"
                  />
                  <span className="text-ink-primary leading-relaxed">
                    <span className="font-bold flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-amber-600" />
                      Confirm Physical Gate Presence
                    </span>
                    Required to authorize when device GPS is unavailable, low-accuracy, or outside zone polygon.
                  </span>
                </label>
              )}

              <div>
                <label className="block font-bold text-ink-secondary mb-1.5">
                  Mandatory Verification Rationale *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Document visual inspection findings, physical ID comparison, or gate confirmation..."
                  className="w-full rounded-xl border border-surface-border bg-surface-card text-ink-primary p-3"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-surface-hover/40 border-t border-surface-border flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setReviewSession(null)}
                className="px-4 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview || !reviewNotes.trim()}
                className={`px-4 py-2 rounded-xl text-white font-bold disabled:opacity-50 ${
                  reviewDecision === 'APPROVED'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {submittingReview ? 'Recording...' : reviewDecision === 'APPROVED' ? 'Confirm Approval' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        )}
      </dialog>

      {/* Native <dialog>: Revoke Authorization */}
      <dialog
        ref={revokeDialogRef}
        aria-labelledby={revokeTitleId}
        onClose={() => setRevokeAuthTarget(null)}
        onClick={(e) => {
          if (e.target === revokeDialogRef.current) setRevokeAuthTarget(null);
        }}
        className="infrapulse-native-dialog m-auto w-full max-w-md rounded-[24px] bg-surface-card text-ink-primary border border-surface-border shadow-modal p-0 overflow-hidden"
      >
        {revokeAuthTarget && (
          <form onSubmit={handleSubmitRevoke} className="text-xs">
            <div className="px-6 py-4 bg-surface-hover/50 border-b border-surface-border flex items-center justify-between">
              <div>
                <h3 id={revokeTitleId} className="text-sm font-bold text-ink-primary">
                  Revoke Shift Authorization
                </h3>
                <p className="text-[11px] font-mono text-ink-muted">{revokeAuthTarget.publicReference}</p>
              </div>
              <button
                type="button"
                onClick={() => setRevokeAuthTarget(null)}
                aria-label="Close revoke modal"
                className="p-1.5 rounded-xl text-ink-muted hover:text-ink-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3">
              <p className="text-ink-secondary leading-relaxed">
                Revoking this credential immediately blocks gate check-in, geo-tagged evidence submission, and shift execution for{' '}
                <strong className="text-ink-primary">{revokeAuthTarget.workerName}</strong>.
              </p>
              <div>
                <label className="block font-bold text-ink-secondary mb-1">Revocation Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                  placeholder="Specify safety concern, PPE non-compliance, or shift cancellation..."
                  className="w-full rounded-xl border border-surface-border bg-surface-card text-ink-primary p-3"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-surface-hover/40 border-t border-surface-border flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setRevokeAuthTarget(null)}
                className="px-4 py-2 rounded-xl bg-surface-card border border-surface-border text-ink-primary font-semibold"
              >
                Keep Active
              </button>
              <button
                type="submit"
                disabled={submittingRevoke || !revokeReason.trim()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold disabled:opacity-50"
              >
                {submittingRevoke ? 'Revoking...' : 'Revoke Credential'}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <WorkerKycReceiptDialog receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
};
