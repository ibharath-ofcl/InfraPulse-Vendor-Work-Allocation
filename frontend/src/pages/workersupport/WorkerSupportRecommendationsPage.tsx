import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileBadge2,
  HelpCircle,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useFeedback } from '../../context/FeedbackContext';
import { useI18n } from '../../i18n/DomTranslationObserver';
import { CustomSelect } from '../../components/common/CustomSelect';
import { Modal } from '../../components/common/Modal';
import { ReadAloudButton } from '../../components/workersupport/ReadAloudButton';
import { workerSupportService } from '../../services/workerSupportService';
import { getWorkerSupportCopy, normalizeWorkerSupportLang } from './workerSupportCopy';
import {
  EligibilityTier,
  HousingSituation,
  SchemeRecommendationItem,
  UpdateWorkerSupportProfilePayload,
  WorkerRecommendationsResponse,
  WorkerSupportProfileResponse,
} from '../../types/workerSupport';
import { useWorkerSupport } from './WorkerSupportContext';

const TIER_META: Record<
  EligibilityTier,
  {
    label: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  LIKELY_ELIGIBLE: {
    label: 'Likely Eligible',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
    icon: CheckCircle2,
  },
  POTENTIALLY_ELIGIBLE: {
    label: 'Potentially Eligible',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/35',
    icon: Compass,
  },
  MISSING_REQUIREMENTS: {
    label: 'Missing Requirements',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    icon: AlertCircle,
  },
  CHECK_OFFICIAL_PORTAL: {
    label: 'Verify on Official Portal',
    badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35',
    icon: HelpCircle,
  },
  NOT_ELIGIBLE: {
    label: 'Not Eligible',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
    icon: XCircle,
  },
};

const STATE_OPTIONS = [
  { value: '', label: 'Select state' },
  { value: 'Tamil Nadu', label: 'Tamil Nadu' },
  { value: 'Karnataka', label: 'Karnataka' },
  { value: 'Maharashtra', label: 'Maharashtra' },
  { value: 'Bihar', label: 'Bihar' },
  { value: 'Uttar Pradesh', label: 'Uttar Pradesh' },
  { value: 'Odisha', label: 'Odisha' },
  { value: 'Jharkhand', label: 'Jharkhand' },
  { value: 'West Bengal', label: 'West Bengal' },
  { value: 'Andhra Pradesh', label: 'Andhra Pradesh' },
  { value: 'Telangana', label: 'Telangana' },
  { value: 'Kerala', label: 'Kerala' },
];

type TriBool = 'UNSPECIFIED' | 'YES' | 'NO';

function fromBool(val: boolean | null | undefined): TriBool {
  if (val === true) return 'YES';
  if (val === false) return 'NO';
  return 'UNSPECIFIED';
}

function toBool(val: TriBool): boolean | null {
  if (val === 'YES') return true;
  if (val === 'NO') return false;
  return null;
}

