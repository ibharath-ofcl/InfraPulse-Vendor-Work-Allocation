import React, { useEffect, useState } from 'react';
import { Building2, LocateFixed, MapPin, Navigation, Search, ShieldCheck } from 'lucide-react';
import { workerSupportService } from '../../services/workerSupportService';
import { LocationSearchCandidate } from '../../types/workerSupport';
import { useWorkerSupport } from './WorkerSupportContext';

export const LocationSelectorBar: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    homeData,
    origin,
    useAssignedSiteOrigin,
    requestGpsOrigin,
    selectManualLocation,
    switchSite,
  } = useWorkerSupport();

  const [manualOpen, setManualOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<LocationSearchCandidate[]>([]);

  useEffect(() => {
    if (!manualOpen || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      void workerSupportService
        .searchLocations(query)
        .then((items) => setResults(items))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 320);
    return () => clearTimeout(timer);
  }, [manualOpen, query]);

  const activeSites = homeData?.activeSites ?? [];

  return (
    <section
      aria-label="Reference location controls"
      className={`rounded-2xl liquid-glass-panel border border-surface-border ${compact ? 'p-3.5' : 'p-4 sm:p-5'} space-y-3`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Active Reference Location
          </p>
          <p className="text-sm font-bold text-ink-primary flex items-center gap-1.5 mt-0.5 truncate">
            <MapPin className="w-4 h-4 text-[#1F3FAC] dark:text-blue-400 shrink-0" />
            <span className="truncate">{origin.label}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setManualOpen(false);
              useAssignedSiteOrigin();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold min-h-[40px] transition-colors ${
              origin.mode === 'ASSIGNED_CONSTRUCTION_SITE'
                ? 'bg-[#1F3FAC] text-white shadow-sm'
                : 'bg-surface-card border border-surface-border text-ink-primary hover:bg-surface-hover'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Assigned Site</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setManualOpen(false);
              requestGpsOrigin();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold min-h-[40px] transition-colors ${
              origin.mode === 'CURRENT_LOCATION_OPT_IN'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'bg-surface-card border border-surface-border text-ink-primary hover:bg-surface-hover'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Use My GPS (Optional)</span>
          </button>

          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold min-h-[40px] transition-colors ${
              origin.mode === 'MANUAL_LOCATION_SEARCH' || manualOpen
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-surface-card border border-surface-border text-ink-primary hover:bg-surface-hover'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search Place / PIN</span>
          </button>
        </div>
      </div>

      {/* Multi-Site Selector when Worker holds multiple active site assignments */}
      {activeSites.length > 1 && origin.mode === 'ASSIGNED_CONSTRUCTION_SITE' && (
        <div className="pt-2 border-t border-surface-border flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-ink-muted inline-flex items-center gap-1">
            <LocateFixed className="w-3.5 h-3.5" />
            Switch Assigned Worksite:
          </span>
          {activeSites.map((site) => (
            <button
              key={site.assignmentId}
              type="button"
              onClick={() => {
                if (site.projectId && site.workZoneId) {
                  void switchSite(site.projectId, site.workZoneId);
                }
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                site.selected
                  ? 'bg-blue-600 text-white'
                  : 'bg-surface-card border border-surface-border text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {site.zoneName} ({site.pincode})
            </button>
          ))}
        </div>
      )}

      {/* Manual Location Search Box (Nominatim + InfraPulse WorkZones) */}
      {manualOpen && (
        <div className="pt-2 border-t border-surface-border space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-3" />
            <input
              type="search"
              aria-label="Search city, area, or PIN code"
              placeholder="Enter locality, district, or 6-digit PIN code (e.g. Anna Nagar, 600040)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-card border border-surface-border text-xs sm:text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-[#1F3FAC]"
            />
          </div>

          {searching && <p className="text-xs text-ink-muted">Searching OpenStreetMap &amp; InfraPulse work zones...</p>}

          {results.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto">
              {results.map((cand, idx) => (
                <button
                  key={`${cand.source}-${idx}`}
                  type="button"
                  onClick={() => {
                    selectManualLocation(cand);
                    setManualOpen(false);
                  }}
                  className="text-left p-2.5 rounded-xl bg-surface-card hover:bg-surface-hover border border-surface-border transition-colors"
                >
                  <p className="text-xs font-semibold text-ink-primary line-clamp-1">{cand.displayName}</p>
                  <p className="text-[11px] text-ink-muted flex items-center justify-between mt-0.5">
                    <span>{[cand.district, cand.state, cand.pincode].filter(Boolean).join(', ')}</span>
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/12 text-blue-600 dark:text-blue-300 text-[10px] font-bold">
                      {cand.source === 'INFRAPULSE_WORK_ZONE' ? 'Site Zone' : 'OSM'}
                    </span>
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-ink-muted flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span>
          Location permission is optional. Your assigned construction site is never overwritten by device GPS.
        </span>
      </p>
    </section>
  );
};
