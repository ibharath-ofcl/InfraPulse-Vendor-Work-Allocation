import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageSquarePlus,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  Send,
  RefreshCw,
} from 'lucide-react';
import { publicVisionService } from '../../services/publicVisionService';
import {
  CitizenReportCategory,
  CitizenReportPriority,
  PublicCitizenReport,
  PublicProjectCard,
} from '../../types/publicVision';
import { LiquidSpotlightCard } from '../common/MotionPrimitives';
import { CustomSelect } from '../common/CustomSelect';
import { Link } from 'react-router-dom';

const CATEGORY_OPTIONS: Array<{ value: CitizenReportCategory; label: string }> = [
  { value: 'ROAD_DAMAGE', label: 'Road / Surface Damage' },
  { value: 'SAFETY_HAZARD', label: 'Barricade / Safety Hazard' },
  { value: 'DRAINAGE_BLOCK', label: 'Drainage / Waterlogging' },
  { value: 'WATER_LEAK', label: 'Water Pipeline Leak' },
  { value: 'SIGNAL_OUTAGE', label: 'Traffic Signal / Lighting Outage' },
  { value: 'NOISE_DUST', label: 'Construction Dust / Noise' },
  { value: 'GENERAL_FEEDBACK', label: 'General Infrastructure Feedback' },
];

const PRIORITY_OPTIONS: Array<{ value: CitizenReportPriority; label: string }> = [
  { value: 'LOW', label: 'Low — Routine Observation' },
  { value: 'MEDIUM', label: 'Medium — Standard Attention' },
  { value: 'HIGH', label: 'High — Urgent Corridor Disruption' },
  { value: 'CRITICAL', label: 'Critical — Immediate Public Safety Risk' },
];

interface CitizenConnectSectionProps {
  projects?: PublicProjectCard[];
  defaultPublicProjectId?: string;
  compact?: boolean;
}

