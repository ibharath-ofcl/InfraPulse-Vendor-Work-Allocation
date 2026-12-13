import React, { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  Bell,
  CheckCircle2,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Clock,
} from 'lucide-react';
import { OperationalAlertItem } from '../../types/commandCenter';
import { APPLE_EASE, APPLE_SPRING } from '../common/MotionPrimitives';

interface Props {
  alerts: OperationalAlertItem[];
  userRole: string;
  onAcknowledge: (alertId: string, comment?: string) => Promise<void>;
  onResolve: (alertId: string, comment: string) => Promise<void>;
  onOpenProject?: (projectId: string) => void;
}

const SEVERITY_BADGE: Record<string, string> = {
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300',
  HIGH: 'bg-amber-100 text-amber-900 border-amber-300',
  MEDIUM: 'bg-blue-50 text-blue-800 border-blue-200',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  INFO: 'bg-slate-50 text-slate-600 border-slate-200',
};

const STATUS_BADGE: Record<string, string> = {
  OPEN: 'bg-rose-50 text-rose-700 border-rose-200',
  ACKNOWLEDGED: 'bg-amber-50 text-amber-800 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const CommandCenterAlertsPanel: React.FC<Props> = ({
  alerts,
  userRole,
  onAcknowledge,
  onResolve,
  onOpenProject,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [resolvingAlert, setResolvingAlert] = useState<OperationalAlertItem | null>(null);
  const [resolutionInput, setResolutionInput] = useState('');
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const canActOnAlert = (alert: OperationalAlertItem, resolveAction: boolean): boolean => {
    if (userRole === 'PLATFORM_ADMIN' || userRole === 'PROJECT_MANAGER') return true;
    if (userRole === 'FIELD_ENGINEER') {
      return ['SAFETY_INCIDENT', 'WORKER_ACCESS_VIOLATION', 'EXPIRED_CERTIFICATION', 'REPEATED_QUALITY_FAILURE'].includes(alert.category);
    }
    if (userRole === 'FINANCE_OFFICER' && !resolveAction) {
      return alert.category === 'DELAYED_MILESTONE';
    }
    return false;
  };

  const visibleAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (severityFilter !== 'ALL' && a.severity !== severityFilter) return false;
      return true;
    });
  }, [alerts, statusFilter, severityFilter]);

  const handleAck = async (alert: OperationalAlertItem) => {
    setActionError(null);
    setSubmittingId(alert.id);
    try {
      await onAcknowledge(alert.id, 'Acknowledged via Command Center alerts monitor.');
    } catch (err: any) {
      setActionError(err?.response?.data?.message || 'Unable to acknowledge alert.');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingAlert) return;
    const trimmed = resolutionInput.trim();
    if (!trimmed) {
      setActionError('Resolution note is required.');
      return;
    }
    setActionError(null);
    setSubmittingId(resolvingAlert.id);
    try {
      await onResolve(resolvingAlert.id, trimmed);
      setResolvingAlert(null);
      setResolutionInput('');
    } catch (err: any) {
      setActionError(err?.response?.data?.message || 'Unable to resolve alert.');
    } finally {
      setSubmittingId(null);
    }
  };

  const openCount = alerts.filter((a) => a.status !== 'RESOLVED').length;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#2563EB]" />
            Operational Alerts &amp; Escalations
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              {openCount} Active
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Aggregated across dependency blockers, delayed milestones, quality failures, safety incidents, and certifications
          </p>
        </div>

        <LayoutGroup id="cc-alerts-filter-tabs">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(['ALL', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const).map((st) => {
              const selected = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`relative px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                    selected
                      ? 'text-white border-transparent'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="cc-alerts-active-pill"
                      transition={APPLE_SPRING}
                      className="absolute inset-0 rounded-lg bg-[#2563EB] shadow-xs z-0"
                    />
                  )}
                  <span className="relative z-10">{st}</span>
                </button>
              );
            })}
            <select
              aria-label="Filter alerts by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </LayoutGroup>
      </div>

      {actionError && (
        <div role="alert" className="mx-5 mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {actionError}
        </div>
      )}

      {visibleAlerts.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No operational alerts match the selected filter view.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[430px] overflow-y-auto custom-scrollbar flex-1">
          {visibleAlerts.map((alert) => {
            const isExpanded = expandedId === alert.id;
            const busy = submittingId === alert.id;
            return (
              <div key={alert.id} className="p-4 sm:px-5 space-y-2 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${SEVERITY_BADGE[alert.severity] || SEVERITY_BADGE.INFO}`}>
                        {alert.severity}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {alert.sourceModule}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${STATUS_BADGE[alert.status] || STATUS_BADGE.OPEN}`}>
                        {alert.status}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">{alert.alertCode}</span>
                    </div>

                    <p className="text-xs font-bold text-slate-900">{alert.title}</p>
                    <p className="text-xs text-slate-600">{alert.message}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
                      {alert.projectName && (
                        <button
                          type="button"
                          onClick={() => alert.projectId && onOpenProject?.(alert.projectId)}
                          className="text-[#2563EB] hover:underline font-medium"
                        >
                          Project: {alert.projectCode || alert.projectName}
                        </button>
                      )}
                      {alert.workZoneName && <span>Zone: {alert.workZoneName}</span>}
                      <span>Owner: {alert.responsiblePersonName}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(alert.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Alert Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {alert.status === 'OPEN' && canActOnAlert(alert, false) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAck(alert)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-50 inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Acknowledge
                      </button>
                    )}

                    {alert.status !== 'RESOLVED' && canActOnAlert(alert, true) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setResolvingAlert(alert);
                          setResolutionInput('');
                          setActionError(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resolve
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : alert.id)}
                      className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200 inline-flex items-center gap-1"
                    >
                      History ({alert.resolutionHistory.length})
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: APPLE_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                        {alert.resolutionNotes && (
                          <p className="font-semibold text-emerald-800">
                            Resolution Summary ({alert.resolvedByName || 'Operator'}): {alert.resolutionNotes}
                          </p>
                        )}
                        {alert.resolutionHistory.map((h) => (
                          <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 border-t border-slate-200/60 pt-1">
                            <span>
                              <strong>{h.actionType}</strong> by {h.actorName} ({h.actorRole}): {h.comment || 'Recorded'}
                            </span>
                            <span className="font-mono text-slate-500">{new Date(h.createdAt).toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* Resolution Modal */}
      {resolvingAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-alert-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleResolveSubmit}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h4 id="resolve-alert-title" className="text-sm font-bold text-slate-900">
                  Resolve Operational Alert
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">{resolvingAlert.title}</p>
              </div>
            </div>

            <div>
              <label htmlFor="resolution-note-input" className="block text-xs font-semibold text-slate-700 mb-1">
                Mandatory Resolution Notes *
              </label>
              <textarea
                id="resolution-note-input"
                rows={3}
                required
                value={resolutionInput}
                onChange={(e) => setResolutionInput(e.target.value)}
                placeholder="Document corrective verification or recovery action taken..."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResolvingAlert(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingId === resolvingAlert.id}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
              >
                Confirm Resolution
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
