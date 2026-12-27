import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  Building2,
  CheckCircle2,
  Compass,
  Droplets,
  FileBadge2,
  HeartPulse,
  HelpCircle,
  MapPin,
  RefreshCw,
  UtensilsCrossed,
} from 'lucide-react';
import { useI18n } from '../../i18n/DomTranslationObserver';
import { ReadAloudButton } from '../../components/workersupport/ReadAloudButton';
import { useWorkerSupport } from './WorkerSupportContext';
import { LocationSelectorBar } from './LocationSelectorBar';
import { MotionStaggerCard, MotionStaggerGrid } from '../../components/common/MotionPrimitives';
import { getWorkerSupportCopy, normalizeWorkerSupportLang } from './workerSupportCopy';

export const WorkerSupportHomePage: React.FC = () => {
  const { language } = useI18n();
  const { homeData, loading, error, refreshHome, markNotificationRead } = useWorkerSupport();

  if (loading && !homeData) {
    return (
      <div className="rounded-2xl liquid-glass-panel p-8 text-center text-sm text-ink-secondary">
        Loading Worker Support home details...
      </div>
    );
  }

  if (error && !homeData) {
    return (
      <div role="alert" className="rounded-2xl liquid-glass-panel border border-rose-500/35 p-6 space-y-3">
        <p className="text-sm font-bold text-rose-600 dark:text-rose-400">{error}</p>
        <button
          type="button"
          onClick={() => void refreshHome()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1F3FAC] text-white text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (!homeData) {
    return (
      <div className="rounded-2xl liquid-glass-panel p-8 text-center space-y-2">
        <p className="text-base font-bold text-ink-primary">No Eligible Worker Selected</p>
        <p className="text-xs text-ink-secondary">
          Select an approved or active worker from the selector above to inspect their Worker Support portal.
        </p>
      </div>
    );
  }

  const { worker, selectedSite } = homeData;
  const activeLang = normalizeWorkerSupportLang(
    language === 'en' ? worker.preferredLanguage : language
  );
  const copy = getWorkerSupportCopy(activeLang);
  const homeReadoutText = `${copy.welcomePrefix} ${worker.fullName}. ${
    selectedSite
      ? `Assigned project ${selectedSite.projectName} at ${selectedSite.zoneName}, PIN ${selectedSite.pincode || ''}. `
      : 'No active site coordinates today. '
  }Nearby verified facilities: ${homeData.nearbyVerifiedFacilitiesCount}. Active schemes: ${homeData.activeSchemesCount}. ${copy.emergencyStripText}`;

  return (
    <div className="space-y-5">
      {/* Assigned Worker & Construction Site Header Card */}
      <section className="rounded-3xl liquid-glass-panel p-5 sm:p-6 border border-surface-border space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Verified WorkerTrust Identity · {worker.status?.replace(/_/g, ' ')}
            </span>
            <h1 data-i18n-skip="true" className="text-xl sm:text-2xl font-bold text-ink-primary mt-2">
              {copy.welcomePrefix}, {worker.fullName}
            </h1>
            <p className="text-xs text-ink-secondary mt-0.5">
              {worker.jobRole?.replace(/_/g, ' ') || 'Construction Specialist'} · ID {worker.workerCode}
              {worker.vendorName ? ` · ${worker.vendorName}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ReadAloudButton
              text={homeReadoutText}
              languageCode={activeLang}
              readLabel={copy.listenLabel}
              stopLabel={copy.stopLabel}
            />
            <button
              type="button"
              onClick={() => void refreshHome()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-surface-card text-xs font-semibold text-ink-primary hover:bg-surface-hover min-h-[40px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div
          data-i18n-skip="true"
          className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2 text-xs font-semibold text-rose-800 dark:text-rose-300"
        >
          {copy.emergencyStripText}
        </div>

        {/* Assigned Site Box */}
        {selectedSite ? (
          <div className="rounded-2xl bg-surface-card/85 border border-surface-border p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <p className="text-ink-muted font-semibold uppercase text-[10px]">Assigned Project</p>
              <p className="text-sm font-bold text-ink-primary mt-0.5 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
                <span>{selectedSite.projectName}</span>
              </p>
              <p className="text-ink-secondary mt-0.5">{selectedSite.projectCode} · {selectedSite.projectType?.replace(/_/g, ' ')}</p>
            </div>
            <div>
              <p className="text-ink-muted font-semibold uppercase text-[10px]">Current Work Zone &amp; PIN</p>
              <p className="text-sm font-bold text-ink-primary mt-0.5 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{selectedSite.zoneName}</span>
              </p>
              <p className="text-ink-secondary mt-0.5">
                {[selectedSite.locality, selectedSite.district, selectedSite.state, selectedSite.pincode]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
            <div>
              <p className="text-ink-muted font-semibold uppercase text-[10px]">Site Assignment Window</p>
              <p className="text-sm font-bold text-ink-primary mt-0.5">
                {selectedSite.startDate || 'Active'} → {selectedSite.endDate || 'Ongoing'}
              </p>
              <p className="text-ink-secondary mt-0.5">
                {homeData.hasAssignedSiteCoordinates
                  ? `Site Coords Verified (${selectedSite.centerLatitude?.toFixed(4)}, ${selectedSite.centerLongitude?.toFixed(4)})`
                  : 'Site coordinates missing — select location manually'}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>No active worksite assignment found today. You can still search facilities by city/PIN and check government schemes.</span>
          </div>
        )}
      </section>

      {/* 3-Mode Location Selector */}
      <LocationSelectorBar />

      {/* Large Thumb-Friendly Service Cards */}
      <MotionStaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MotionStaggerCard>
          <Link
            to="/worker-support/nearby"
            className="block rounded-2xl liquid-glass-panel p-5 border border-surface-border hover:border-[#1F3FAC]/50 transition-all h-full"
          >
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl bg-blue-500/15 text-[#1F3FAC] dark:text-blue-400">
                <MapPin className="w-5 h-5" />
              </span>
              <span className="text-2xl font-bold text-ink-primary">{homeData.nearbyVerifiedFacilitiesCount}</span>
            </div>
            <h2 className="text-base font-bold text-ink-primary mt-3">Nearby Essential Places</h2>
            <p className="text-xs text-ink-secondary mt-1">
              Interactive Leaflet/OSM map, 1–10 km distance filters, and live directions from site.
            </p>
          </Link>
        </MotionStaggerCard>

        <MotionStaggerCard>
          <Link
            to="/worker-support/food-stay"
            className="block rounded-2xl liquid-glass-panel p-5 border border-surface-border hover:border-amber-500/50 transition-all h-full"
          >
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <UtensilsCrossed className="w-5 h-5" />
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                Mess &amp; Stay
              </span>
            </div>
            <h2 className="text-base font-bold text-ink-primary mt-3">Food &amp; Accommodation</h2>
            <p className="text-xs text-ink-secondary mt-1">
              Affordable meals, Amma Unavagam canteens, hostels, shelters &amp; rental dormitories.
            </p>
          </Link>
        </MotionStaggerCard>

        <MotionStaggerCard>
          <Link
            to="/worker-support/healthcare"
            className="block rounded-2xl liquid-glass-panel p-5 border border-surface-border hover:border-rose-500/50 transition-all h-full"
          >
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <HeartPulse className="w-5 h-5" />
              </span>
              <span className="p-2 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300">
                <Droplets className="w-4 h-4" />
              </span>
            </div>
            <h2 className="text-base font-bold text-ink-primary mt-3">Healthcare, Water &amp; CSC</h2>
            <p className="text-xs text-ink-secondary mt-1">
              Govt hospitals, safe drinking water kiosks, public toilets, e-Sevai centres &amp; schools.
            </p>
          </Link>
        </MotionStaggerCard>

        <MotionStaggerCard>
          <Link
            to="/worker-support/schemes"
            className="block rounded-2xl liquid-glass-panel p-5 border border-surface-border hover:border-emerald-500/50 transition-all h-full"
          >
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <FileBadge2 className="w-5 h-5" />
              </span>
              <span className="text-2xl font-bold text-ink-primary">{homeData.activeSchemesCount}</span>
            </div>
            <h2 className="text-base font-bold text-ink-primary mt-3">Government Welfare Schemes</h2>
            <p className="text-xs text-ink-secondary mt-1">
              Official Central &amp; State welfare benefits with verified government portal links.
            </p>
          </Link>
        </MotionStaggerCard>

        <MotionStaggerCard>
          <Link
            to="/worker-support/saved"
            className="block rounded-2xl liquid-glass-panel p-5 border border-surface-border hover:border-indigo-500/50 transition-all h-full"
          >
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <Bookmark className="w-5 h-5" />
              </span>
              <span className="text-2xl font-bold text-ink-primary">{homeData.savedFacilitiesCount}</span>
            </div>
            <h2 className="text-base font-bold text-ink-primary mt-3">Saved Places</h2>
            <p className="text-xs text-ink-secondary mt-1">
              Quick directions to your bookmarked canteens, clinics, and safe drinking water booths.
            </p>
          </Link>
        </MotionStaggerCard>

        <MotionStaggerCard>
          <Link
            to="/worker-support/help"
            className="block rounded-2xl liquid-glass-panel p-5 border border-surface-border hover:border-violet-500/50 transition-all h-full"
          >
            <div className="flex items-center justify-between">
              <span className="p-2.5 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
                <HelpCircle className="w-5 h-5" />
              </span>
              <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                {homeData.openIssueReportsCount} Open Reports
              </span>
            </div>
            <h2 className="text-base font-bold text-ink-primary mt-3">Emergency &amp; Help</h2>
            <p className="text-xs text-ink-secondary mt-1">
              108/112 emergency contacts, safety reporting history, and official worker support desk.
            </p>
          </Link>
        </MotionStaggerCard>
      </MotionStaggerGrid>

      {/* Notifications & Safety Alerts */}
      <section className="rounded-2xl liquid-glass-panel p-5 border border-surface-border space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-primary flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400" />
            <span>Welfare &amp; Facility Notifications</span>
          </h2>
          <span className="text-xs text-ink-muted">
            {homeData.unreadNotificationsCount} unread
          </span>
        </div>

        {homeData.recentNotifications.length === 0 ? (
          <div className="rounded-xl bg-surface-card/70 border border-surface-border p-4 text-xs text-ink-secondary flex items-center gap-2">
            <Compass className="w-4 h-4 text-blue-500 shrink-0" />
            <span>No welfare alerts yet. Updates on reported water points or matching schemes will appear here.</span>
          </div>
        ) : (
          <div className="space-y-2">
            {homeData.recentNotifications.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                  n.read
                    ? 'bg-surface-card/60 border-surface-border opacity-80'
                    : 'bg-blue-500/8 border-blue-500/30'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-ink-primary">{n.title}</p>
                  <p className="text-xs text-ink-secondary mt-0.5">{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#1F3FAC] text-white text-[11px] font-semibold shrink-0"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
