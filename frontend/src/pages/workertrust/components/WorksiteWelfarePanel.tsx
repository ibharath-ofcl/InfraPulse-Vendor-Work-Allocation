import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Flag,
  HeartHandshake,
  RefreshCw,
} from 'lucide-react';
import { useFeedback } from '../../../context/FeedbackContext';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { workerSupportService } from '../../../services/workerSupportService';
import { workZoneService } from '../../../services/workZoneService';
import { ProjectResponse } from '../../../types/project';
import { WorkZoneItem } from '../../../types/workZone';
import {
  FacilityIssueReportItem,
  WelfareComplianceStatus,
  WelfareProvisionStatus,
  WorksiteWelfareChecklistItem,
} from '../../../types/workerSupport';

interface WorksiteWelfarePanelProps {
  projects: ProjectResponse[];
  canSubmitChecklist: boolean;
  canResolveIssues: boolean;
}

const COMPLIANCE_BADGES: Record<WelfareComplianceStatus, string> = {
  COMPLIANT: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  ACTION_REQUIRED: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
  CRITICAL_DEFICIENCY: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
};

export const WorksiteWelfarePanel: React.FC<WorksiteWelfarePanelProps> = ({
  projects,
  canSubmitChecklist,
  canResolveIssues,
}) => {
  const feedback = useFeedback();
  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;

  const [checklists, setChecklists] = useState<WorksiteWelfareChecklistItem[]>([]);
  const [issues, setIssues] = useState<FacilityIssueReportItem[]>([]);
  const [zones, setZones] = useState<WorkZoneItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    () => projects[0]?.id || ''
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [drinkingWaterStatus, setDrinkingWaterStatus] =
    useState<WelfareProvisionStatus>('AVAILABLE_VERIFIED');
  const [sanitationStatus, setSanitationStatus] =
    useState<WelfareProvisionStatus>('AVAILABLE_VERIFIED');
  const [shadedRestArea, setShadedRestArea] = useState(true);
  const [firstAidKit, setFirstAidKit] = useState(true);
  const [govtHospitalPosted, setGovtHospitalPosted] = useState(true);
  const [cscNoticePosted, setCscNoticePosted] = useState(true);
  const [observations, setObservations] = useState('');

  useEffect(() => {
    if (!selectedProjectId && projects[0]?.id) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    if (!selectedProjectId) {
      setZones([]);
      return;
    }
    workZoneService
      .getWorkZones({ projectId: selectedProjectId, size: 50 })
      .then((page) => {
        const res = page.content || [];
        setZones(res);
        setSelectedZoneId((prev) =>
          prev && res.some((z) => z.id === prev) ? prev : res[0]?.id || ''
        );
      })
      .catch(() => setZones([]));
  }, [selectedProjectId]);

  const loadWelfareData = useCallback(async () => {
    setLoading(true);
    try {
      const [cList, issueList] = await Promise.all([
        workerSupportService.listChecklists(),
        workerSupportService.listOperatorIssues(),
      ]);
      setChecklists(cList);
      setIssues(issueList);
    } catch {
      feedbackRef.current.error('Unable to load Worksite Welfare checklists right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWelfareData();
  }, [loadWelfareData]);

  const handleSubmitChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !selectedZoneId) {
      feedbackRef.current.error('Select both a project and a work zone before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      await workerSupportService.submitChecklist({
        projectId: selectedProjectId,
        workZoneId: selectedZoneId,
        drinkingWaterStatus,
        sanitationStatus,
        shadedRestAreaAvailable: shadedRestArea,
        firstAidKitAvailable: firstAidKit,
        nearbyGovtHospitalPosted: govtHospitalPosted,
        cscWelfareNoticePosted: cscNoticePosted,
        observations: observations.trim() || undefined,
      });
      feedbackRef.current.success(
        'Worksite welfare checklist submitted cleanly.',
        'Welfare Checklist Recorded'
      );
      setObservations('');
      await loadWelfareData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to submit worksite welfare checklist.';
      feedbackRef.current.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveIssue = async (issueId: string, resolveSafe: boolean) => {
    setResolvingId(issueId);
    try {
      await workerSupportService.resolveOperatorIssue(issueId, {
        status: resolveSafe ? 'RESOLVED' : 'DISMISSED',
        resolutionNotes: resolveSafe
          ? 'Verified corrected by field/site governance team.'
          : 'Dismissed after site inspection.',
        updatedFacilityStatus: resolveSafe ? 'VERIFIED' : undefined,
      });
      feedbackRef.current.success('Facility safety issue status updated.');
      await loadWelfareData();
    } catch {
      feedbackRef.current.error('Unable to resolve safety issue report.');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink-primary flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-emerald-600" />
            <span>Worksite Welfare Checklists &amp; Facility Safety Governance</span>
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Track potable water, sanitation, first-aid kits, e-Sevai notices, and resolve worker-reported hazards without creating a separate portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/worker-support"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Worker View</span>
          </Link>
          <button
            type="button"
            onClick={() => void loadWelfareData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-surface-hover/50 text-xs font-semibold text-ink-primary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Checklist Submission Form (Admin / PM / Vendor / Field QA) */}
      {canSubmitChecklist && (
        <form
          onSubmit={handleSubmitChecklist}
          className="bg-surface-card rounded-2xl border border-surface-border shadow-card p-5 space-y-4 text-xs"
        >
          <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[#2563EB]" />
            <span>Submit Daily Worksite Welfare Inspection Checklist</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Project</label>
              <CustomSelect
                aria-label="Welfare checklist project"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={projects.map((p) => ({
                  value: p.id,
                  label: `${p.projectCode} · ${p.projectName}`,
                }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Work Zone</label>
              <CustomSelect
                aria-label="Welfare checklist work zone"
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={zones.map((z) => ({
                  value: z.id,
                  label: `${z.zoneCode} · ${z.zoneName}`,
                }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Drinking Water</label>
              <CustomSelect
                aria-label="Drinking water status"
                value={drinkingWaterStatus}
                onChange={(e) =>
                  setDrinkingWaterStatus(e.target.value as WelfareProvisionStatus)
                }
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={[
                  { value: 'AVAILABLE_VERIFIED', label: 'Available & Verified' },
                  { value: 'DEFICIENT', label: 'Deficient' },
                  { value: 'UNAVAILABLE', label: 'Unavailable (Critical)' },
                ]}
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Sanitation / Toilets</label>
              <CustomSelect
                aria-label="Sanitation provision status"
                value={sanitationStatus}
                onChange={(e) =>
                  setSanitationStatus(e.target.value as WelfareProvisionStatus)
                }
                className="w-full rounded-xl px-3 py-2 text-xs min-h-[40px]"
                options={[
                  { value: 'AVAILABLE_VERIFIED', label: 'Available & Verified' },
                  { value: 'DEFICIENT', label: 'Deficient' },
                  { value: 'UNAVAILABLE', label: 'Unavailable (Critical)' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={shadedRestArea}
                onChange={(e) => setShadedRestArea(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>Shaded Rest Area Available</span>
            </label>
            <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={firstAidKit}
                onChange={(e) => setFirstAidKit(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>First-Aid Kit Stocked</span>
            </label>
            <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={govtHospitalPosted}
                onChange={(e) => setGovtHospitalPosted(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>108 / Hospital Notice Posted</span>
            </label>
            <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={cscNoticePosted}
                onChange={(e) => setCscNoticePosted(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>e-Sevai / Welfare Notice Posted</span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label className="block font-semibold text-ink-primary mb-1">Observations</label>
              <input
                type="text"
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Water refill timing, shade tent condition, or action items..."
                className="w-full rounded-xl bg-surface-hover/50 border border-surface-border px-3 py-2 text-ink-primary min-h-[40px]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold min-h-[40px] disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Welfare Checklist'}
            </button>
          </div>
        </form>
      )}

      {/* Checklist Compliance Ledger */}
      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="p-4 border-b border-surface-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink-primary">Worksite Welfare Compliance History ({checklists.length})</h3>
          <span className="text-xs text-ink-muted">Audited &amp; persisted in DB</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-hover/60 text-ink-muted font-semibold border-b border-surface-border">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Project &amp; Zone</th>
                <th className="py-3 px-4">Water</th>
                <th className="py-3 px-4">Sanitation</th>
                <th className="py-3 px-4">Compliance</th>
                <th className="py-3 px-4">Assessed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {checklists.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-muted">
                    No worksite welfare checklists recorded yet.
                  </td>
                </tr>
              ) : (
                checklists.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-hover/35">
                    <td className="py-3 px-4 font-mono font-bold text-ink-primary">{c.checklistCode}</td>
                    <td className="py-3 px-4 text-ink-secondary">
                      {c.projectCode} · {c.workZoneName}
                    </td>
                    <td className="py-3 px-4">{c.drinkingWaterStatus.replace(/_/g, ' ')}</td>
                    <td className="py-3 px-4">{c.sanitationStatus.replace(/_/g, ' ')}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                          COMPLIANCE_BADGES[c.overallComplianceStatus]
                        }`}
                      >
                        {c.overallComplianceStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-ink-muted">{c.assessedByName || 'Officer'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reported Facility Hazard / Safety Queue */}
      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="p-4 border-b border-surface-border flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
            <Flag className="w-4 h-4 text-amber-600" />
            <span>Worker-Reported Facility Safety &amp; Condition Queue ({issues.length})</span>
          </h3>
        </div>
        <div className="divide-y divide-surface-border text-xs">
          {issues.length === 0 ? (
            <p className="p-6 text-center text-ink-muted">
              No facility hazard or non-functional reports submitted.
            </p>
          ) : (
            issues.map((issue) => (
              <div
                key={issue.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-ink-primary">{issue.issueCode}</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold text-[10px]">
                      {issue.issueType.replace(/_/g, ' ')} · {issue.severity}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-hover text-ink-secondary font-semibold text-[10px]">
                      {issue.status}
                    </span>
                  </div>
                  <p className="font-semibold text-ink-primary">{issue.facilityName}</p>
                  <p className="text-ink-secondary">{issue.description}</p>
                </div>

                {canResolveIssues &&
                  (issue.status === 'OPEN' || issue.status === 'IN_REVIEW') && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={resolvingId === issue.id}
                        onClick={() => void handleResolveIssue(issue.id, true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify &amp; Resolve</span>
                      </button>
                      <button
                        type="button"
                        disabled={resolvingId === issue.id}
                        onClick={() => void handleResolveIssue(issue.id, false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-surface-border bg-surface-hover text-ink-primary font-semibold"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Dismiss</span>
                      </button>
                    </div>
                  )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
