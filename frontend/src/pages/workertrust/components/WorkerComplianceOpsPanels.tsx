import React from 'react';
import {
  UserCheck,
  CheckCircle2,
  MapPin,
  Ban,
  RotateCcw,
  FileText,
  Shield,
  Trash2,
} from 'lucide-react';
import { WorkerSummaryResponse } from '../../../types/workertrust';
import { ProjectResponse } from '../../../types/project';
import { WorkZoneItem } from '../../../types/workZone';
import { WorkerPhotoAvatar } from './WorkerPhotoAvatar';
import { CustomSelect } from '../../../components/common/CustomSelect';

interface ApprovalQueueProps {
  workers: WorkerSummaryResponse[];
  onInspectWorker: (id: string) => void;
}

export const WorkerApprovalQueuePanel: React.FC<ApprovalQueueProps> = ({ workers, onInspectWorker }) => {
  const queueWorkers = workers.filter(
    (w) =>
      w.currentStatus === 'PENDING_REVIEW' ||
      w.currentStatus === 'UNDER_VERIFICATION' ||
      w.currentStatus === 'REQUIRES_CORRECTION',
  );

  return (
    <div className="space-y-4">
      <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/20 rounded-lg text-amber-600 dark:text-amber-300">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink-primary">Project Manager Worker Approval Queue</h3>
            <p className="text-xs text-ink-secondary">
              Verify submitted documents, identity status, qualifications, and safety training before authorizing site eligibility &amp; QR badges.
            </p>
          </div>
        </div>
        <span className="px-3 py-1 bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-xs rounded-full border border-amber-500/30">
          {queueWorkers.length} Awaiting Decision
        </span>
      </div>

      <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-hover/70 border-b border-surface-border text-ink-muted font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Worker &amp; ID</th>
                <th className="py-3 px-4">Vendor &amp; Trade</th>
                <th className="py-3 px-4">ID Verification</th>
                <th className="py-3 px-4">Certs &amp; Safety</th>
                <th className="py-3 px-4">Documents</th>
                <th className="py-3 px-4">Registered</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {queueWorkers.map((w) => (
                <tr key={w.id} className="hover:bg-surface-hover/40 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <WorkerPhotoAvatar workerId={w.id} fullName={w.fullName} photoReference={w.photoReference} sizeClass="w-8 h-8 text-xs" />
                      <div>
                        <p className="font-bold text-ink-primary">{w.fullName}</p>
                        <p className="font-mono text-[11px] text-ink-muted">{w.workerCode}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-ink-primary">{w.vendorName}</p>
                    <p className="text-[11px] text-ink-muted">{w.jobRole.replace(/_/g, ' ')}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      w.identityVerificationStatus === 'VERIFIED'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    }`}>
                      {w.identityVerificationStatus || 'PENDING'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-ink-primary font-semibold">{w.activeCertificationsCount} Valid</span>
                    <span className="text-ink-muted block text-[10px]">Training: {w.safetyTrainingStatus || 'NONE'}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-ink-primary">{w.documentsCount ?? 0} uploaded</span>
                    {(w.pendingDocumentsCount ?? 0) > 0 && (
                      <span className="block text-[10px] text-amber-600 dark:text-amber-400">
                        {w.pendingDocumentsCount} pending review
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-ink-muted">
                    {new Date(w.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => onInspectWorker(w.id)}
                      className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-[11px] rounded-lg"
                    >
                      Inspect Docs &amp; Decide
                    </button>
                  </td>
                </tr>
              ))}
              {queueWorkers.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ink-muted">
                    <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
                    <p className="text-sm font-bold text-ink-primary">Approval Queue Clear</p>
                    <p className="text-xs">All submitted workers have been reviewed.</p>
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

interface IdentityAndDocReviewProps {
  mode: 'identity' | 'documents';
  workers: WorkerSummaryResponse[];
  onInspectWorker: (id: string) => void;
}

export const WorkerVerificationSummaryPanel: React.FC<IdentityAndDocReviewProps> = ({
  mode,
  workers,
  onInspectWorker,
}) => (
  <div className="space-y-4">
    <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-300">
          {mode === 'identity' ? <Shield className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
        </div>
        <div>
          <h3 className="text-sm font-bold text-ink-primary">
            {mode === 'identity' ? 'Identity Verification & Consent Registry' : 'Verification Document Vault Review'}
          </h3>
          <p className="text-xs text-ink-secondary">
            {mode === 'identity'
              ? 'Privacy-conscious verification tracker. Masked references only; external UIDAI/PAN checks operate via manual inspection until authorized credentials are configured.'
              : 'Inspect uploaded PDF/image certificates and photo IDs stored securely in the WorkerTrust vault.'}
          </p>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {workers.map((w) => (
        <div key={w.id} className="bg-surface-card p-4 rounded-xl border border-surface-border shadow-card flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <WorkerPhotoAvatar workerId={w.id} fullName={w.fullName} photoReference={w.photoReference} />
              <div>
                <h4 className="text-xs font-bold text-ink-primary">{w.fullName}</h4>
                <p className="text-[11px] font-mono text-ink-muted">{w.workerCode}</p>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              w.identityVerificationStatus === 'VERIFIED'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
            }`}>
              {w.identityVerificationStatus || 'PENDING'}
            </span>
          </div>

          <div className="text-[11px] text-ink-secondary space-y-1">
            <p><strong>Contractor:</strong> {w.vendorName}</p>
            <p><strong>Documents Uploaded:</strong> {w.documentsCount ?? 0} ({w.pendingDocumentsCount ?? 0} pending)</p>
            <p><strong>Safety Training:</strong> {w.safetyTrainingStatus || 'NONE'}</p>
          </div>

          <button
            onClick={() => onInspectWorker(w.id)}
            className="w-full py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold"
          >
            {mode === 'identity' ? 'Open Identity Verification' : 'Open Document Vault'}
          </button>
        </div>
      ))}
    </div>
  </div>
);

