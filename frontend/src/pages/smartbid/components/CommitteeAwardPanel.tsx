import React, { useState, useEffect } from 'react';
import {
  Users,
  Lock,
  Unlock,
  Gavel,
  FileDown,
  ShieldAlert,
  CheckCircle2,
  ClipboardCheck,
  AlertTriangle,
} from 'lucide-react';
import { smartbidService } from '../../../services/smartbidService';
import { userService } from '../../../services/userService';
import { projectService } from '../../../services/projectService';
import type { AuthUser } from '../../../types';
import type { ProjectResponse } from '../../../types/project';
import type {
  AwardDecisionStatus,
  BidEvaluationDto,
  CommitteeMemberDto,
  CommitteeRole,
  ContractorBidDto,
  EvaluationDecision,
  TenderAwardDto,
  TenderDetailDto,
} from '../../../types/smartbid';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { Modal } from '../../../components/common/Modal';
import { formatSmartBidCurrency, SmartBidBadge, triggerBlobDownload } from './SmartBidHelpers';

interface CommitteeAwardPanelProps {
  tender: TenderDetailDto | null;
  bids: ContractorBidDto[];
  canManageCommittee: boolean;
  canLoadUserDirectory?: boolean;
  canEvaluateTechnical: boolean;
  canOpenFinancial: boolean;
  canEvaluateFinancial: boolean;
  canManageAward: boolean;
  canViewAudit: boolean;
  onRefresh: () => void;
}

const COMMITTEE_ROLE_OPTIONS = [
  { value: 'TECHNICAL_EVALUATOR', label: 'Technical Evaluator' },
  { value: 'FINANCIAL_EVALUATOR', label: 'Financial Evaluator' },
  { value: 'PROCUREMENT_OFFICER', label: 'Procurement Officer' },
  { value: 'CHAIRPERSON', label: 'Committee Chairperson' },
  { value: 'APPROVING_AUTHORITY', label: 'Approving Authority' },
];

