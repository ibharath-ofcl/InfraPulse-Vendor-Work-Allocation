import React, { useState } from 'react';
import {
  QrCode,
  LogIn,
  LogOut,
  CheckCircle2,
  XCircle,
  Activity,
  AlertTriangle,
  Printer,
  AlertCircle,
  Navigation,
  Search,
  Upload,
} from 'lucide-react';
import {
  EmergencyHeadcountResponse,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
  SiteAccessScanResult,
  WorkerIncidentDto,
  WorkerSummaryResponse,
} from '../../../types/workertrust';
import { ProjectResponse } from '../../../types/project';
import { WorkZoneItem } from '../../../types/workZone';
import { workertrustService } from '../../../services/workertrustService';
import { WorkerPhotoAvatar } from './WorkerPhotoAvatar';
import { CustomSelect } from '../../../components/common/CustomSelect';

interface GateTerminalPanelProps {
  projects: ProjectResponse[];
  workZones: WorkZoneItem[];
  workers: WorkerSummaryResponse[];
  selectedProject: string;
  selectedZone: string;
  scannerInput: string;
  shiftAuthorizationRef?: string;
  scanResult: SiteAccessScanResult | null;
  scanning: boolean;
  headcount: EmergencyHeadcountResponse | null;
  onProjectChange: (v: string) => void;
  onZoneChange: (v: string) => void;
  onScannerInputChange: (v: string) => void;
  onShiftAuthRefChange?: (v: string) => void;
  onValidateOnly: () => void;
  onCheckIn: (e: React.FormEvent, gps?: { lat: number; lng: number }) => void;
  onCheckOut: (id: string) => void;
  onInspectWorker: (workerId: string) => void;
}