interface AssignmentsPanelProps {
  workers: WorkerSummaryResponse[];
  projects: ProjectResponse[];
  workZones: WorkZoneItem[];
  assignWorkerId: string;
  assignProjId: string;
  assignZoneId: string;
  assignStartDate: string;
  assignEndDate: string;
  submittingAssign: boolean;
  onWorkerChange: (v: string) => void;
  onProjectChange: (v: string) => void;
  onZoneChange: (v: string) => void;
  onStartDateChange: (v: string) => void;
  onEndDateChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onInspectWorker: (id: string) => void;
  onCancelWorkerActiveAssignment: (workerId: string) => void;
}

export const WorkerAssignmentsPanel: React.FC<AssignmentsPanelProps> = ({
  workers,
  projects,
  workZones,
  assignWorkerId,
  assignProjId,
  assignZoneId,
  assignStartDate,
  assignEndDate,
  submittingAssign,
  onWorkerChange,
  onProjectChange,
  onZoneChange,
  onStartDateChange,
  onEndDateChange,
  onSubmit,
  onInspectWorker,
  onCancelWorkerActiveAssignment,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
    <div className="lg:col-span-1 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
      <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
        <MapPin className="w-4 h-4 text-blue-600" />
        Assign Approved Worker to Work Zone
      </h3>
      <p className="text-xs text-ink-muted">
        Backend validates manager approval, identity verification, valid safety training, vendor-project link, and non-overlapping schedules.
      </p>

      <form onSubmit={onSubmit} className="space-y-3 pt-2">
        <div>
          <label className="block text-[11px] font-bold text-ink-primary mb-1">Approved / Eligible Worker *</label>
          <CustomSelect
            required
            value={assignWorkerId}
            onChange={(e) => onWorkerChange(e.target.value)}
            className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
          >
            <option value="">Select Worker...</option>
            {workers.filter((w) => w.currentStatus === 'APPROVED' || w.currentStatus === 'ASSIGNED').map((w) => (
              <option key={w.id} value={w.id}>{w.fullName} ({w.workerCode}) - {w.jobRole}</option>
            ))}
          </CustomSelect>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-ink-primary mb-1">Project Corridor *</label>
          <CustomSelect
            required
            value={assignProjId}
            onChange={(e) => onProjectChange(e.target.value)}
            className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
          >
            <option value="">Select Project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.projectName} ({p.projectCode})</option>
            ))}
          </CustomSelect>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-ink-primary mb-1">Work Zone *</label>
          <CustomSelect
            required
            value={assignZoneId}
            onChange={(e) => onZoneChange(e.target.value)}
            className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
          >
            <option value="">Select Work Zone...</option>
            {workZones.map((z) => (
              <option key={z.id} value={z.id}>{z.zoneName} ({z.zoneCode})</option>
            ))}
          </CustomSelect>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-bold text-ink-primary mb-1">Start Date *</label>
            <input type="date" required value={assignStartDate} onChange={(e) => onStartDateChange(e.target.value)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-ink-primary mb-1">End Date *</label>
            <input type="date" required value={assignEndDate} onChange={(e) => onEndDateChange(e.target.value)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />
          </div>
        </div>

        <button
          type="submit"
          disabled={submittingAssign}
          className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs rounded-lg shadow transition-all disabled:opacity-50"
        >
          {submittingAssign ? 'Validating & Assigning...' : 'Confirm Zone Assignment'}
        </button>
      </form>
    </div>

    <div className="lg:col-span-2 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
      <h3 className="text-sm font-bold text-ink-primary">Active Worker Zone Assignments</h3>
      <div className="space-y-3">
        {workers.filter((w) => w.activeWorkZoneName).map((w) => (
          <div key={w.id} className="p-4 bg-surface-hover/40 rounded-xl border border-surface-border flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <h4 className="font-bold text-ink-primary">{w.fullName} ({w.workerCode})</h4>
              <p className="text-ink-secondary mt-0.5">
                <strong>Zone:</strong> {w.activeWorkZoneName} &bull; <strong>Project:</strong> {w.activeProjectName}
              </p>
              <p className="text-ink-muted font-mono text-[11px] mt-0.5">Contractor: {w.vendorName}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => onInspectWorker(w.id)} className="px-2.5 py-1 rounded-lg border border-surface-border bg-surface-card text-ink-primary font-semibold">
                Profile
              </button>
              <button
                onClick={() => onCancelWorkerActiveAssignment(w.id)}
                className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-600 dark:text-red-300 font-bold inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
          </div>
        ))}
        {workers.filter((w) => w.activeWorkZoneName).length === 0 && (
          <p className="text-xs text-ink-muted italic text-center py-8">No workers currently allocated to active work zones.</p>
        )}
      </div>
    </div>
  </div>
);