export const CitizenConnectSection: React.FC<CitizenConnectSectionProps> = ({
  projects = [],
  defaultPublicProjectId = '',
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<'REPORT' | 'TRACK'>('REPORT');
  const [category, setCategory] = useState<CitizenReportCategory>('SAFETY_HAZARD');
  const [priority, setPriority] = useState<CitizenReportPriority>('MEDIUM');
  const [publicProjectId, setPublicProjectId] = useState<string>(defaultPublicProjectId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locality, setLocality] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<PublicCitizenReport | null>(null);

  const [reports, setReports] = useState<PublicCitizenReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState('');
  const [trackedReport, setTrackedReport] = useState<PublicCitizenReport | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    setReportsError(null);
    try {
      const page = await publicVisionService.listCitizenReports({
        publicProjectId: defaultPublicProjectId || undefined,
        page: 0,
        size: 6,
      });
      setReports(page.content || []);
    } catch {
      setReportsError('Unable to load community reports right now.');
    } finally {
      setLoadingReports(false);
    }
  }, [defaultPublicProjectId]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (title.trim().length < 5) {
      setSubmitError('Please enter a descriptive issue summary (at least 5 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setSubmitError('Please provide location/condition details (at least 10 characters).');
      return;
    }
    if (pinCode.trim() && !/^[0-9]{6}$/.test(pinCode.trim())) {
      setSubmitError('PIN code must be 6 digits when specified.');
      return;
    }

    setSubmitting(true);
    try {
      const receipt = await publicVisionService.submitCitizenReport({
        publicProjectId: publicProjectId || undefined,
        category,
        priority,
        title: title.trim(),
        description: description.trim(),
        locality: locality.trim() || undefined,
        pinCode: pinCode.trim() || undefined,
        reporterName: reporterName.trim() || undefined,
        reporterContact: reporterContact.trim() || undefined,
      });
      setSubmittedReceipt(receipt);
      setTitle('');
      setDescription('');
      setLocality('');
      setPinCode('');
      setReporterContact('');
      await loadReports();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setSubmitError(msg || 'Could not submit civic issue. Please verify your inputs and retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    setTrackError(null);
    setTrackedReport(null);
    try {
      const result = await publicVisionService.trackCitizenReport(trackCode.trim());
      setTrackedReport(result);
    } catch {
      setTrackError(`No report found with tracking code "${trackCode.trim()}".`);
    }
  };

  const statusBadgeClass = (status: string) => {
    switch (status) {
      case 'RESOLVED':
      case 'CLOSED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/50';
      case 'REJECTED':
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/50';
      case 'IN_REVIEW':
      case 'ACTION_ASSIGNED':
      case 'ACKNOWLEDGED':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/50';
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-700/50';
    }
  };

  return (
    <LiquidSpotlightCard
      hoverEffect="glow-only"
      spotlightTone="adaptive"
      spotlightSize={520}
      className="rounded-3xl liquid-glass-panel scroll-mt-24"
      contentClassName="relative z-10 p-6 sm:p-8"
    >
      <section id="citizen-connect" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1F3FAC] dark:text-blue-400">
              <MessageSquarePlus className="w-4 h-4" />
              <span>Citizen Connect & Public Grievance Desk</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
              Your City. Your Voice.
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Submit local infrastructure issues directly to municipal engineers or track resolution progress with a public reference code.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div className="inline-flex rounded-full p-1 bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('REPORT')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'REPORT'
                    ? 'bg-[#1F3FAC] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Report Issue
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('TRACK')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'TRACK'
                    ? 'bg-[#1F3FAC] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Track & Ledger ({reports.length})
              </button>
            </div>
            {!compact && (
              <Link
                to="/public/projects"
                className="px-4 py-2 rounded-full bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white text-xs font-semibold hover:bg-white dark:hover:bg-slate-700 transition-all"
              >
                Browse All Projects
              </Link>
            )}
          </div>
        </div>

        {activeTab === 'REPORT' ? (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200/60 dark:border-white/10">
            {submittedReceipt && (
              <div className="md:col-span-2 p-4 rounded-2xl bg-emerald-50/95 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Civic issue recorded in PostgreSQL with tracking code <span className="font-mono font-bold">{submittedReceipt.reportCode}</span>
                  </p>
                  <p className="text-emerald-800 dark:text-emerald-300">
                    Status: <strong>{submittedReceipt.status}</strong> — Switch to “Track & Ledger” anytime using code {submittedReceipt.reportCode}.
                  </p>
                </div>
              </div>
            )}

            {submitError && (
              <div className="md:col-span-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-700/50 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Issue Category *
              </label>
              <CustomSelect
                value={category}
                onChange={(e) => setCategory(e.target.value as CitizenReportCategory)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </CustomSelect>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Severity / Urgency
              </label>
              <CustomSelect
                value={priority}
                onChange={(e) => setPriority(e.target.value as CitizenReportPriority)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </CustomSelect>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Issue Summary *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Displaced safety barricade near Metro feeder trench"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {projects.length > 0 && !defaultPublicProjectId && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Related Corridor / Project (Optional)
                </label>
                <CustomSelect
                  value={publicProjectId}
                  onChange={(e) => setPublicProjectId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
                >
                  <option value="">General Municipal Corridor</option>
                  {projects.map((p) => (
                    <option key={p.publicId} value={p.publicId}>
                      {p.publicId} — {p.title}
                    </option>
                  ))}
                </CustomSelect>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Locality / Street
                </label>
                <input
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="Ward / Junction"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  PIN Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="560001"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Detailed Observation *
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe exact landmark, safety condition, waterlogging, or traffic impact..."
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Your Name (Publicly Masked)
              </label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Optional — defaults to Resident"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Email / Phone (Never Displayed Publicly)
              </label>
              <input
                type="text"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                placeholder="Optional for resolution follow-up"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-2 flex justify-end pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1F3FAC] hover:bg-[#2563EB] disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting to Civic Desk...' : 'Submit Civic Report'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 pt-2 border-t border-slate-200/60 dark:border-white/10">
            <form onSubmit={handleTrackByCode} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="Enter Citizen Tracking Code (e.g., CIT-2026-001001)..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-slate-900/80 text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold hover:bg-[#2563EB] transition-colors"
              >
                Track Status
              </button>
              <button
                type="button"
                onClick={loadReports}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingReports ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </form>

            {trackError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-800 dark:text-amber-300">
                {trackError}
              </div>
            )}

            {trackedReport && (
              <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/75 border border-blue-200 dark:border-blue-700/60 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-[#1F3FAC] dark:text-blue-400">
                    {trackedReport.reportCode}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadgeClass(trackedReport.status)}`}>
                    {trackedReport.status}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{trackedReport.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{trackedReport.description}</p>
                {trackedReport.resolutionNotes && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 p-2 rounded-lg">
                    Engineering Update: {trackedReport.resolutionNotes}
                  </p>
                )}
              </div>
            )}

            {reportsError ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
                {reportsError}
              </div>
            ) : reports.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                <span>No public civic reports recorded yet for this view.</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reports.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#1F3FAC] dark:text-blue-400">
                        {r.reportCode}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusBadgeClass(r.status)}`}>
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">{r.title}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{r.description}</p>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {[r.locality, r.pinCode].filter(Boolean).join(' • ') || r.category}
                      </span>
                      <span>By {r.reporterDisplay}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </LiquidSpotlightCard>
  );
};