export const GateTerminalPanel: React.FC<GateTerminalPanelProps> = ({
  projects,
  workZones,
  workers,
  selectedProject,
  selectedZone,
  scannerInput,
  shiftAuthorizationRef = '',
  scanResult,
  scanning,
  headcount,
  onProjectChange,
  onZoneChange,
  onScannerInputChange,
  onShiftAuthRefChange,
  onValidateOnly,
  onCheckIn,
  onCheckOut,
  onInspectWorker,
}) => {
  const [workerSearch, setWorkerSearch] = useState('');
  const [useGps, setUseGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [gpsStatus, setGpsStatus] = useState<string>('');

  const handleToggleGps = () => {
    if (useGps) {
      setUseGps(false);
      setGpsCoords(undefined);
      setGpsStatus('');
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus('Device GPS unsupported by browser');
      return;
    }
    setGpsStatus('Acquiring device-reported GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setUseGps(true);
        setGpsStatus(`Device-reported: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
      },
      () => {
        setUseGps(false);
        setGpsCoords(undefined);
        setGpsStatus('Location permission denied or unavailable');
      },
      { timeout: 6000 },
    );
  };

  const quickFilteredWorkers = workerSearch.trim()
    ? workers.filter(
        (w) =>
          w.fullName.toLowerCase().includes(workerSearch.toLowerCase()) ||
          w.workerCode.toLowerCase().includes(workerSearch.toLowerCase()),
      )
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
        <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
          <QrCode className="w-5 h-5 text-blue-600" />
          Gate Terminal &amp; QR Access Scanner
        </h3>
        <p className="text-xs text-ink-muted">
          Scan QR credential or enter Worker ID to validate photo, approval, assignment, and safety training via backend before recording entry.
        </p>

        <form onSubmit={(e) => onCheckIn(e, gpsCoords)} className="space-y-3 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-ink-primary mb-1">Target Project Site *</label>
            <CustomSelect
              required
              value={selectedProject}
              onChange={(e) => onProjectChange(e.target.value)}
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.projectName} ({p.projectCode})</option>
              ))}
            </CustomSelect>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-ink-primary mb-1">Work Zone (Optional)</label>
            <CustomSelect
              value={selectedZone}
              onChange={(e) => onZoneChange(e.target.value)}
              className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
            >
              <option value="">Any authorized zone on project</option>
              {workZones.map((z) => (
                <option key={z.id} value={z.id}>{z.zoneName} ({z.zoneCode})</option>
              ))}
            </CustomSelect>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-ink-primary mb-1">QR Payload / Worker ID *</label>
            <input
              type="text"
              required
              value={scannerInput}
              onChange={(e) => onScannerInputChange(e.target.value)}
              placeholder="INFRAPULSE:WRK:... or INF-WRK-2026-XXXXXX"
              className="w-full text-xs font-mono rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5"
            />
          </div>

          {onShiftAuthRefChange && (
            <div>
              <label className="block text-[11px] font-bold text-ink-primary mb-1">
                Pre-Shift KYC Authorization Ref (Optional)
              </label>
              <input
                type="text"
                value={shiftAuthorizationRef}
                onChange={(e) => onShiftAuthRefChange(e.target.value)}
                placeholder="WORKER-AUTH-2026-XXXXXX (auto-checked if active)"
                className="w-full text-xs font-mono rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2"
              />
            </div>
          )}

          {/* Optional Device-Reported GPS */}
          <div className="p-2.5 rounded-lg border border-surface-border bg-surface-hover/40 flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-ink-secondary">
              <Navigation className="w-3.5 h-3.5 text-blue-600" />
              <span>{gpsStatus || 'Optional GPS (Device-Reported)'}</span>
            </div>
            <button type="button" onClick={handleToggleGps} className="px-2 py-1 rounded bg-surface-card border border-surface-border text-ink-primary font-semibold">
              {useGps ? 'Disable' : 'Attach GPS'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onValidateOnly}
              disabled={scanning || !scannerInput.trim()}
              className="py-2.5 px-3 bg-surface-hover hover:bg-blue-500/10 text-ink-primary border border-surface-border font-bold text-xs rounded-xl disabled:opacity-50"
            >
              Lookup / Verify QR
            </button>
            <button
              type="submit"
              disabled={scanning || !scannerInput.trim()}
              className="py-2.5 px-3 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <LogIn className="w-3.5 h-3.5" />
              {scanning ? 'Checking...' : 'Record Entry'}
            </button>
          </div>
        </form>

        {scanResult && (
          <div className={`mt-3 p-4 rounded-xl border text-xs leading-relaxed ${
            scanResult.allowed
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-200'
              : 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-200'
          }`}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                {scanResult.allowed ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <XCircle className="w-5 h-5 text-red-500" />}
                <span>{scanResult.allowed ? 'VERIFIED / ENTRY ALLOWED' : 'ENTRY BLOCKED'}</span>
              </div>
              {scanResult.workerId && (
                <WorkerPhotoAvatar
                  workerId={scanResult.workerId}
                  fullName={scanResult.fullName}
                  photoReference={scanResult.photoReference}
                  sizeClass="w-10 h-10 text-xs"
                />
              )}
            </div>
            <p className="font-medium">{scanResult.humanReadableReason}</p>
            <div className="mt-2 pt-2 border-t border-surface-border font-mono text-[11px] space-y-0.5">
              <p>Worker: {scanResult.fullName} ({scanResult.workerCode})</p>
              <p>Contractor: {scanResult.vendorName}</p>
              {scanResult.workZoneName && <p>Zone: {scanResult.workZoneName}</p>}
              {scanResult.shiftAuthorizationRef && <p>Shift Auth: {scanResult.shiftAuthorizationRef}</p>}
              {scanResult.blockingReason && <p>Policy Reason: {scanResult.blockingReason}</p>}
            </div>
          </div>
        )}

        {/* Quick Worker Lookup by Name / ID */}
        <div className="pt-3 border-t border-surface-border space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={workerSearch}
              onChange={(e) => setWorkerSearch(e.target.value)}
              placeholder="Find worker by ID or name..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary"
            />
          </div>
          {quickFilteredWorkers.slice(0, 4).map((w) => (
            <div key={w.id} className="p-2 rounded-lg bg-surface-hover/50 flex items-center justify-between text-[11px]">
              <div>
                <span className="font-bold text-ink-primary">{w.fullName}</span>
                <span className="font-mono text-ink-muted ml-1.5">{w.workerCode}</span>
              </div>
              <button
                type="button"
                onClick={() => onScannerInputChange(w.workerCode)}
                className="px-2 py-0.5 rounded bg-blue-600 text-white font-semibold"
              >
                Select
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Currently On-Site Personnel */}
      <div className="lg:col-span-2 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
        <div className="flex items-center justify-between border-b border-surface-border pb-3">
          <div>
            <h3 className="text-sm font-bold text-ink-primary">Currently On-Site Workers</h3>
            <p className="text-xs text-ink-muted">Live active site sessions awaiting exit scan</p>
          </div>
          <span className="px-3 py-1 bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 font-bold text-xs rounded-full">
            {headcount?.totalCheckedIn || 0} On-Site
          </span>
        </div>

        <div className="space-y-3">
          {(headcount?.activePersonnel || []).map((p) => (
            <div key={p.id} className="p-4 bg-surface-hover/40 rounded-xl border border-surface-border flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <WorkerPhotoAvatar workerId={p.workerId} fullName={p.workerName} sizeClass="w-9 h-9 text-xs" />
                <div>
                  <button onClick={() => onInspectWorker(p.workerId)} className="font-bold text-ink-primary hover:text-blue-600 text-left">
                    {p.workerName}
                  </button>
                  <p className="text-[11px] text-ink-muted font-mono">{p.workerCode} — {p.workerRole} — {p.vendorName}</p>
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5">
                    Checked In: {new Date(p.entryTime).toLocaleTimeString()} ({p.workZoneName || 'General Zone'})
                    {p.gpsLatitude != null && ` — GPS (${p.locationSource || 'DEVICE_REPORTED'})`}
                  </p>
                </div>
              </div>

              <button
                onClick={() => onCheckOut(p.id)}
                className="px-3.5 py-1.5 bg-surface-card border border-surface-border hover:bg-surface-hover text-ink-primary text-xs font-bold rounded-lg flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5 text-ink-muted" />
                Record Exit
              </button>
            </div>
          ))}
          {(!headcount || headcount.activePersonnel?.length === 0) && (
            <div className="py-12 text-center text-ink-muted">
              <Activity className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-xs">No workers currently checked in on this project.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EmergencyHeadcountProps {
  headcount: EmergencyHeadcountResponse | null;
}

export const EmergencyHeadcountPanel: React.FC<EmergencyHeadcountProps> = ({ headcount }) => (
  <div className="space-y-6">
    <div className="bg-[#DC2626] text-white p-6 rounded-xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-7 h-7 text-white shrink-0" />
        <div>
          <p className="text-xs text-red-100 font-medium">Emergency Muster Roll Protocol</p>
          <h2 className="text-xl sm:text-2xl font-bold">Emergency Workforce Headcount</h2>
          <p className="text-xs text-red-100 mt-0.5">Verified against active check-ins across worksite zones.</p>
        </div>
      </div>

      <button
        onClick={() => window.print()}
        className="px-4 py-2 bg-white text-red-700 font-bold text-xs rounded-xl shadow hover:bg-red-50 flex items-center gap-2"
      >
        <Printer className="w-4 h-4" />
        Print Roll-Call
      </button>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="bg-surface-card p-5 rounded-xl border border-surface-border shadow-card">
        <span className="text-xs font-bold text-ink-muted uppercase">Total Personnel Present</span>
        <p className="text-3xl font-black text-ink-primary mt-1">{headcount?.totalCheckedIn || 0}</p>
      </div>
      <div className="bg-surface-card p-5 rounded-xl border border-surface-border shadow-card">
        <span className="text-xs font-bold text-ink-muted uppercase">Active Work Zones</span>
        <p className="text-3xl font-black text-blue-600 mt-1">{Object.keys(headcount?.workersByWorkZone || {}).length}</p>
      </div>
      <div className="bg-surface-card p-5 rounded-xl border border-surface-border shadow-card">
        <span className="text-xs font-bold text-ink-muted uppercase">Active Contractors Present</span>
        <p className="text-3xl font-black text-emerald-600 mt-1">{Object.keys(headcount?.workersByVendor || {}).length}</p>
      </div>
    </div>

    <div className="bg-surface-card rounded-2xl border border-surface-border shadow-card overflow-hidden">
      <div className="p-4 bg-surface-hover/50 border-b border-surface-border flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink-primary">Personnel Roster Currently On Site</h3>
        <span className="text-xs font-mono text-ink-muted">As of: {new Date().toLocaleTimeString()}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-hover/70 text-ink-muted font-bold uppercase">
            <tr>
              <th className="py-3 px-4">Worker Code &amp; Name</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Contractor</th>
              <th className="py-3 px-4">Work Zone</th>
              <th className="py-3 px-4">Entry Time</th>
              <th className="py-3 px-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {(headcount?.activePersonnel || []).map((p) => (
              <tr key={p.id} className="hover:bg-surface-hover/40">
                <td className="py-3 px-4 font-bold text-ink-primary">{p.workerName} ({p.workerCode})</td>
                <td className="py-3 px-4 text-ink-secondary">{p.workerRole}</td>
                <td className="py-3 px-4 text-ink-secondary">{p.vendorName}</td>
                <td className="py-3 px-4 text-ink-secondary">{p.workZoneName || 'General Site'}</td>
                <td className="py-3 px-4 font-mono text-ink-muted">{new Date(p.entryTime).toLocaleTimeString()}</td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2.5 py-0.5 bg-red-500/15 text-red-600 dark:text-red-300 font-bold rounded-full text-[10px]">
                    ON SITE
                  </span>
                </td>
              </tr>
            ))}
            {(!headcount || headcount.activePersonnel?.length === 0) && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-ink-muted">Zero personnel recorded on site.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);

interface SafetyIncidentsPanelProps {
  incidents: WorkerIncidentDto[];
  projects: ProjectResponse[];
  workers: WorkerSummaryResponse[];
  canResolve: boolean;
  onRefresh: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const SafetyIncidentsPanel: React.FC<SafetyIncidentsPanelProps> = ({
  incidents,
  projects,
  workers,
  canResolve,
  onRefresh,
  onSuccess,
  onError,
}) => {
  const [projId, setProjId] = useState(projects[0]?.id || '');
  const [workerId, setWorkerId] = useState('');
  const [incType, setIncType] = useState<IncidentType>('SAFETY_VIOLATION');
  const [severity, setSeverity] = useState<IncidentSeverity>('MEDIUM');
  const [desc, setDesc] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resStatus, setResStatus] = useState<IncidentStatus>('RESOLVED');
  const [resNotes, setResNotes] = useState('');

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const inc = await workertrustService.reportIncident({
        projectId: projId || undefined,
        workerId: workerId || undefined,
        incidentType: incType,
        severity,
        description: desc,
        immediateActionTaken: actionTaken || undefined,
      });
      if (evidenceFile) {
        await workertrustService.attachIncidentEvidence(inc.id, evidenceFile);
      }
      setDesc('');
      setActionTaken('');
      setEvidenceFile(null);
      onSuccess(`Incident ${inc.incidentReference} logged for evidence-based investigation & human review.`);
      onRefresh();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { message?: string } } };
      onError(ex.response?.data?.message || 'Failed to report safety incident.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingId) return;
    try {
      await workertrustService.resolveIncident(resolvingId, {
        incidentStatus: resStatus,
        resolution: resNotes,
      });
      setResolvingId(null);
      setResNotes('');
      onSuccess('Incident investigation resolution recorded cleanly.');
      onRefresh();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { message?: string } } };
      onError(ex.response?.data?.message || 'Failed to update incident status.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
        <h3 className="text-sm font-bold text-ink-primary flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500" />
          Report Site Safety Incident
        </h3>
        <p className="text-xs text-ink-muted">
          Incidents require evidence-based review by an authorized manager — no worker is automatically penalized or profiled.
        </p>

        <form onSubmit={handleReport} className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-ink-primary mb-1">Project Site</label>
            <CustomSelect value={projId} onChange={(e) => setProjId(e.target.value)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2">
              <option value="">General Operations</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.projectName} ({p.projectCode})</option>
              ))}
            </CustomSelect>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-ink-primary mb-1">Involved Worker (Optional)</label>
            <CustomSelect value={workerId} onChange={(e) => setWorkerId(e.target.value)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2">
              <option value="">None / General Site</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>{w.fullName} ({w.workerCode})</option>
              ))}
            </CustomSelect>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-ink-primary mb-1">Category *</label>
              <CustomSelect value={incType} onChange={(e) => setIncType(e.target.value as IncidentType)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2">
                <option value="SAFETY_VIOLATION">Safety Violation</option>
                <option value="UNAUTHORIZED_ACCESS">Unauthorized Access</option>
                <option value="ACCIDENT">Worker Injury / Accident</option>
                <option value="MISSING_WORKER">Missing Worker Report</option>
                <option value="EMERGENCY_EVACUATION">Emergency Evacuation</option>
                <option value="EXPIRED_CERTIFICATION">Expired Certification</option>
                <option value="MISSING_PPE">Missing Mandatory PPE</option>
                <option value="EQUIPMENT_MISUSE">Equipment Misuse</option>
                <option value="NEAR_MISS">Near Miss Event</option>
              </CustomSelect>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-ink-primary mb-1">Severity *</label>
              <CustomSelect value={severity} onChange={(e) => setSeverity(e.target.value as IncidentSeverity)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </CustomSelect>
            </div>
          </div>

          <textarea required rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Describe site condition, event timeline, and immediate observations..." className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />
          <input type="text" value={actionTaken} onChange={(e) => setActionTaken(e.target.value)} placeholder="Immediate action taken (optional)" className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2" />

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1 flex items-center gap-1">
              <Upload className="w-3.5 h-3.5 text-blue-600" /> Supporting Photograph / Evidence
            </label>
            <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)} className="w-full text-[11px] text-ink-secondary" />
          </div>

          <button type="submit" disabled={submitting} className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg shadow disabled:opacity-50">
            {submitting ? 'Submitting Report...' : 'Submit Incident Report'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-2 bg-surface-card p-6 rounded-2xl border border-surface-border shadow-card space-y-4">
        <h3 className="text-sm font-bold text-ink-primary">Safety Incident Investigation Log</h3>
        <div className="space-y-3">
          {incidents.map((inc) => (
            <div key={inc.id} className="p-4 bg-surface-hover/40 rounded-xl border border-surface-border space-y-2 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-bold text-red-600 dark:text-red-300 font-mono text-sm">{inc.incidentReference}</span>
                  <span className="ml-2 font-bold text-ink-primary">{inc.incidentType.replace(/_/g, ' ')}</span>
                  <p className="text-ink-muted text-[11px]">
                    {inc.projectName || 'General Site'} {inc.workerName && `— Worker: ${inc.workerName} (${inc.workerCode})`} — Reported by {inc.reportedByName} — {new Date(inc.reportedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 font-bold rounded text-[10px] ${
                    inc.severity === 'CRITICAL' || inc.severity === 'HIGH' ? 'bg-red-500/20 text-red-600 dark:text-red-300' : 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                  }`}>
                    {inc.severity}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-300 font-bold text-[10px]">
                    {inc.incidentStatus.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
              <p className="text-ink-secondary">{inc.description}</p>
              {inc.immediateActionTaken && <p className="text-[11px] text-ink-primary bg-blue-500/10 p-2 rounded-lg"><strong>Action:</strong> {inc.immediateActionTaken}</p>}
              {inc.resolution && <p className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 p-2 rounded-lg"><strong>Resolution ({inc.assignedInvestigatorName || 'Manager'}):</strong> {inc.resolution}</p>}

              {canResolve && inc.incidentStatus !== 'CLOSED' && (
                <div className="pt-1 flex justify-end">
                  <button
                    onClick={() => { setResolvingId(inc.id); setResStatus('RESOLVED'); setResNotes(''); }}
                    className="px-3 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-bold"
                  >
                    Review &amp; Resolve
                  </button>
                </div>
              )}
            </div>
          ))}
          {incidents.length === 0 && (
            <p className="text-xs text-ink-muted text-center py-8">Zero safety incidents recorded.</p>
          )}
        </div>
      </div>

      {resolvingId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-surface-card text-ink-primary rounded-xl shadow-xl max-w-md w-full p-6 border border-surface-border">
            <h3 className="text-base font-bold mb-1">Evidence-Based Incident Review</h3>
            <p className="text-xs text-ink-muted mb-4">Record findings, corrective action, and closure decision.</p>
            <form onSubmit={handleResolveSubmit} className="space-y-3">
              <CustomSelect value={resStatus} onChange={(e) => setResStatus(e.target.value as IncidentStatus)} className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5">
                <option value="UNDER_INVESTIGATION">Under Investigation</option>
                <option value="ACTION_REQUIRED">Corrective Action Required</option>
                <option value="RESOLVED">Resolved — Cleared After Review</option>
                <option value="CLOSED">Closed</option>
              </CustomSelect>
              <textarea required rows={3} value={resNotes} onChange={(e) => setResNotes(e.target.value)} placeholder="Document human investigation outcome..." className="w-full text-xs rounded-lg border border-surface-border bg-surface-card text-ink-primary p-2.5" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setResolvingId(null)} className="px-3 py-1.5 text-xs text-ink-secondary">Cancel</button>
                <button type="submit" className="px-4 py-1.5 bg-[#2563EB] text-white text-xs font-bold rounded-lg">Save Decision</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
