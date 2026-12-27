import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FileBadge2,
  Globe,
  History,
  Lock,
  PencilLine,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { useFeedback } from '../../context/FeedbackContext';
import { useI18n } from '../../i18n/DomTranslationObserver';
import { CustomSelect } from '../../components/common/CustomSelect';
import { Modal } from '../../components/common/Modal';
import { ReadAloudButton } from '../../components/workersupport/ReadAloudButton';
import { workerSupportService } from '../../services/workerSupportService';
import { WORKER_SUPPORT_LANGUAGES, getWorkerSupportCopy, normalizeWorkerSupportLang } from './workerSupportCopy';
import {
  CreateGovernmentSchemePayload,
  GovernmentLevel,
  GovernmentSchemeItem,
  GovernmentSchemeVersionItem,
  SchemeApplicationMode,
  SchemeCatalogueResponse,
  SchemeCategory,
  SchemeStatus,
  UpdateGovernmentSchemePayload,
} from '../../types/workerSupport';
import { useWorkerSupport } from './WorkerSupportContext';

const CATEGORY_LABELS: Array<{ id: SchemeCategory; label: string }> = [
  { id: 'CONSTRUCTION_WELFARE', label: 'Construction Board' },
  { id: 'UNORGANISED_WELFARE', label: 'e-Shram / Unorganised' },
  { id: 'HEALTHCARE_INSURANCE', label: 'Healthcare & Insurance' },
  { id: 'PENSION_SOCIAL_SECURITY', label: 'Pension & Social Security' },
  { id: 'EDUCATION_SCHOLARSHIP', label: 'Education & Scholarships' },
  { id: 'HOUSING', label: 'Housing Support' },
  { id: 'ACCIDENT_DISABILITY', label: 'Accident & Disability' },
  { id: 'FOOD_RATION', label: 'Food & Ration' },
  { id: 'MATERNITY_FAMILY', label: 'Maternity & Family' },
  { id: 'SKILL_EMPLOYMENT', label: 'Skill & Employment' },
];