function isStrictHttps(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export const WorkerSupportRecommendationsPage: React.FC = () => {
  const { language } = useI18n();
  const { homeData, isWorkerSession, selectedOperatorWorkerId, refreshHome } = useWorkerSupport();
  const feedback = useFeedback();
  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;
  const initialTabResolvedRef = useRef(false);

  const workerIdParam = isWorkerSession ? undefined : selectedOperatorWorkerId;

  const [activeTab, setActiveTab] = useState<'recommendations' | 'wizard'>('recommendations');
  const [tierFilter, setTierFilter] = useState<EligibilityTier | 'ALL'>('ALL');
  const [languageCode, setLanguageCode] = useState<string>(() =>
    normalizeWorkerSupportLang(language === 'en' ? homeData?.worker?.preferredLanguage : language)
  );

  useEffect(() => {
    setLanguageCode(normalizeWorkerSupportLang(language));
  }, [language]);

  const copy = getWorkerSupportCopy(languageCode);

  const [profileMeta, setProfileMeta] = useState<WorkerSupportProfileResponse | null>(null);
  const [recData, setRecData] = useState<WorkerRecommendationsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);

  // Opt-in non-PII eligibility form state
  const [consentChecked, setConsentChecked] = useState(false);
  const [homeState, setHomeState] = useState('');
  const [currentState, setCurrentState] = useState('');
  const [maritalStatus, setMaritalStatus] = useState('');
  const [dependentsCount, setDependentsCount] = useState('0');
  const [hasSchoolChildren, setHasSchoolChildren] = useState<TriBool>('UNSPECIFIED');
  const [housingSituation, setHousingSituation] = useState<HousingSituation>('UNDISCLOSED');
  const [rationCardStatus, setRationCardStatus] = useState('UNDISCLOSED');
  const [eshramRegistered, setEshramRegistered] = useState<TriBool>('UNSPECIFIED');
  const [tnuwwbRegistered, setTnuwwbRegistered] = useState<TriBool>('UNSPECIFIED');
  const [bocwRegistered, setBocwRegistered] = useState<TriBool>('UNSPECIFIED');
  const [bankAccountActive, setBankAccountActive] = useState<TriBool>('UNSPECIFIED');
  const [aadhaarSeeded, setAadhaarSeeded] = useState<TriBool>('UNSPECIFIED');
  const [disabilitySupport, setDisabilitySupport] = useState<TriBool>('UNSPECIFIED');
  const [annualIncomeBand, setAnnualIncomeBand] = useState('UNDISCLOSED');

  const hydrateForm = useCallback((res: WorkerSupportProfileResponse) => {
    const p = res.profile;
    setConsentChecked(Boolean(p.profileConsentGranted));
    setHomeState(p.homeState || '');
    setCurrentState(p.currentState || res.assignedSiteState || '');
    setMaritalStatus(p.maritalStatus || '');
    setDependentsCount(p.dependentsCount != null ? String(p.dependentsCount) : '');
    setHasSchoolChildren(fromBool(p.hasSchoolGoingChildren));
    setHousingSituation(p.housingSituation || 'UNDISCLOSED');
    setRationCardStatus(p.rationCardStatus || 'UNDISCLOSED');
    setEshramRegistered(fromBool(p.eshramRegistered));
    setTnuwwbRegistered(fromBool(p.tnuwwbRegistered));
    setBocwRegistered(fromBool(p.bocwRegistered));
    setBankAccountActive(fromBool(p.bankAccountActive));
    setAadhaarSeeded(fromBool(p.aadhaarSeeded));
    setDisabilitySupport(fromBool(p.disabilitySupportNeeded));
    setAnnualIncomeBand(p.annualIncomeBand || 'UNDISCLOSED');
    if (p.preferredLanguage) {
      setLanguageCode(p.preferredLanguage);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!isWorkerSession && !workerIdParam) {
      return;
    }
    setLoading(true);
    try {
      const [profileRes, recommendationsRes] = await Promise.all([
        workerSupportService.getProfile(workerIdParam),
        workerSupportService.getRecommendations({
          workerId: workerIdParam,
          tier: tierFilter === 'ALL' ? undefined : tierFilter,
          languageCode,
        }),
      ]);
      setProfileMeta(profileRes);
      setRecData(recommendationsRes);
      hydrateForm(profileRes);
      if (!initialTabResolvedRef.current) {
        initialTabResolvedRef.current = true;
        if (!profileRes.profile.profileConsentGranted) {
          setActiveTab('wizard');
        }
      }
    } catch {
      feedbackRef.current.error('Unable to load Worker Support recommendations right now.');
    } finally {
      setLoading(false);
    }
  }, [isWorkerSession, workerIdParam, tierFilter, languageCode, hydrateForm]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) {
      feedback.error(
        'Please confirm consent before saving household eligibility attributes.',
        'Consent Required'
      );
      return;
    }

    setSavingProfile(true);
    try {
      const parsedDep = dependentsCount.trim() ? Number.parseInt(dependentsCount, 10) : null;
      const payload: UpdateWorkerSupportProfilePayload = {
        preferredLanguage: languageCode,
        homeState: homeState || undefined,
        currentState: currentState || undefined,
        maritalStatus: maritalStatus || undefined,
        dependentsCount:
          parsedDep !== null && !Number.isNaN(parsedDep) ? Math.max(0, Math.min(20, parsedDep)) : null,
        hasSchoolGoingChildren: toBool(hasSchoolChildren),
        housingSituation,
        rationCardStatus: rationCardStatus === 'UNDISCLOSED' ? undefined : rationCardStatus,
        eshramRegistered: toBool(eshramRegistered),
        tnuwwbRegistered: toBool(tnuwwbRegistered),
        bocwRegistered: toBool(bocwRegistered),
        bankAccountActive: toBool(bankAccountActive),
        aadhaarSeeded: toBool(aadhaarSeeded),
        disabilitySupportNeeded: toBool(disabilitySupport),
        annualIncomeBand: annualIncomeBand === 'UNDISCLOSED' ? undefined : annualIncomeBand,
        profileConsentGranted: true,
        consentVersion: profileMeta?.consentPolicyVersion,
      };

      const savedProfile = await workerSupportService.updateProfile(payload, workerIdParam);
      setProfileMeta(savedProfile);
      const updatedRecs = await workerSupportService.getRecommendations({
        workerId: workerIdParam,
        tier: tierFilter === 'ALL' ? undefined : tierFilter,
        languageCode,
      });
      setRecData(updatedRecs);
      setActiveTab('recommendations');
      feedback.success(
        `Evaluated ${updatedRecs.totalEvaluatedCount} verified schemes using deterministic eligibility rules.`,
        'Recommendations Ready'
      );
      await refreshHome();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to save eligibility profile.';
      feedback.error(msg, 'Profile Validation Error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleWithdrawConsent = async () => {
    setSavingProfile(true);
    try {
      const cleared = await workerSupportService.updateProfile(
        { profileConsentGranted: false },
        workerIdParam
      );
      setProfileMeta(cleared);
      hydrateForm(cleared);
      const refreshed = await workerSupportService.getRecommendations({
        workerId: workerIdParam,
        languageCode,
      });
      setRecData(refreshed);
      setWithdrawModalOpen(false);
      feedback.success(
        'Optional eligibility data and computed recommendations have been cleared.',
        'Consent Withdrawn'
      );
      await refreshHome();
    } catch {
      feedback.error('Unable to withdraw profile consent right now.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleOfficialRedirect = async (rec: SchemeRecommendationItem) => {
    const targetUrl = rec.officialApplicationUrl || rec.officialWebsiteUrl;
    if (!isStrictHttps(targetUrl)) {
      feedback.error('Only verified HTTPS official links may be opened.', 'Unsafe Link Blocked');
      return;
    }
    try {
      await workerSupportService.recordSchemeInteraction(
        rec.schemeId,
        {
          interactionType: 'REDIRECTED_OFFICIAL_PORTAL',
          officialUrlVisited: targetUrl,
          notes: `Opened from recommendation tier ${rec.eligibilityTier}`,
        },
        workerIdParam
      );
    } catch {
      // Allow opening verified link even if logging fails
    }
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    await loadData();
  };

  const handleToggleBookmark = async (rec: SchemeRecommendationItem) => {
    try {
      await workerSupportService.recordSchemeInteraction(
        rec.schemeId,
        {
          interactionType: 'BOOKMARKED',
          notes: rec.bookmarkedByWorker ? 'UNBOOKMARKED' : 'SAVED',
        },
        workerIdParam
      );
      await loadData();
    } catch {
      feedback.error('Could not update scheme bookmark.');
    }
  };

  const triSelect = (
    label: string,
    value: TriBool,
    setter: (v: TriBool) => void,
    ariaLabel: string
  ) => (
    <div>
      <label className="block text-xs font-semibold text-ink-primary mb-1">{label}</label>
      <CustomSelect
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => setter(e.target.value as TriBool)}
        className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold min-h-[42px]"
        options={[
          { value: 'UNSPECIFIED', label: 'Prefer not to say / Unknown' },
          { value: 'YES', label: 'Yes' },
          { value: 'NO', label: 'No' },
        ]}
      />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-[24px] liquid-glass-panel p-5 sm:p-6 border border-surface-border space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/15 text-[#1F3FAC] dark:text-blue-300 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Rule-Based &amp; Explainable · No Fake AI Scores
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-ink-primary mt-2">
              My Eligible Welfare Recommendations
            </h1>
            <p className="text-xs text-ink-secondary mt-0.5 max-w-xl">
              {recData?.transparencyNotice ||
                'Every recommendation states the exact government eligibility criteria matched and what requirements or documents are needed.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('recommendations')}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold min-h-[40px] ${
                activeTab === 'recommendations'
                  ? 'bg-[#1F3FAC] text-white'
                  : 'bg-surface-card border border-surface-border text-ink-primary'
              }`}
            >
              Recommendations ({recData?.totalEvaluatedCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wizard')}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold min-h-[40px] ${
                activeTab === 'wizard'
                  ? 'bg-[#1F3FAC] text-white'
                  : 'bg-surface-card border border-surface-border text-ink-primary'
              }`}
            >
              Eligibility Wizard
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-surface-border bg-surface-card text-xs font-semibold text-ink-primary min-h-[40px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </section>

      {/* Wizard View */}
      {activeTab === 'wizard' ? (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-[24px] liquid-glass-panel p-5 sm:p-6 border border-surface-border space-y-5"
        >
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-2 text-xs">
            <div className="flex items-start gap-2 font-bold text-emerald-800 dark:text-emerald-300">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Opt-In Privacy &amp; Non-PII Safeguards ({profileMeta?.consentPolicyVersion || 'DPDP'})</span>
            </div>
            <p className="text-ink-secondary leading-relaxed">
              {profileMeta?.consentNotice ||
                'Raw Aadhaar numbers, OTPs, and biometrics are never stored here. Only high-level household indicators are used locally for transparent scheme matching.'}
            </p>
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer font-semibold text-ink-primary">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#1F3FAC]"
              />
              <span>
                I consent to using these non-PII household attributes to evaluate matching government welfare schemes for my WorkerTrust profile.
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">Home State</label>
              <CustomSelect
                aria-label="Home State"
                value={homeState}
                onChange={(e) => setHomeState(e.target.value)}
                className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold min-h-[42px]"
                options={STATE_OPTIONS}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">Current Work State</label>
              <CustomSelect
                aria-label="Current Work State"
                value={currentState}
                onChange={(e) => setCurrentState(e.target.value)}
                className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold min-h-[42px]"
                options={STATE_OPTIONS}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">Housing Situation</label>
              <CustomSelect
                aria-label="Housing Situation"
                value={housingSituation}
                onChange={(e) => setHousingSituation(e.target.value as HousingSituation)}
                className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold min-h-[42px]"
                options={[
                  { value: 'UNDISCLOSED', label: 'Prefer not to say' },
                  { value: 'RENTED', label: 'Rented Room / House' },
                  { value: 'SITE_CAMP', label: 'Construction Site Labour Camp' },
                  { value: 'HOMELESS_NEEDING_HOUSING', label: 'Temporary Shelter / No Pucca House' },
                  { value: 'OWN_HOUSE', label: 'Already Own Pucca House' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">Annual Household Income Band</label>
              <CustomSelect
                aria-label="Annual Household Income Band"
                value={annualIncomeBand}
                onChange={(e) => setAnnualIncomeBand(e.target.value)}
                className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold min-h-[42px]"
                options={[
                  { value: 'UNDISCLOSED', label: 'Prefer not to say' },
                  { value: 'BELOW_1_LAKH', label: 'Below ₹1,00,000 / year' },
                  { value: '1_TO_1_2_LAKH', label: '₹1,00,000 – ₹1,20,000 / year' },
                  { value: '1_2_TO_3_LAKH', label: '₹1,20,000 – ₹3,00,000 / year (EWS)' },
                  { value: 'ABOVE_3_LAKH', label: 'Above ₹3,00,000 / year' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">Ration Card Status</label>
              <CustomSelect
                aria-label="Ration Card Status"
                value={rationCardStatus}
                onChange={(e) => setRationCardStatus(e.target.value)}
                className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold min-h-[42px]"
                options={[
                  { value: 'UNDISCLOSED', label: 'Prefer not to say' },
                  { value: 'PHH_PRIORITY', label: 'Priority Household (PHH)' },
                  { value: 'AAY_ANTYODAYA', label: 'Antyodaya Anna Yojana (AAY)' },
                  { value: 'SMART_CARD_TN', label: 'Tamil Nadu Smart Family Card' },
                  { value: 'NPHH', label: 'Non-Priority / General Card' },
                  { value: 'NONE', label: 'No Ration Card' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-primary mb-1">
                Dependent Family Members Count
              </label>
              <input
                type="number"
                min={0}
                max={20}
                aria-label="Dependent Family Members Count"
                value={dependentsCount}
                onChange={(e) => setDependentsCount(e.target.value)}
                className="w-full rounded-xl bg-surface-card border border-surface-border px-3 py-2.5 text-sm text-ink-primary min-h-[44px]"
              />
            </div>

            {triSelect('Do you have school/college-going children?', hasSchoolChildren, setHasSchoolChildren, 'School-going children')}
            {triSelect('Registered on e-Shram Portal?', eshramRegistered, setEshramRegistered, 'Registered on e-Shram')}
            {triSelect('Registered on Tamil Nadu Welfare Board (TNCWWB)?', tnuwwbRegistered, setTnuwwbRegistered, 'Registered on TNCWWB')}
            {triSelect('Registered on State BOCW Board?', bocwRegistered, setBocwRegistered, 'Registered on State BOCW')}
            {triSelect('Active Savings / Jan-Dhan Bank Account?', bankAccountActive, setBankAccountActive, 'Active Bank Account')}
            {triSelect('Bank Account Seeded with Aadhaar?', aadhaarSeeded, setAadhaarSeeded, 'Bank Account Aadhaar Seeded')}
            {triSelect('Disability / Workplace Injury Support Needed?', disabilitySupport, setDisabilitySupport, 'Disability Support Needed')}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-surface-border">
            {profileMeta?.profile.profileConsentGranted ? (
              <button
                type="button"
                onClick={() => setWithdrawModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold min-h-[42px]"
              >
                <Trash2 className="w-4 h-4" />
                <span>Withdraw Consent &amp; Clear Profile</span>
              </button>
            ) : (
              <Link
                to="/worker-support/schemes"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F3FAC] dark:text-blue-300 hover:underline"
              >
                <FileBadge2 className="w-4 h-4" />
                <span>Browse All Schemes Without Profiling</span>
              </Link>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-[#1F3FAC] hover:bg-[#19338D] text-white text-xs font-bold min-h-[44px] disabled:opacity-60"
            >
              {savingProfile ? 'Evaluating Rules...' : 'Save Consent & Compute Eligible Schemes'}
            </button>
          </div>
        </form>
      ) : (
        /* Recommendations Feed */
        <div className="space-y-4">
          {!recData?.profileConsentGranted ? (
            <div className="rounded-3xl liquid-glass-panel p-6 sm:p-8 border border-surface-border text-center space-y-3 max-w-2xl mx-auto">
              <ShieldCheck className="w-8 h-8 text-[#1F3FAC] dark:text-blue-400 mx-auto" />
              <h2 className="text-base font-bold text-ink-primary">
                Complete the Opt-In Eligibility Wizard to Personalize Benefits
              </h2>
              <p className="text-xs text-ink-secondary">
                No personal recommendations are stored until you grant explicit consent. You can also browse every scheme freely in the Government Schemes Catalogue.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('wizard')}
                  className="px-4 py-2.5 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
                >
                  Open Opt-In Eligibility Wizard
                </button>
                <Link
                  to="/worker-support/schemes"
                  className="px-4 py-2.5 rounded-xl border border-surface-border bg-surface-card text-xs font-semibold text-ink-primary"
                >
                  Browse Full Catalogue
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Tier Summary Strip */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTierFilter('ALL')}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border min-h-[40px] ${
                    tierFilter === 'ALL'
                      ? 'bg-[#1F3FAC] text-white border-[#1F3FAC]'
                      : 'bg-surface-card border-surface-border text-ink-primary'
                  }`}
                >
                  All Evaluated ({recData.totalEvaluatedCount})
                </button>
                {(Object.keys(TIER_META) as EligibilityTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border min-h-[40px] ${
                      tierFilter === tier
                        ? 'bg-[#1F3FAC] text-white border-[#1F3FAC]'
                        : 'bg-surface-card border-surface-border text-ink-primary'
                    }`}
                  >
                    {TIER_META[tier].label} ({recData.tierCounts[tier] ?? 0})
                  </button>
                ))}
              </div>

              {/* Recommendation Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {recData.recommendations.map((rec) => {
                  const meta = TIER_META[rec.eligibilityTier];
                  const TierIcon = meta.icon;
                  return (
                    <article
                      key={rec.id}
                      className="rounded-[24px] liquid-glass-panel p-5 border border-surface-border flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            <TierIcon className="w-3.5 h-3.5" />
                            <span>{meta.label}</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => void handleToggleBookmark(rec)}
                            aria-label={
                              rec.bookmarkedByWorker
                                ? `Remove bookmark for ${rec.schemeName}`
                                : `Bookmark ${rec.schemeName}`
                            }
                            className={`p-2 rounded-full border min-h-[36px] min-w-[36px] inline-flex items-center justify-center ${
                              rec.bookmarkedByWorker
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-surface-card border-surface-border text-ink-secondary'
                            }`}
                          >
                            {rec.bookmarkedByWorker ? (
                              <BookmarkCheck className="w-4 h-4" />
                            ) : (
                              <Bookmark className="w-4 h-4" />
                            )}
                          </button>
                        </div>

                        <div>
                          <p className="text-[11px] font-mono text-ink-muted">
                            {rec.schemeCode} · Rules checked on catalogue v{rec.evaluatedSchemeVersion}
                            {rec.governmentLevel === 'CENTRAL'
                              ? ' · Central Govt'
                              : ` · ${rec.stateName || rec.stateCode}`}
                          </p>
                          <h2 data-i18n-skip="true" className="text-base font-bold text-ink-primary mt-0.5">
                            {rec.schemeName}
                          </h2>
                          <p className="text-xs text-ink-secondary mt-1">{rec.ruleExplanation}</p>
                        </div>

                        {rec.matchedRules.length > 0 && (
                          <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/20 p-3 text-xs space-y-1">
                            <p className="font-bold text-emerald-700 dark:text-emerald-300">
                              Matched Criteria
                            </p>
                            <ul className="list-disc pl-4 text-ink-secondary space-y-0.5">
                              {rec.matchedRules.map((m, idx) => (
                                <li key={idx}>{m}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {rec.missingRequirements.length > 0 && (
                          <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 p-3 text-xs space-y-1">
                            <p className="font-bold text-amber-800 dark:text-amber-300">
                              Missing / Verify Before Applying
                            </p>
                            <ul className="list-disc pl-4 text-ink-secondary space-y-0.5">
                              {rec.missingRequirements.map((m, idx) => (
                                <li key={idx}>{m}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-surface-border flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ReadAloudButton
                            compact
                            text={`${rec.schemeName}. ${rec.ruleExplanation}`}
                            languageCode={languageCode}
                            readLabel={copy.listenLabel}
                            stopLabel={copy.stopLabel}
                          />
                          <span className="text-[11px] text-ink-muted">
                            Redirects: {rec.totalRedirectCount}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleOfficialRedirect(rec)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1F3FAC] hover:bg-[#19338D] text-white text-xs font-semibold min-h-[40px]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Verify &amp; Apply on Official Portal</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Consent Withdrawal Confirmation Modal */}
      <Modal
        isOpen={withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        title="Withdraw Welfare Profile Consent?"
        subtitle="Your household answers and stored recommendations will be deleted."
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-ink-secondary leading-relaxed">
            Confirming will remove your optional family, housing, income, and registration indicators from Worker Support and purge personalized recommendations. You can continue using Nearby Facilities and browsing the Government Schemes Catalogue freely.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setWithdrawModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-surface-border bg-surface-card text-ink-primary font-semibold"
            >
              Keep Profile
            </button>
            <button
              type="button"
              disabled={savingProfile}
              onClick={() => void handleWithdrawConsent()}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Confirm Withdraw &amp; Clear
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