const TECH_DECISION_OPTIONS = [
  { value: 'QUALIFIED', label: 'Qualified (Advance to Financial Envelope)' },
  { value: 'CLARIFICATION_REQUIRED', label: 'Clarification Required' },
  { value: 'NOT_QUALIFIED', label: 'Not Qualified' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
];

const FIN_DECISION_OPTIONS = [
  { value: 'RECOMMENDED', label: 'Recommended for Award' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'QUALIFIED', label: 'Financially Compliant' },
  { value: 'NOT_QUALIFIED', label: 'Financially Non-Compliant' },
];

export const CommitteeAwardPanel: React.FC<CommitteeAwardPanelProps> = ({
  tender,
  bids,
  canManageCommittee,
  canLoadUserDirectory,
  canEvaluateTechnical,
  canOpenFinancial,
  canEvaluateFinancial,
  canManageAward,
  onRefresh,
}) => {
  const canFetchUsers = canLoadUserDirectory ?? canManageAward;
  const [committee, setCommittee] = useState<CommitteeMemberDto[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [award, setAward] = useState<TenderAwardDto | null>(null);
  const [selectedBidId, setSelectedBidId] = useState('');
  const [bidEvaluations, setBidEvaluations] = useState<BidEvaluationDto[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Committee form
  const [newMemberUserId, setNewMemberUserId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<CommitteeRole>('TECHNICAL_EVALUATOR');
  const [coiDeclared, setCoiDeclared] = useState(false);
  const [coiNotes, setCoiNotes] = useState('');

  // Technical evaluation form
  const [techDecision, setTechDecision] = useState<EvaluationDecision>('QUALIFIED');
  const [techRemarks, setTechRemarks] = useState('');
  const [techOverride, setTechOverride] = useState(false);
  const [techOverrideReason, setTechOverrideReason] = useState('');

  // Financial opening modal
  const [openEnvelopeModal, setOpenEnvelopeModal] = useState(false);
  const [openEnvelopeRemarks, setOpenEnvelopeRemarks] = useState('Quorum verified; opening financial envelopes after technical sign-off.');

  // Financial evaluation form
  const [finDecision, setFinDecision] = useState<EvaluationDecision>('RECOMMENDED');
  const [finRemarks, setFinRemarks] = useState('');
  const [finOverrideScore, setFinOverrideScore] = useState('');
  const [finOverrideReason, setFinOverrideReason] = useState('');

  // Award form
  const [awardBidId, setAwardBidId] = useState('');
  const [awardJustification, setAwardJustification] = useState('');
  const [linkProjectId, setLinkProjectId] = useState('');
  const [awardDecision, setAwardDecision] = useState<AwardDecisionStatus>('APPROVED');
  const [confirmAwardModal, setConfirmAwardModal] = useState(false);

  const nonDraftBids = bids.filter((b) => b.status !== 'DRAFT' && b.status !== 'WITHDRAWN');

  useEffect(() => {
    if (!tender) return;
    let active = true;
    const loadCommitteeAndAward = async () => {
      try {
        const members = await smartbidService.listCommittee(tender.id);
        if (active) setCommittee(members);
      } catch {
        if (active) setCommittee([]);
      }
      try {
        const aw = await smartbidService.getAward(tender.id);
        if (active) setAward(aw);
      } catch {
        if (active) setAward(null);
      }
    };
    loadCommitteeAndAward();
    return () => {
      active = false;
    };
  }, [tender?.id]);

  useEffect(() => {
    if (!canManageCommittee && !canManageAward) return;
    let active = true;
    if (canFetchUsers) {
      userService
        .getUsers()
        .then((list) => {
          if (active) {
            setUsers(list.filter((u) => u.role !== 'VENDOR'));
          }
        })
        .catch(() => {
          if (active) setUsers([]);
        });
    } else {
      setUsers([]);
    }
    projectService
      .getProjects({ page: 0, size: 30 })
      .then((page) => {
        if (active) setProjects(page.content || []);
      })
      .catch(() => {
        if (active) setProjects([]);
      });
    return () => {
      active = false;
    };
  }, [canManageCommittee, canManageAward, canFetchUsers]);

  useEffect(() => {
    if (nonDraftBids.length > 0) {
      if (!nonDraftBids.some((b) => b.id === selectedBidId)) {
        setSelectedBidId(nonDraftBids[0].id);
      }
      if (!nonDraftBids.some((b) => b.id === awardBidId)) {
        setAwardBidId(nonDraftBids[0].id);
      }
    } else {
      setSelectedBidId('');
      setAwardBidId('');
    }
  }, [bids]);

  useEffect(() => {
    if (!selectedBidId) {
      setBidEvaluations([]);
      return;
    }
    let active = true;
    smartbidService
      .getBidEvaluations(selectedBidId)
      .then((evals) => {
        if (active) setBidEvaluations(evals);
      })
      .catch(() => {
        if (active) setBidEvaluations([]);
      });
    return () => {
      active = false;
    };
  }, [selectedBidId, tender?.id]);

  if (!tender) {
    return (
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-8 text-center text-sm text-slate-500">
        Select a tender from the top bar or Marketplace to manage the evaluation committee, envelope opening, and award authorization.
      </div>
    );
  }

  const refreshAll = async () => {
    onRefresh();
    try {
      const [members, aw] = await Promise.all([
        smartbidService.listCommittee(tender.id),
        smartbidService.getAward(tender.id).catch(() => null),
      ]);
      setCommittee(members);
      setAward(aw);
      if (selectedBidId) {
        const evals = await smartbidService.getBidEvaluations(selectedBidId).catch(() => []);
        setBidEvaluations(evals);
      }
    } catch {
      // handled gracefully
    }
  };

  const handleAssignMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberUserId) {
      setFeedback({ type: 'error', msg: 'Select an internal staff user to add to the evaluation committee.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await smartbidService.assignCommitteeMember(tender.id, newMemberUserId, newMemberRole);
      setFeedback({ type: 'success', msg: 'Evaluation committee member assigned and audited.' });
      setNewMemberUserId('');
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Unable to assign committee member.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeclareCoi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await smartbidService.declareCoi(
        tender.id,
        coiDeclared,
        coiNotes.trim() || (coiDeclared ? 'Conflict of interest disclosed for manual recusal.' : 'No personal or financial conflict of interest.')
      );
      setFeedback({ type: 'success', msg: 'Conflict-of-interest declaration recorded on immutable committee roster.' });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Failed to record COI declaration (ensure you are assigned to this committee).' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTechnicalEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBidId) return;
    if (techOverride && !techOverrideReason.trim()) {
      setFeedback({ type: 'error', msg: 'An explicit override justification is required when manually adjusting technical outcomes.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await smartbidService.recordTechnicalEvaluation(selectedBidId, {
        decision: techDecision,
        remarks: techRemarks.trim() || 'Technical envelope compliance verified.',
        overrideApplied: techOverride,
        overrideReason: techOverride ? techOverrideReason.trim() : undefined,
      });
      setFeedback({ type: 'success', msg: 'Technical evaluation recorded and logged.' });
      setTechRemarks('');
      setTechOverrideReason('');
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Technical evaluation failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenFinancial = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await smartbidService.openFinancialEnvelope(tender.id, openEnvelopeRemarks.trim() || 'Authorized two-envelope opening.');
      setOpenEnvelopeModal(false);
      setFeedback({ type: 'success', msg: 'Financial envelopes unsealed! Authorized evaluators can now inspect BOQ rates and L1/QCBS totals.' });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Unable to open financial envelopes.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinancialEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBidId) return;
    const parsedScore = finOverrideScore.trim() ? Number(finOverrideScore) : undefined;
    if (parsedScore !== undefined && (!finOverrideReason.trim() || Number.isNaN(parsedScore))) {
      setFeedback({ type: 'error', msg: 'Enter a valid numeric score and mandatory override reason.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await smartbidService.recordFinancialEvaluation(selectedBidId, {
        decision: finDecision,
        remarks: finRemarks.trim() || 'Financial envelope reviewed per published evaluation policy.',
        overrideFinancialScore: parsedScore,
        overrideReason: parsedScore !== undefined ? finOverrideReason.trim() : undefined,
      });
      setFeedback({ type: 'success', msg: 'Financial evaluation recorded.' });
      setFinRemarks('');
      setFinOverrideScore('');
      setFinOverrideReason('');
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Financial evaluation failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecommendAward = async () => {
    if (!awardBidId || !awardJustification.trim()) {
      setFeedback({ type: 'error', msg: 'Select a recommended bid and provide written justification.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const aw = await smartbidService.recommendAward(tender.id, awardBidId, awardJustification.trim());
      setAward(aw);
      setFeedback({ type: 'success', msg: `Award recommendation ${aw.awardNumber} submitted for Approving Authority sign-off.` });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Unable to submit recommendation.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalizeAward = async () => {
    if (!awardBidId || !awardJustification.trim()) {
      setFeedback({ type: 'error', msg: 'Select winning bid and provide formal award justification.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const aw = await smartbidService.finalizeAward(tender.id, {
        selectedBidId: awardBidId,
        decision: awardDecision,
        justification: awardJustification.trim(),
        linkExistingProjectId: linkProjectId || undefined,
      });
      setAward(aw);
      setConfirmAwardModal(false);
      setFeedback({
        type: 'success',
        msg:
          awardDecision === 'APPROVED'
            ? `Award ${aw.awardNumber} APPROVED! Execution Baseline & Vendor Agreement generated.`
            : `Award decision (${awardDecision}) recorded.`,
      });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Award authorization failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const blob = await smartbidService.downloadAwardSummaryPdf(tender.id);
      triggerBlobDownload(blob, `${tender.tenderNumber}-award-summary.pdf`);
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err?.response?.data?.message || 'Award PDF is available once a recommendation or award exists.' });
    }
  };

  return (
    <div className="space-y-5">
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

      {/* Two-Envelope Status Header */}
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-blue-600 dark:text-blue-400">{tender.tenderNumber}</span>
            <SmartBidBadge label={tender.status} />
            <SmartBidBadge label={tender.evaluationPolicyType} />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{tender.title} — Evaluation Committee & Award Authority</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            {tender.financialEnvelopeOpened ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                Financial envelopes unsealed on {tender.financialOpenedAt ? new Date(tender.financialOpenedAt).toLocaleString() : 'record'}.
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                Two-Envelope Confidentiality Active: Financial bids remain sealed until authorized Financial Opening.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!tender.financialEnvelopeOpened && canOpenFinancial && (
            <button
              type="button"
              onClick={() => setOpenEnvelopeModal(true)}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 transition"
            >
              <Unlock className="w-4 h-4" />
              Open Financial Envelopes
            </button>
          )}
          {award && (
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 transition"
            >
              <FileDown className="w-4 h-4" />
              Download Award Summary PDF
            </button>
          )}
        </div>
      </div>

      {/* Committee Roster + COI Declaration */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              Evaluation Committee & COI Roster
            </h3>
            <span className="text-xs text-slate-500">{committee.length} members</span>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {committee.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No evaluation committee members assigned yet.</p>
            ) : (
              committee.map((m) => (
                <div
                  key={m.id}
                  className="rounded-[14px] p-3 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {m.userName} <span className="font-normal text-slate-500">({m.userEmail})</span>
                    </p>
                    <p className="text-[11px] text-slate-500">{m.committeeRole.replace(/_/g, ' ')} • {m.userRole}</p>
                    {m.coiDeclarationNotes && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">{m.coiDeclarationNotes}</p>}
                  </div>
                  <SmartBidBadge label={m.conflictOfInterestDeclared ? 'FAIL_COI_DECLARED' : 'APPROVED_NO_CONFLICT'} />
                </div>
              ))
            )}
          </div>

          {canManageCommittee && (canFetchUsers || users.length > 0) ? (
            <form onSubmit={handleAssignMember} className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Assign Staff to Committee</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <CustomSelect
                  value={newMemberUserId}
                  onChange={(e) => setNewMemberUserId(e.target.value)}
                  className="w-full min-w-0 rounded-[14px]"
                  options={[
                    { value: '', label: 'Select staff member...' },
                    ...users.map((u) => ({ value: u.id, label: `${u.fullName} (${u.role})` })),
                  ]}
                  placeholder="Select staff member"
                />
                <CustomSelect
                  value={newMemberRole}
                  onChange={(e) => setNewMemberRole(e.target.value as CommitteeRole)}
                  className="w-full min-w-0 rounded-[14px]"
                  options={COMMITTEE_ROLE_OPTIONS}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-2 rounded-[14px] text-xs font-semibold bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90 transition"
              >
                Assign Committee Member
              </button>
            </form>
          ) : canManageCommittee ? (
            <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Evaluation committee roster provisioning requires Platform Administration user-directory access.
              </p>
            </div>
          ) : null}
        </div>

        {/* COI Declaration + Award Status Card */}
        <div className="space-y-5">
          <form onSubmit={handleDeclareCoi} className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              Conflict-of-Interest (COI) Self-Declaration
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All committee members must record a signed impartiality declaration before finalizing scoring or award sign-off.
            </p>
            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={coiDeclared}
                  onChange={(e) => setCoiDeclared(e.target.checked)}
                  className="rounded border-slate-300"
                />
                I have a potential Conflict of Interest with a participating bidder (triggers recusal)
              </label>
            </div>
            <input
              type="text"
              value={coiNotes}
              onChange={(e) => setCoiNotes(e.target.value)}
              placeholder="Impartiality statement or conflict disclosure notes..."
              className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-3.5 py-2 rounded-[14px] text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition"
            >
              Submit COI Declaration
            </button>
          </form>

          {award && (
            <div className="bg-surface-card rounded-xl shadow-card p-5 space-y-2 border border-emerald-500/35 bg-emerald-500/5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Gavel className="w-4 h-4 text-emerald-600" />
                  Official Award Record — {award.awardNumber}
                </h3>
                <SmartBidBadge label={award.status} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Selected Contractor</span>
                  <strong className="text-slate-900 dark:text-white">{award.contractorName} ({award.winningBidNumber})</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Approved Contract Value</span>
                  <strong className="text-slate-900 dark:text-white">{formatSmartBidCurrency(award.approvedAmount, award.currency)}</strong>
                </div>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Justification:</strong> {award.justification}
              </p>
              {award.linkedAgreementId && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                  Contract baseline & Finance VendorAgreement automatically provisioned.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Technical & Financial Scoring Console */}
      <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-blue-600" />
              Proposal Evaluation & Audit-Logged Decisions
            </h3>
            <p className="text-xs text-slate-500">Every scoring adjustment and override requires a documented reason.</p>
          </div>
          <div className="w-full md:w-80 min-w-0">
            <CustomSelect
              value={selectedBidId}
              onChange={(e) => setSelectedBidId(e.target.value)}
              className="w-full min-w-0 rounded-[14px]"
              options={
                nonDraftBids.length > 0
                  ? nonDraftBids.map((b) => ({
                      value: b.id,
                      label: `${b.bidNumber} — ${b.contractorName} (${b.status.replace(/_/g, ' ')})`,
                    }))
                  : [{ value: '', label: 'No submitted bids available' }]
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {canEvaluateTechnical && (
            <form onSubmit={handleTechnicalEval} className="rounded-[18px] p-4 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">Envelope A — Technical Evaluation</h4>
                <SmartBidBadge label="PRE_FINANCIAL" />
              </div>
              <CustomSelect
                value={techDecision}
                onChange={(e) => setTechDecision(e.target.value as EvaluationDecision)}
                className="w-full min-w-0 rounded-[14px]"
                options={TECH_DECISION_OPTIONS}
              />
              <textarea
                rows={2}
                value={techRemarks}
                onChange={(e) => setTechRemarks(e.target.value)}
                placeholder="Technical methodology, equipment & eligibility review notes..."
                className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={techOverride} onChange={(e) => setTechOverride(e.target.checked)} />
                Apply Committee Override to automated technical scoring
              </label>
              {techOverride && (
                <input
                  type="text"
                  required
                  value={techOverrideReason}
                  onChange={(e) => setTechOverrideReason(e.target.value)}
                  placeholder="Mandatory technical override justification..."
                  className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900 border border-amber-400 text-slate-900 dark:text-white"
                />
              )}
              <button
                type="submit"
                disabled={submitting || !selectedBidId}
                className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition"
              >
                Save Technical Evaluation
              </button>
            </form>
          )}

          {canEvaluateFinancial && (
            <form onSubmit={handleFinancialEval} className="rounded-[18px] p-4 bg-white/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Envelope B — Financial Evaluation</h4>
                <SmartBidBadge label={tender.financialEnvelopeOpened ? 'OPENED' : 'SEALED'} />
              </div>
              {!tender.financialEnvelopeOpened ? (
                <p className="text-xs text-amber-700 dark:text-amber-300 py-4">
                  Financial evaluation unlocks once an authorized Finance Officer or Admin opens the sealed Financial Envelopes above.
                </p>
              ) : (
                <>
                  <CustomSelect
                    value={finDecision}
                    onChange={(e) => setFinDecision(e.target.value as EvaluationDecision)}
                    className="w-full min-w-0 rounded-[14px]"
                    options={FIN_DECISION_OPTIONS}
                  />
                  <textarea
                    rows={2}
                    value={finRemarks}
                    onChange={(e) => setFinRemarks(e.target.value)}
                    placeholder="BOQ pricing reasonableness & L1/QCBS remarks..."
                    className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={finOverrideScore}
                      onChange={(e) => setFinOverrideScore(e.target.value)}
                      placeholder="Optional override score (0-100)"
                      className="px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={finOverrideReason}
                      onChange={(e) => setFinOverrideReason(e.target.value)}
                      placeholder="Reason if overriding score"
                      className="px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || !selectedBidId}
                    className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition"
                  >
                    Save Financial Evaluation
                  </button>
                </>
              )}
            </form>
          )}
        </div>

        {/* Recorded Evaluations Log */}
        {bidEvaluations.length > 0 && (
          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">Recorded Evaluations for Selected Proposal</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {bidEvaluations.map((ev) => (
                <div key={ev.id} className="rounded-[14px] p-3 text-xs bg-slate-50/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {ev.evaluationStage} — Score {ev.totalScore.toFixed(1)}
                    </span>
                    <SmartBidBadge label={ev.decision} />
                  </div>
                  <p className="text-slate-500">By {ev.evaluatorName} ({ev.evaluatorRole}) • {new Date(ev.evaluatedAt).toLocaleString()}</p>
                  {ev.remarks && <p className="text-slate-700 dark:text-slate-200">{ev.remarks}</p>}
                  {ev.overrideApplied && ev.overrideReason && (
                    <p className="text-amber-700 dark:text-amber-300">Override applied: {ev.overrideReason}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Human Award Decision Governance */}
      {(canManageAward || canEvaluateTechnical || canEvaluateFinancial) && nonDraftBids.length > 0 && (
        <div className="bg-surface-card border border-surface-border rounded-xl shadow-card p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Gavel className="w-4 h-4 text-blue-600" />
              Human Award Recommendation & Final Authorization
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI insights and evaluation matrices support human review only. Final contract award requires explicit human approval and written justification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">Candidate Winning Bid</label>
              <CustomSelect
                value={awardBidId}
                onChange={(e) => setAwardBidId(e.target.value)}
                className="w-full min-w-0 rounded-[14px]"
                options={nonDraftBids.map((b) => ({
                  value: b.id,
                  label: `${b.bidNumber} — ${b.contractorName} (Tech: ${b.technicalTotalScore?.toFixed(1) ?? 'N/A'} | Fin: ${b.financialScore?.toFixed(1) ?? 'Sealed'})`,
                }))}
              />
            </div>

            {canManageAward && (
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">Link to Existing InfraPulse Project (Optional)</label>
                <CustomSelect
                  value={linkProjectId}
                  onChange={(e) => setLinkProjectId(e.target.value)}
                  className="w-full min-w-0 rounded-[14px]"
                  options={[
                    { value: '', label: 'Auto-create or use Tender Project' },
                    ...projects.map((p) => ({ value: p.id, label: `${p.projectCode} — ${p.projectName}` })),
                  ]}
                />
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">Mandatory Award / Recommendation Justification</label>
            <textarea
              rows={2}
              value={awardJustification}
              onChange={(e) => setAwardJustification(e.target.value)}
              placeholder="Document technical qualification, BOQ rate competitiveness, WorkerTrust capacity verification, and committee concurrence..."
              className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRecommendAward}
              disabled={submitting || !tender.financialEnvelopeOpened}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-slate-800 dark:bg-slate-700 text-white hover:opacity-90 disabled:opacity-50 transition"
            >
              Submit Committee Recommendation
            </button>

            {canManageAward && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-48">
                  <CustomSelect
                    value={awardDecision}
                    onChange={(e) => setAwardDecision(e.target.value as AwardDecisionStatus)}
                    className="w-full min-w-0 rounded-[14px]"
                    options={[
                      { value: 'APPROVED', label: 'APPROVE AWARD' },
                      { value: 'CLARIFICATION_REQUESTED', label: 'REQUEST CLARIFICATION' },
                      { value: 'REJECTED', label: 'REJECT RECOMMENDATION' },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmAwardModal(true)}
                  disabled={submitting || !tender.financialEnvelopeOpened}
                  className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition"
                >
                  Execute Final Authority Decision
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Opening Financial Envelopes */}
      <Modal
        isOpen={openEnvelopeModal}
        onClose={() => setOpenEnvelopeModal(false)}
        title="Authorize Two-Envelope Financial Opening"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Unsealing the Financial Envelope permanently exposes quoted BOQ item rates and total contract values to authorized evaluators and Finance Officers, and records an immutable SHA-256 audit event.
          </p>
          <textarea
            rows={3}
            value={openEnvelopeRemarks}
            onChange={(e) => setOpenEnvelopeRemarks(e.target.value)}
            className="w-full px-3 py-2 rounded-[14px] text-xs bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpenEnvelopeModal(false)}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleOpenFinancial}
              disabled={submitting}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
            >
              Confirm & Unseal Financial Bids
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirm Final Award Modal */}
      <Modal
        isOpen={confirmAwardModal}
        onClose={() => setConfirmAwardModal(false)}
        title="Confirm Approving Authority Decision"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            You are about to record decision <strong>{awardDecision}</strong> for <strong>{tender.tenderNumber}</strong>. When approved, InfraPulse automatically freezes the Bid-to-Execution Commitment Baseline and provisions the contract agreement.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmAwardModal(false)}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleFinalizeAward}
              disabled={submitting}
              className="px-4 py-2 rounded-[14px] text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Confirm Official Decision
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