const STATUS_BADGE_MAP: Record<SchemeStatus, { label: string; badgeClass: string }> = {
  ACTIVE: {
    label: 'Active',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  UPCOMING: {
    label: 'Upcoming',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  NEEDS_VERIFICATION: {
    label: 'Needs Verification',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  PAUSED: {
    label: 'Paused',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  },
  CLOSED: {
    label: 'Closed',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
};

function formatDateLabel(iso: string | null): string {
  if (!iso) return 'Not recorded';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function isStrictHttpsUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const WorkerSupportSchemesPage: React.FC = () => {
  const { user: operatorUser, isLoading: operatorLoading } = useAuth();
  const { language } = useI18n();
  const { homeData, isWorkerSession, isOperatorView, selectedOperatorWorkerId, refreshHome } =
    useWorkerSupport();
  const feedback = useFeedback();

  const isPlatformAdmin = isOperatorView && operatorUser?.role === 'PLATFORM_ADMIN';

  const [catalogue, setCatalogue] = useState<SchemeCatalogueResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [levelFilter, setLevelFilter] = useState<GovernmentLevel | 'ALL'>('ALL');
  const [stateFilter, setStateFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<SchemeCategory | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<SchemeStatus | 'ALL'>('ALL');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [languageCode, setLanguageCode] = useState<string>(() =>
    normalizeWorkerSupportLang(
      language === 'en' ? homeData?.worker?.preferredLanguage : language
    )
  );

  useEffect(() => {
    setLanguageCode(normalizeWorkerSupportLang(language));
  }, [language]);

  const copy = getWorkerSupportCopy(languageCode);

  const [selectedScheme, setSelectedScheme] = useState<GovernmentSchemeItem | null>(null);
  const [versions, setVersions] = useState<GovernmentSchemeVersionItem[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  const [adminCreateOpen, setAdminCreateOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState<GovernmentSchemeItem | null>(null);
  const [statusModalScheme, setStatusModalScheme] = useState<GovernmentSchemeItem | null>(null);
  const [targetStatus, setTargetStatus] = useState<SchemeStatus>('PAUSED');
  const [statusChangeSummary, setStatusChangeSummary] = useState('');
  const [editChangeSummary, setEditChangeSummary] = useState('');
  const [submittingAdmin, setSubmittingAdmin] = useState(false);

  const [newSchemeForm, setNewSchemeForm] = useState<{
    schemeName: string;
    governmentLevel: GovernmentLevel;
    stateCode: string;
    stateName: string;
    departmentName: string;
    category: SchemeCategory;
    shortSummary: string;
    benefitsSummary: string;
    financialAssistanceSummary: string;
    eligibilitySummary: string;
    documentsText: string;
    stepsText: string;
    officialWebsiteUrl: string;
    officialApplicationUrl: string;
    helplineNumber: string;
    applicationMode: SchemeApplicationMode;
    sourceReference: string;
  }>({
    schemeName: '',
    governmentLevel: 'STATE',
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    departmentName: '',
    category: 'CONSTRUCTION_WELFARE',
    shortSummary: '',
    benefitsSummary: '',
    financialAssistanceSummary: '',
    eligibilitySummary: '',
    documentsText: '',
    stepsText: '',
    officialWebsiteUrl: 'https://',
    officialApplicationUrl: '',
    helplineNumber: '',
    applicationMode: 'ONLINE_PORTAL',
    sourceReference: '',
  });

  const workerIdParam = isWorkerSession ? undefined : selectedOperatorWorkerId;

  const fetchCatalogue = useCallback(async () => {
    if (operatorLoading && !isWorkerSession) return;
    setLoading(true);
    setError(null);
    try {
      const data = await workerSupportService.discoverSchemes({
        workerId: workerIdParam,
        governmentLevel: levelFilter === 'ALL' ? undefined : levelFilter,
        stateCode: stateFilter === 'ALL' ? undefined : stateFilter,
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        search: searchTerm.trim() || undefined,
        bookmarkedOnly,
        languageCode,
      });
      setCatalogue(data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to load verified Government Welfare Schemes.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [
    operatorLoading,
    isWorkerSession,
    workerIdParam,
    levelFilter,
    stateFilter,
    categoryFilter,
    statusFilter,
    searchTerm,
    bookmarkedOnly,
    languageCode,
  ]);

  useEffect(() => {
    if (!searchTerm.trim()) {
      void fetchCatalogue();
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchCatalogue();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [fetchCatalogue, searchTerm]);

  const openSchemeDetails = async (scheme: GovernmentSchemeItem) => {
    setSelectedScheme(scheme);
    setVersions([]);
    setVersionsLoading(true);
    try {
      const [detail, history] = await Promise.all([
        workerSupportService.getSchemeDetail(scheme.id, languageCode, workerIdParam),
        workerSupportService.getSchemeVersions(scheme.id),
      ]);
      setSelectedScheme(detail);
      setVersions(history);
      if (isWorkerSession || workerIdParam) {
        await workerSupportService.recordSchemeInteraction(
          scheme.id,
          { interactionType: 'VIEWED' },
          workerIdParam
        );
      }
    } catch {
      // Keep card preview visible even if auxiliary history fails
    } finally {
      setVersionsLoading(false);
    }
  };

  const handleToggleBookmark = async (scheme: GovernmentSchemeItem) => {
    if (!isWorkerSession && !workerIdParam) {
      feedback.error('Select a worker profile to bookmark welfare schemes.', 'Worker Context Required');
      return;
    }
    try {
      const removing = scheme.bookmarkedByWorker;
      await workerSupportService.recordSchemeInteraction(
        scheme.id,
        {
          interactionType: 'BOOKMARKED',
          notes: removing ? 'UNBOOKMARKED' : 'SAVED',
        },
        workerIdParam
      );
      feedback.success(
        removing
          ? `${scheme.schemeName} was removed from your bookmarks.`
          : `${scheme.schemeName} saved for quick access.`,
        removing ? 'Removed from Saved Schemes' : 'Scheme Bookmarked'
      );
      await fetchCatalogue();
      if (selectedScheme?.id === scheme.id) {
        const refreshed = await workerSupportService.getSchemeDetail(
          scheme.id,
          languageCode,
          workerIdParam
        );
        setSelectedScheme(refreshed);
      }
    } catch {
      feedback.error('Unable to update scheme bookmark.', 'Action Failed');
    }
  };

  const handleOfficialRedirect = async (scheme: GovernmentSchemeItem) => {
    const rawTarget = scheme.officialApplicationUrl || scheme.officialWebsiteUrl;
    if (!isStrictHttpsUrl(rawTarget)) {
      feedback.error(
        'Only verified official HTTPS (.gov.in / govt portal) links may be opened.',
        'Unsafe URL Blocked'
      );
      return;
    }

    if (isWorkerSession || workerIdParam) {
      try {
        await workerSupportService.recordSchemeInteraction(
          scheme.id,
          {
            interactionType: 'REDIRECTED_OFFICIAL_PORTAL',
            officialUrlVisited: rawTarget,
            notes: 'Opened verified government portal link',
          },
          workerIdParam
        );
      } catch {
        // Still allow user to visit validated HTTPS official URL
      }
    }

    window.open(rawTarget, '_blank', 'noopener,noreferrer');
    await fetchCatalogue();
  };

  const handleReportApplied = async (scheme: GovernmentSchemeItem) => {
    if (!isWorkerSession && !workerIdParam) {
      feedback.error('Select a worker to mark self-reported scheme status.', 'Worker Context Required');
      return;
    }
    try {
      await workerSupportService.recordSchemeInteraction(
        scheme.id,
        {
          interactionType: 'WORKER_REPORTED_APPLIED',
          notes: 'Self-reported application via official government portal or e-Sevai / CSC',
        },
        workerIdParam
      );
      feedback.success(
        'Recorded self-reported application note. Official tracking stays on the government portal.',
        'Marked as Applied'
      );
      await fetchCatalogue();
      if (selectedScheme?.id === scheme.id) {
        const refreshed = await workerSupportService.getSchemeDetail(
          scheme.id,
          languageCode,
          workerIdParam
        );
        setSelectedScheme(refreshed);
      }
    } catch {
      feedback.error('Unable to record scheme application status.', 'Save Failed');
    }
  };

  const handleCreateSchemeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStrictHttpsUrl(newSchemeForm.officialWebsiteUrl)) {
      feedback.error('Official Website URL must begin with https://', 'HTTPS Required');
      return;
    }
    if (newSchemeForm.officialApplicationUrl.trim() && !isStrictHttpsUrl(newSchemeForm.officialApplicationUrl)) {
      feedback.error('Official Application URL must begin with https://', 'HTTPS Required');
      return;
    }
    setSubmittingAdmin(true);
    try {
      const payload: CreateGovernmentSchemePayload = {
        schemeName: newSchemeForm.schemeName.trim(),
        governmentLevel: newSchemeForm.governmentLevel,
        stateCode: newSchemeForm.governmentLevel === 'STATE' ? newSchemeForm.stateCode.trim().toUpperCase() : undefined,
        stateName: newSchemeForm.governmentLevel === 'STATE' ? newSchemeForm.stateName.trim() : undefined,
        departmentName: newSchemeForm.departmentName.trim(),
        category: newSchemeForm.category,
        shortSummary: newSchemeForm.shortSummary.trim(),
        benefitsSummary: newSchemeForm.benefitsSummary.trim(),
        financialAssistanceSummary: newSchemeForm.financialAssistanceSummary.trim() || undefined,
        eligibilitySummary: newSchemeForm.eligibilitySummary.trim(),
        requiredDocuments: newSchemeForm.documentsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        applicationSteps: newSchemeForm.stepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        officialWebsiteUrl: newSchemeForm.officialWebsiteUrl.trim(),
        officialApplicationUrl: newSchemeForm.officialApplicationUrl.trim() || undefined,
        helplineNumber: newSchemeForm.helplineNumber.trim() || undefined,
        applicationMode: newSchemeForm.applicationMode,
        schemeStatus: 'ACTIVE',
        sourceReference: newSchemeForm.sourceReference.trim(),
        changeSummary: 'Published by Platform Admin via Worker Support Scheme Governance',
      };
      if (editingScheme) {
        const updatePayload: UpdateGovernmentSchemePayload = {
          schemeName: payload.schemeName,
          governmentLevel: payload.governmentLevel,
          stateCode: payload.stateCode,
          stateName: payload.stateName,
          departmentName: payload.departmentName,
          category: payload.category,
          shortSummary: payload.shortSummary,
          benefitsSummary: payload.benefitsSummary,
          financialAssistanceSummary: payload.financialAssistanceSummary,
          eligibilitySummary: payload.eligibilitySummary,
          requiredDocuments: payload.requiredDocuments,
          applicationSteps: payload.applicationSteps,
          officialWebsiteUrl: payload.officialWebsiteUrl,
          officialApplicationUrl: payload.officialApplicationUrl,
          helplineNumber: payload.helplineNumber,
          applicationMode: payload.applicationMode,
          sourceReference: payload.sourceReference,
          changeSummary:
            editChangeSummary.trim() ||
            `Updated scheme policy details (v${editingScheme.currentVersion + 1})`,
        };
        await workerSupportService.updateScheme(editingScheme.id, updatePayload);
        feedback.success(
          `Scheme updated to v${editingScheme.currentVersion + 1} with immutable audit snapshot.`,
          'Scheme Version Published'
        );
      } else {
        await workerSupportService.createScheme(payload);
        feedback.success('New verified government scheme added to catalogue.', 'Scheme Published');
      }
      setAdminCreateOpen(false);
      setEditingScheme(null);
      setEditChangeSummary('');
      await Promise.all([fetchCatalogue(), refreshHome()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to save scheme.';
      feedback.error(msg, 'Validation Error');
    } finally {
      setSubmittingAdmin(false);
    }
  };

  const openEditSchemeModal = (scheme: GovernmentSchemeItem) => {
    setEditingScheme(scheme);
    setEditChangeSummary('');
    setNewSchemeForm({
      schemeName: scheme.schemeName,
      governmentLevel: scheme.governmentLevel,
      stateCode: scheme.stateCode || '',
      stateName: scheme.stateName || '',
      departmentName: scheme.departmentName,
      category: scheme.category,
      shortSummary: scheme.shortSummary,
      benefitsSummary: scheme.benefitsSummary,
      financialAssistanceSummary: scheme.financialAssistanceSummary || '',
      eligibilitySummary: scheme.eligibilitySummary,
      documentsText: scheme.requiredDocuments.join('\n'),
      stepsText: scheme.applicationSteps.join('\n'),
      officialWebsiteUrl: scheme.officialWebsiteUrl,
      officialApplicationUrl: scheme.officialApplicationUrl || '',
      helplineNumber: scheme.helplineNumber || '',
      applicationMode: scheme.applicationMode,
      sourceReference: scheme.sourceReference,
    });
    setAdminCreateOpen(true);
  };

  const handleLifecycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalScheme || !statusChangeSummary.trim()) return;
    setSubmittingAdmin(true);
    try {
      await workerSupportService.updateSchemeStatus(
        statusModalScheme.id,
        targetStatus,
        statusChangeSummary.trim()
      );
      feedback.success(
        `${statusModalScheme.schemeName} moved to ${targetStatus} with immutable audit snapshot.`,
        'Lifecycle Updated'
      );
      setStatusModalScheme(null);
      setStatusChangeSummary('');
      await Promise.all([fetchCatalogue(), refreshHome()]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to update scheme status.';
      feedback.error(msg, 'Lifecycle Transition Failed');
    } finally {
      setSubmittingAdmin(false);
    }
  };

  const categoryLabelLookup = useMemo(() => {
    const map: Record<string, string> = {};
    CATEGORY_LABELS.forEach((c) => {
      map[c.id] = c.label;
    });
    return map;
  }, []);

  const schemes = catalogue?.schemes ?? [];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-[24px] liquid-glass-panel p-5 sm:p-6 border border-surface-border space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              No Location / GPS Permission Required
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink-primary mt-2">
              Government Welfare Schemes Catalogue
            </h1>
            <p className="text-xs text-ink-secondary mt-0.5 max-w-xl">
              Verified Central and State welfare programs for construction &amp; unorganised workers with
              one-click redirection strictly to official HTTPS government portals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/worker-support/recommendations"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1F3FAC] hover:bg-[#19338D] text-white text-xs font-semibold min-h-[40px]"
            >
              <Compass className="w-4 h-4" />
              <span>My Eligibility Wizard</span>
            </Link>
            {isPlatformAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditingScheme(null);
                  setEditChangeSummary('');
                  setAdminCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Official Scheme</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchCatalogue()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-surface-border bg-surface-card text-xs font-semibold text-ink-primary hover:bg-surface-hover min-h-[40px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Official Link Disclaimer */}
        <div className="rounded-2xl bg-blue-500/8 border border-blue-500/25 p-3 text-xs text-ink-secondary flex items-start gap-2">
          <Lock className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 shrink-0 mt-0.5" />
          <span>
            {catalogue?.disclaimerNotice ||
              'Official schemes open directly on HTTPS government portals (.gov.in/.in). InfraPulse never asks for your Aadhaar OTP or charges application fees.'}
          </span>
        </div>
      </section>

      {/* Filters Panel */}
      <section
        aria-label="Filter Government Welfare Schemes"
        className="rounded-[24px] liquid-glass-panel p-4 sm:p-5 border border-surface-border space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-4 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search e-Shram, TNCWWB, PMAY, pension, scholarship..."
              aria-label="Search welfare schemes"
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-surface-card border border-surface-border text-sm text-ink-primary min-h-[42px]"
            />
          </div>

          <div className="md:col-span-3">
            <CustomSelect
              aria-label="Filter by state applicability"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="w-full rounded-full px-4 py-2 text-xs font-semibold min-h-[42px]"
              options={[
                { value: 'ALL', label: 'All States + Central' },
                ...(catalogue?.availableStates ?? []).map((st) => ({
                  value: st.stateCode,
                  label: `${st.stateName} (${st.stateCode}) + Central`,
                })),
              ]}
            />
          </div>

          <div className="md:col-span-2">
            <CustomSelect
              aria-label="Filter by lifecycle status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as SchemeStatus | 'ALL')}
              className="w-full rounded-full px-4 py-2 text-xs font-semibold min-h-[42px]"
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'ACTIVE', label: 'Active Only' },
                { value: 'UPCOMING', label: 'Upcoming' },
                { value: 'NEEDS_VERIFICATION', label: 'Needs Verification' },
                { value: 'PAUSED', label: 'Paused' },
                { value: 'CLOSED', label: 'Closed' },
              ]}
            />
          </div>

          <div className="md:col-span-2">
            <CustomSelect
              aria-label="Select scheme language"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="w-full rounded-full px-4 py-2 text-xs font-semibold min-h-[42px]"
              options={WORKER_SUPPORT_LANGUAGES.map((l) => ({
                value: l.code,
                label: l.nativeLabel,
              }))}
            />
          </div>
        </div>

        {/* Level + Bookmark Quick Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Government Level">
            {(
              [
                { id: 'ALL', label: 'All Levels' },
                { id: 'CENTRAL', label: 'Central Govt' },
                { id: 'STATE', label: 'State Boards' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLevelFilter(opt.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold min-h-[36px] transition-colors ${
                  levelFilter === opt.id
                    ? 'bg-[#1F3FAC] text-white'
                    : 'bg-surface-card border border-surface-border text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setBookmarkedOnly((p) => !p)}
            aria-pressed={bookmarkedOnly}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold min-h-[36px] border transition-colors ${
              bookmarkedOnly
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-surface-card border-surface-border text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved Schemes Only</span>
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Scheme Categories">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap min-h-[36px] transition-colors ${
              categoryFilter === 'ALL'
                ? 'bg-[#1F3FAC] text-white'
                : 'bg-surface-card border border-surface-border text-ink-secondary hover:text-ink-primary'
            }`}
          >
            All Categories ({catalogue?.activeCount ?? 0} Active)
          </button>
          {CATEGORY_LABELS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap min-h-[36px] transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-[#1F3FAC] text-white'
                  : 'bg-surface-card border border-surface-border text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div role="alert" className="rounded-2xl liquid-glass-panel border border-rose-500/35 p-5 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>
          <button
            type="button"
            onClick={() => void fetchCatalogue()}
            className="px-3.5 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Scheme Results Grid */}
      {loading && schemes.length === 0 ? (
        <div className="rounded-2xl liquid-glass-panel p-8 text-center text-sm text-ink-secondary">
          Loading verified welfare schemes catalogue...
        </div>
      ) : schemes.length === 0 ? (
        <div className="rounded-2xl liquid-glass-panel p-8 text-center space-y-2 border border-surface-border">
          <FileBadge2 className="w-8 h-8 text-ink-muted mx-auto" />
          <p className="text-base font-bold text-ink-primary">No welfare schemes match the selected filters</p>
          <p className="text-xs text-ink-secondary">
            Reset state, level, or category filters to explore Central &amp; State programs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {schemes.map((scheme) => {
            const statusMeta = STATUS_BADGE_MAP[scheme.schemeStatus];
            const canApplyDirectly =
              scheme.schemeStatus === 'ACTIVE' || scheme.schemeStatus === 'UPCOMING';

            return (
              <article
                key={scheme.id}
                data-i18n-skip="true"
                className="rounded-2xl liquid-glass-panel p-5 border border-surface-border flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top Meta Pills */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          scheme.governmentLevel === 'CENTRAL'
                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                            : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                        }`}
                      >
                        {scheme.governmentLevel === 'CENTRAL'
                          ? 'Central Govt'
                          : `State · ${scheme.stateName || scheme.stateCode}`}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-card border border-surface-border text-[11px] font-semibold text-ink-secondary">
                        {categoryLabelLookup[scheme.category] || scheme.category}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleToggleBookmark(scheme)}
                      aria-label={
                        scheme.bookmarkedByWorker
                          ? `Remove bookmark for ${scheme.schemeName}`
                          : `Bookmark ${scheme.schemeName}`
                      }
                      aria-pressed={scheme.bookmarkedByWorker}
                      className={`p-2 rounded-xl border min-h-[38px] min-w-[38px] inline-flex items-center justify-center transition-colors ${
                        scheme.bookmarkedByWorker
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-surface-card border-surface-border text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {scheme.bookmarkedByWorker ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Scheme Heading */}
                  <div>
                    <p className="text-[11px] font-mono text-ink-muted">
                      {scheme.schemeCode} · v{scheme.currentVersion}
                      {scheme.workerReportedApplied ? ' · Marked Applied' : ''}
                    </p>
                    <h2 className="text-base font-bold text-ink-primary mt-0.5 leading-snug">
                      {scheme.schemeName}
                    </h2>
                    <p className="text-xs text-ink-secondary mt-1 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 shrink-0 text-ink-muted" />
                      <span>{scheme.departmentName}</span>
                    </p>
                  </div>

                  {/* Language Fallback Notice */}
                  {scheme.localizedFallbackUsed && (
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Verified {languageCode.toUpperCase()} translation not yet available for this scheme — showing verified English policy text.
                      </span>
                    </div>
                  )}

                  {/* Lifecycle / Stale Verification Warning */}
                  {scheme.verificationWarning && scheme.verificationWarningMessage && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{scheme.verificationWarningMessage}</span>
                    </div>
                  )}

                  <p className="text-xs text-ink-secondary leading-relaxed">{scheme.shortSummary}</p>

                  {scheme.financialAssistanceSummary && (
                    <div className="rounded-xl bg-surface-card/90 border border-surface-border px-3 py-2 text-xs">
                      <span className="font-bold text-ink-primary">Benefit Support: </span>
                      <span className="text-ink-secondary">{scheme.financialAssistanceSummary}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Verified {formatDateLabel(scheme.lastVerifiedAt)}
                    </span>
                    {scheme.helplineNumber && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        {scheme.helplineNumber}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-surface-border flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void openSchemeDetails(scheme)}
                    className="px-3.5 py-2 rounded-xl border border-surface-border bg-surface-card hover:bg-surface-hover text-xs font-semibold text-ink-primary min-h-[40px]"
                  >
                    Eligibility &amp; Docs ({scheme.requiredDocuments.length})
                  </button>

                  <ReadAloudButton
                    compact
                    text={`${scheme.schemeName}. ${scheme.shortSummary}. Eligibility: ${scheme.eligibilitySummary}`}
                    languageCode={scheme.resolvedLanguage || languageCode}
                    readLabel={copy.listenLabel}
                    stopLabel={copy.stopLabel}
                  />

                  <button
                    type="button"
                    onClick={() => void handleOfficialRedirect(scheme)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px] ${
                      canApplyDirectly
                        ? 'bg-[#1F3FAC] hover:bg-[#19338D] text-white'
                        : 'bg-surface-card border border-surface-border text-ink-primary hover:bg-surface-hover'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{canApplyDirectly ? 'Official Portal' : 'Official Notice'}</span>
                  </button>

                  {isPlatformAdmin && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditSchemeModal(scheme)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-surface-border bg-surface-card hover:bg-surface-hover text-xs font-semibold text-ink-primary min-h-[40px]"
                      >
                        <PencilLine className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStatusModalScheme(scheme);
                          setTargetStatus(
                            scheme.schemeStatus === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
                          );
                          setStatusChangeSummary('');
                        }}
                        className="px-3 py-2 rounded-full border border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold min-h-[40px]"
                      >
                        Change Status
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Scheme Detail Modal */}
      <Modal
        isOpen={Boolean(selectedScheme)}
        onClose={() => setSelectedScheme(null)}
        title={selectedScheme?.schemeName || 'Scheme Details'}
        subtitle={
          selectedScheme
            ? `${selectedScheme.schemeCode} · ${selectedScheme.departmentName}`
            : undefined
        }
        maxWidth="2xl"
      >
        {selectedScheme && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl bg-surface-card border border-surface-border p-3.5 space-y-1.5">
              <p className="font-bold text-ink-primary">Benefits &amp; Coverage</p>
              <p className="text-ink-secondary leading-relaxed">{selectedScheme.benefitsSummary}</p>
              {selectedScheme.financialAssistanceSummary && (
                <p className="font-semibold text-emerald-700 dark:text-emerald-300 pt-1">
                  {selectedScheme.financialAssistanceSummary}
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-surface-card border border-surface-border p-3.5 space-y-1.5">
              <p className="font-bold text-ink-primary">Eligibility Criteria</p>
              <p className="text-ink-secondary leading-relaxed">{selectedScheme.eligibilitySummary}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-surface-card border border-surface-border p-3.5 space-y-2">
                <p className="font-bold text-ink-primary">Required Documents</p>
                <ul className="space-y-1.5 list-disc pl-4 text-ink-secondary">
                  {selectedScheme.requiredDocuments.map((doc, idx) => (
                    <li key={idx}>{doc}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-surface-card border border-surface-border p-3.5 space-y-2">
                <p className="font-bold text-ink-primary">
                  How to Apply ({selectedScheme.applicationMode.replace(/_/g, ' ')})
                </p>
                <ol className="space-y-1.5 list-decimal pl-4 text-ink-secondary">
                  {selectedScheme.applicationSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="rounded-2xl bg-surface-card border border-surface-border p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-ink-primary flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
                  <span>Verification &amp; Immutable Version History (v{selectedScheme.currentVersion})</span>
                </p>
                <span className="text-[11px] text-ink-muted">
                  Source: {selectedScheme.sourceReference}
                </span>
              </div>

              {versionsLoading ? (
                <p className="text-ink-muted">Loading verification snapshots...</p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="rounded-xl bg-surface-hover/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        <strong className="text-ink-primary">v{ver.versionNumber}</strong> ·{' '}
                        <span className="text-ink-secondary">{ver.changeSummary}</span>
                      </span>
                      <span className="text-[11px] text-ink-muted">
                        {formatDateLabel(ver.verifiedAt)} · {ver.verifiedByName}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-border">
              <button
                type="button"
                onClick={() => void handleReportApplied(selectedScheme)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-surface-border bg-surface-card hover:bg-surface-hover text-xs font-semibold text-ink-primary min-h-[40px]"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  {selectedScheme.workerReportedApplied ? 'Marked Applied' : 'Mark Self-Reported Applied'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleOfficialRedirect(selectedScheme)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1F3FAC] hover:bg-[#19338D] text-white text-xs font-semibold min-h-[40px]"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open Official Government Portal</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Admin Lifecycle Modal */}
      <Modal
        isOpen={Boolean(statusModalScheme)}
        onClose={() => setStatusModalScheme(null)}
        title="Transition Scheme Lifecycle Status"
        subtitle={statusModalScheme?.schemeName}
        maxWidth="md"
      >
        <form onSubmit={handleLifecycleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-ink-primary mb-1">Target Status</label>
            <CustomSelect
              aria-label="Target Scheme Status"
              value={targetStatus}
              onChange={(e) => setTargetStatus(e.target.value as SchemeStatus)}
              options={[
                { value: 'ACTIVE', label: 'ACTIVE' },
                { value: 'PAUSED', label: 'PAUSED' },
                { value: 'NEEDS_VERIFICATION', label: 'NEEDS_VERIFICATION' },
                { value: 'UPCOMING', label: 'UPCOMING' },
                { value: 'CLOSED', label: 'CLOSED' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold text-ink-primary mb-1">
              Verification / Audit Summary (required)
            </label>
            <textarea
              required
              rows={3}
              value={statusChangeSummary}
              onChange={(e) => setStatusChangeSummary(e.target.value)}
              placeholder="Cite government circular, reopening notification, or verification check result..."
              className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setStatusModalScheme(null)}
              className="px-4 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingAdmin}
              className="px-4 py-2 rounded-xl bg-[#1F3FAC] text-white font-semibold disabled:opacity-60"
            >
              {submittingAdmin ? 'Saving...' : 'Record Status Snapshot'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Add / Edit Scheme Modal */}
      <Modal
        isOpen={adminCreateOpen}
        onClose={() => {
          setAdminCreateOpen(false);
          setEditingScheme(null);
        }}
        title={
          editingScheme
            ? `Update Scheme v${editingScheme.currentVersion} → v${editingScheme.currentVersion + 1}`
            : 'Publish Verified Government Welfare Scheme'
        }
        subtitle="All URLs are validated strictly for HTTPS official portal security."
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateSchemeSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Scheme Name</label>
              <input
                required
                value={newSchemeForm.schemeName}
                onChange={(e) => setNewSchemeForm((p) => ({ ...p, schemeName: e.target.value }))}
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Department Name</label>
              <input
                required
                value={newSchemeForm.departmentName}
                onChange={(e) => setNewSchemeForm((p) => ({ ...p, departmentName: e.target.value }))}
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Level</label>
              <CustomSelect
                aria-label="New Scheme Government Level"
                value={newSchemeForm.governmentLevel}
                onChange={(e) =>
                  setNewSchemeForm((p) => ({
                    ...p,
                    governmentLevel: e.target.value as GovernmentLevel,
                  }))
                }
                options={[
                  { value: 'STATE', label: 'State Govt' },
                  { value: 'CENTRAL', label: 'Central Govt' },
                ]}
              />
            </div>
            {newSchemeForm.governmentLevel === 'STATE' && (
              <>
                <div>
                  <label className="block font-semibold text-ink-primary mb-1">State Code</label>
                  <input
                    required
                    value={newSchemeForm.stateCode}
                    onChange={(e) => setNewSchemeForm((p) => ({ ...p, stateCode: e.target.value }))}
                    placeholder="TN"
                    className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-ink-primary mb-1">State Name</label>
                  <input
                    required
                    value={newSchemeForm.stateName}
                    onChange={(e) => setNewSchemeForm((p) => ({ ...p, stateName: e.target.value }))}
                    placeholder="Tamil Nadu"
                    className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
                  />
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Category</label>
              <CustomSelect
                aria-label="New Scheme Category"
                value={newSchemeForm.category}
                onChange={(e) =>
                  setNewSchemeForm((p) => ({ ...p, category: e.target.value as SchemeCategory }))
                }
                options={CATEGORY_LABELS.map((c) => ({ value: c.id, label: c.label }))}
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Application Mode</label>
              <CustomSelect
                aria-label="New Scheme Application Mode"
                value={newSchemeForm.applicationMode}
                onChange={(e) =>
                  setNewSchemeForm((p) => ({
                    ...p,
                    applicationMode: e.target.value as SchemeApplicationMode,
                  }))
                }
                options={[
                  { value: 'ONLINE_PORTAL', label: 'Online Portal' },
                  { value: 'HYBRID', label: 'Online + CSC / e-Sevai' },
                  { value: 'CSC_ESEVAI', label: 'CSC / e-Sevai Centre' },
                  { value: 'LABOUR_OFFICE', label: 'Labour Welfare Office' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">
                Official Portal URL (https:// only)
              </label>
              <input
                required
                type="url"
                value={newSchemeForm.officialWebsiteUrl}
                onChange={(e) =>
                  setNewSchemeForm((p) => ({ ...p, officialWebsiteUrl: e.target.value }))
                }
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">Source Reference</label>
              <input
                required
                value={newSchemeForm.sourceReference}
                onChange={(e) =>
                  setNewSchemeForm((p) => ({ ...p, sourceReference: e.target.value }))
                }
                placeholder="Official notification URL or G.O. ref"
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-ink-primary mb-1">Plain-Language Summary</label>
            <textarea
              required
              rows={2}
              value={newSchemeForm.shortSummary}
              onChange={(e) => setNewSchemeForm((p) => ({ ...p, shortSummary: e.target.value }))}
              className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
            />
          </div>

          <div>
            <label className="block font-semibold text-ink-primary mb-1">Benefits Summary</label>
            <textarea
              required
              rows={2}
              value={newSchemeForm.benefitsSummary}
              onChange={(e) => setNewSchemeForm((p) => ({ ...p, benefitsSummary: e.target.value }))}
              className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
            />
          </div>

          <div>
            <label className="block font-semibold text-ink-primary mb-1">Eligibility Criteria</label>
            <textarea
              required
              rows={2}
              value={newSchemeForm.eligibilitySummary}
              onChange={(e) =>
                setNewSchemeForm((p) => ({ ...p, eligibilitySummary: e.target.value }))
              }
              className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink-primary mb-1">
                Required Documents (one per line)
              </label>
              <textarea
                rows={3}
                value={newSchemeForm.documentsText}
                onChange={(e) =>
                  setNewSchemeForm((p) => ({ ...p, documentsText: e.target.value }))
                }
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink-primary mb-1">
                Application Steps (one per line)
              </label>
              <textarea
                rows={3}
                value={newSchemeForm.stepsText}
                onChange={(e) => setNewSchemeForm((p) => ({ ...p, stepsText: e.target.value }))}
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
              />
            </div>
          </div>

          {editingScheme && (
            <div>
              <label className="block font-semibold text-ink-primary mb-1">
                Version Change Summary (required)
              </label>
              <input
                required
                value={editChangeSummary}
                onChange={(e) => setEditChangeSummary(e.target.value)}
                placeholder="Describe official circular, updated benefit ceiling, or document checklist update..."
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2 text-ink-primary"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setAdminCreateOpen(false);
                setEditingScheme(null);
              }}
              className="px-4 py-2 rounded-full border border-surface-border bg-surface-card text-ink-primary font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingAdmin}
              className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-60"
            >
              {submittingAdmin
                ? 'Saving...'
                : editingScheme
                ? 'Publish Updated Version'
                : 'Publish Verified Scheme'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
