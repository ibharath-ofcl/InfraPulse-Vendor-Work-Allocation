import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Check,
  X,
  Cpu,
  Search,
  Activity,
  ShieldCheck,
  RefreshCw,
  Camera,
  ExternalLink,
} from 'lucide-react';
import { PageContainer } from '../components/layout/PageContainer';
import { PageHeader } from '../components/common/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';
import { AuthorizedEvidenceImage } from '../components/evidence/AuthorizedEvidenceImage';
import { qualityService, QualityAssessmentDto } from '../services/qualityService';
import { humanReviewService } from '../services/humanReviewService';
import { HumanReviewDetailDto, ReviewDecisionType } from '../types/humanReview';

export const QualityInspectionPage: React.FC = () => {
  const [assessments, setAssessments] = useState<QualityAssessmentDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewDetail, setReviewDetail] = useState<HumanReviewDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'REQUIRES_HUMAN_REVIEW' | 'PASS' | 'FAIL'>('ALL');
  const [inspectorNotes, setInspectorNotes] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [humanActionNotice, setHumanActionNotice] = useState<{
    type: 'PASS' | 'FAIL' | 'REVIEW_REQUIRED';
    message: string;
    detail?: string;
  } | null>(null);

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const page = await qualityService.listAssessments({
        status: statusFilter,
        search: searchQuery.trim() || undefined,
        page: 0,
        size: 30,
      });
      const items = page.content || [];
      setAssessments(items);
      if (items.length > 0 && (!selectedId || !items.some((i) => i.id === selectedId))) {
        setSelectedId(items[0].id);
      } else if (items.length === 0) {
        setSelectedId(null);
      }
    } catch {
      setErrorMsg('Unable to load AI quality assessments from backend database.');
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery, selectedId]);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const selectedAssessment = useMemo(
    () => assessments.find((i) => i.id === selectedId) || assessments[0] || null,
    [assessments, selectedId]
  );

  useEffect(() => {
    if (!selectedAssessment) {
      setReviewDetail(null);
      return;
    }
    let active = true;
    humanReviewService
      .getReviewForAssessment(selectedAssessment.id)
      .then((detail) => {
        if (active) {
          setReviewDetail(detail);
        }
      })
      .catch(() => {
        if (active) setReviewDetail(null);
      });
    return () => {
      active = false;
    };
  }, [selectedAssessment?.id]);

  const handleDecision = async (decisionType: ReviewDecisionType) => {
    if (!selectedAssessment) return;
    setBusyAction(true);
    setHumanActionNotice(null);
    try {
      const targetReview =
        reviewDetail || (await humanReviewService.getReviewForAssessment(selectedAssessment.id));
      await humanReviewService.recordDecision(targetReview.id, {
        decisionType,
        decisionRationale:
          inspectorNotes.trim() ||
          `Field QA engineer recorded ${decisionType} for ${selectedAssessment.assessmentCode}.`,
        inspectorNotes: inspectorNotes.trim() || undefined,
      });
      setHumanActionNotice({
        type: decisionType === 'APPROVED' ? 'PASS' : decisionType === 'REJECTED' ? 'FAIL' : 'REVIEW_REQUIRED',
        message: `Persisted Human QA Decision (${decisionType}) on ${selectedAssessment.assessmentCode}.`,
        detail: `Work Assignment ${selectedAssessment.assignmentCode} updated in PostgreSQL.`,
      });
      setInspectorNotes('');
      await loadAssessments();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setHumanActionNotice({
        type: 'FAIL',
        message: msg || 'Failed recording human review decision.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleReassess = async () => {
    if (!selectedAssessment) return;
    setBusyAction(true);
    try {
      const next = await qualityService.reassessAssessment(selectedAssessment.id);
      setHumanActionNotice({
        type: 'REVIEW_REQUIRED',
        message: `Reassessment ${next.assessmentCode} generated cleanly (Revision #${next.revisionNumber}).`,
      });
      await loadAssessments();
      setSelectedId(next.id);
    } catch {
      setHumanActionNotice({
        type: 'FAIL',
        message: 'Could not regenerate quality assessment. Verify AI inference records exist.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const flaggedCount = assessments.filter((i) => i.status === 'REQUIRES_HUMAN_REVIEW').length;
  const passedCount = assessments.filter((i) => i.status === 'PASS').length;

  return (
    <PageContainer>
      <PageHeader
        title="AI Visual Quality Assurance & Inspection Queue"
        subtitle="Computer vision inspection findings anchored to PostgreSQL human review & corrective-action workflows."
        badge={
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-700 rounded-full border border-amber-200">
              {flaggedCount} Pending Review
            </span>
            <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
              {passedCount} Passed AI Gate
            </span>
          </div>
        }
      />

      <div className="mb-6 p-3.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Cpu className="w-4 h-4 text-blue-400 shrink-0" />
          <div>
            <div className="font-semibold text-blue-300">
              Live Quality Assessment Engine
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Mandatory human verification governs every AI finding before milestone financial clearance.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1 rounded border border-slate-700">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>Authoritative DB Queue</span>
          </div>
          <button
            type="button"
            onClick={loadAssessments}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 border border-blue-500/40"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync ({assessments.length})</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadAssessments}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {humanActionNotice && (
        <div
          className={`mb-6 p-4 rounded-xl border flex items-start gap-3 ${
            humanActionNotice.type === 'PASS'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : humanActionNotice.type === 'FAIL'
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          {humanActionNotice.type === 'PASS' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : humanActionNotice.type === 'FAIL' ? (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs">
            <p className="font-bold">{humanActionNotice.message}</p>
            {humanActionNotice.detail && <p className="mt-0.5">{humanActionNotice.detail}</p>}
          </div>
          <button type="button" onClick={() => setHumanActionNotice(null)} className="text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Queue Column */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-ink-primary">
                  Inspection Assessments ({assessments.length})
                </h3>
                <p className="text-xs text-ink-secondary">Select a persisted assessment dossier</p>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, vendor, zone..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-surface-border rounded-lg"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'REQUIRES_HUMAN_REVIEW', 'PASS', 'FAIL'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st === 'REQUIRES_HUMAN_REVIEW' ? 'Needs Review' : st}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {loading ? (
                <p className="py-8 text-center text-xs text-ink-muted">Loading assessments...</p>
              ) : assessments.length === 0 ? (
                <p className="py-8 text-center text-xs text-ink-muted">No quality assessments found.</p>
              ) : (
                assessments.map((item) => {
                  const selected = item.id === selectedAssessment?.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all ${
                        selected
                          ? 'bg-blue-50/70 border-blue-400 shadow-sm'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono text-[11px] font-bold text-blue-700">
                          {item.assessmentCode}
                        </span>
                        <StatusBadge status={item.status} size="sm" />
                      </div>
                      <p className="text-xs font-semibold text-ink-primary truncate">
                        {item.workZoneName || item.assignmentCode}
                      </p>
                      <p className="text-[11px] text-ink-secondary truncate">
                        {item.vendorName} • Rev {item.revisionNumber} ({item.findingsCount} findings)
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Detail Column */}
        <div className="lg:col-span-7">
          {!selectedAssessment ? (
            <div className="bg-white rounded-xl p-10 border border-surface-border text-center text-xs text-ink-muted">
              Select a quality assessment from the queue to inspect AI findings and submit human certification.
            </div>
          ) : (
            <div className="bg-white rounded-xl p-5 border border-surface-border shadow-card space-y-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-blue-700">{selectedAssessment.assessmentCode}</span>
                    <StatusBadge status={selectedAssessment.status} size="sm" />
                  </div>
                  <h3 className="text-base font-bold text-ink-primary mt-1">
                    {selectedAssessment.projectName} — {selectedAssessment.workZoneName}
                  </h3>
                  <p className="text-ink-secondary mt-0.5">
                    Contractor: <strong>{selectedAssessment.vendorName}</strong> • Package:{' '}
                    <strong>{selectedAssessment.assignmentCode}</strong> ({selectedAssessment.workType})
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleReassess}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busyAction ? 'animate-spin' : ''}`} />
                  <span>Reassess Package</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-ink-muted uppercase block">Completeness</span>
                  <span className="font-bold text-sm text-ink-primary">
                    {Math.round(selectedAssessment.evidenceCompletenessScore ?? 0)}%
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] text-emerald-700 uppercase block">Passed</span>
                  <span className="font-bold text-sm text-emerald-800">{selectedAssessment.passedCriteriaCount}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                  <span className="text-[10px] text-amber-700 uppercase block">Flagged</span>
                  <span className="font-bold text-sm text-amber-800">{selectedAssessment.flaggedCriteriaCount}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                  <span className="text-[10px] text-rose-700 uppercase block">Failed</span>
                  <span className="font-bold text-sm text-rose-800">{selectedAssessment.failedCriteriaCount}</span>
                </div>
              </div>

              {selectedAssessment.evaluationSummary && (
                <p className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-ink-secondary">
                  {selectedAssessment.evaluationSummary}
                </p>
              )}

              {/* Evidence & AI Vision Detections */}
              {reviewDetail?.evidenceList && reviewDetail.evidenceList.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-ink-primary flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-blue-600" />
                      <span>Site Evidence &amp; AI Vision Overlays ({reviewDetail.evidenceList.length})</span>
                    </h4>
                    <Link
                      to={`/human-review/${reviewDetail.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold text-[11px] transition-colors"
                    >
                      <span>Open Inspection Workspace</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {reviewDetail.evidenceList.map((ev) => (
                      <div key={ev.id} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50/70">
                        <div className="relative h-40 bg-slate-900 overflow-hidden">
                          <AuthorizedEvidenceImage
                            url={ev.previewUrl}
                            alt={ev.originalFileName || ev.evidenceCode}
                            className="w-full h-full object-cover"
                          />
                          {(ev.detections || []).map((det, dIdx) => {
                            if (!det.box2d || det.box2d.length < 4) return null;
                            const [ymin, xmin, ymax, xmax] = det.box2d;
                            return (
                              <div
                                key={dIdx}
                                className="absolute border-2 border-cyan-400 bg-cyan-400/10 pointer-events-none"
                                style={{
                                  top: `${ymin * 100}%`,
                                  left: `${xmin * 100}%`,
                                  width: `${(xmax - xmin) * 100}%`,
                                  height: `${(ymax - ymin) * 100}%`,
                                }}
                              >
                                <span
                                  className={`absolute ${
                                    dIdx % 2 === 0 ? 'top-1 left-1' : 'bottom-1 left-1'
                                  } max-w-full truncate px-1 py-0.5 bg-slate-950/90 text-cyan-200 font-mono text-[9px] font-bold rounded whitespace-nowrap`}
                                >
                                  {det.classLabel} ({Math.round(det.confidence * 100)}%)
                                </span>
                              </div>
                            );
                          })}
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-950/80 text-white font-mono text-[10px] font-bold">
                            {ev.evidenceCode}
                          </span>
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-ink-primary truncate">{ev.evidenceCategory}</span>
                          {typeof ev.aiClarityScore === 'number' && (
                            <span className="text-ink-muted font-mono shrink-0">Clarity: {ev.aiClarityScore.toFixed(1)}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Findings */}
              <div className="space-y-2">
                <h4 className="font-bold text-ink-primary flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Evaluation Findings ({selectedAssessment.findings?.length ?? 0})</span>
                </h4>
                {(selectedAssessment.findings || []).length === 0 ? (
                  <p className="text-ink-muted">No granular findings recorded for this assessment.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedAssessment.findings.map((f) => (
                      <div key={f.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink-primary">{f.title}</span>
                          <StatusBadge status={f.outcome} size="sm" />
                        </div>
                        <p className="text-ink-secondary">{f.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Authoritative Human Decision */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink-primary">Authoritative Field QA Decision</span>
                  {reviewDetail && (
                    <span className="text-[11px] font-mono text-slate-600">
                      Queue: {reviewDetail.reviewCode} ({reviewDetail.status})
                    </span>
                  )}
                </div>

                <textarea
                  rows={2}
                  value={inspectorNotes}
                  onChange={(e) => setInspectorNotes(e.target.value)}
                  placeholder="Record engineering inspection rationale or corrective rework directives..."
                  className="w-full px-3 py-2 border border-surface-border rounded-lg"
                />

                <div className="flex flex-wrap gap-2 justify-end">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleDecision('NEEDS_PHYSICAL_INSPECTION')}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Hold for Physical Measurement
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleDecision('REWORK_REQUIRED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                  >
                    <X className="w-3.5 h-3.5" /> Issue Rework Order
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleDecision('APPROVED')}
                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" /> Certify & Approve Quality
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
};