interface SuspendedWorkersPanelProps {
  workers: WorkerSummaryResponse[];
  onInspectWorker: (id: string) => void;
}

export const SuspendedWorkersPanel: React.FC<SuspendedWorkersPanelProps> = ({ workers, onInspectWorker }) => {
  const suspended = workers.filter((w) => w.currentStatus === 'SUSPENDED' || w.isSuspended);
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-red-500/20 text-red-600 dark:text-red-300">
            <Ban className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink-primary">Suspended Workers Registry</h3>
            <p className="text-xs text-ink-secondary">
              Workers with active site access blocks and revoked QR credentials. Reinstatement requires documented manager review.
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-700 dark:text-red-300 font-bold text-xs">
          {suspended.length} Suspended
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {suspended.map((w) => (
          <div key={w.id} className="bg-surface-card p-5 rounded-xl border border-red-500/30 shadow-card flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <WorkerPhotoAvatar workerId={w.id} fullName={w.fullName} photoReference={w.photoReference} />
              <div>
                <h4 className="text-sm font-bold text-ink-primary">{w.fullName}</h4>
                <p className="text-xs font-mono text-ink-muted">{w.workerCode} &bull; {w.vendorName}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-300 text-[10px] font-bold">
                  SITE ACCESS BLOCKED
                </span>
              </div>
            </div>
            <button
              onClick={() => onInspectWorker(w.id)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Review / Reinstate
            </button>
          </div>
        ))}
        {suspended.length === 0 && (
          <div className="col-span-full py-12 text-center bg-surface-card rounded-2xl border border-surface-border text-ink-muted">
            <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
            <p className="text-sm font-bold text-ink-primary">No Active Worker Suspensions</p>
          </div>
        )}
      </div>
    </div>
  );
};
