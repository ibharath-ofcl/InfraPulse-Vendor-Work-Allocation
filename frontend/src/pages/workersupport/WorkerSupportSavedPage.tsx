import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Car, Clock, ExternalLink, Footprints, MapPin, Navigation, Trash2 } from 'lucide-react';
import { useFeedback } from '../../context/FeedbackContext';
import { WorkerSupportMap } from '../../components/maps/WorkerSupportMap';
import { workerSupportService } from '../../services/workerSupportService';
import { FacilityDirectionsResponse, FacilityItem } from '../../types/workerSupport';
import { useWorkerSupport } from './WorkerSupportContext';

export const WorkerSupportSavedPage: React.FC = () => {
  const { homeData, origin, isWorkerSession, selectedOperatorWorkerId, loading: contextLoading, refreshHome } =
    useWorkerSupport();
  const feedback = useFeedback();

  const [saved, setSaved] = useState<FacilityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<FacilityItem | null>(null);
  const [directions, setDirections] = useState<FacilityDirectionsResponse | null>(null);
  const [travelMode, setTravelMode] = useState<'WALKING' | 'DRIVING'>('WALKING');

  const workerIdParam = isWorkerSession ? undefined : selectedOperatorWorkerId;

  const loadSaved = useCallback(async () => {
    if (!isWorkerSession && !workerIdParam) {
      if (!contextLoading) {
        setSaved([]);
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    try {
      const items = await workerSupportService.listSavedFacilities(workerIdParam);
      setSaved(items);
    } catch {
      feedback.error('Unable to load saved places.');
    } finally {
      setLoading(false);
    }
  }, [contextLoading, feedback, isWorkerSession, workerIdParam]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const handleRemove = async (facility: FacilityItem) => {
    try {
      await workerSupportService.unsaveFacility(facility.id, workerIdParam);
      if (selected?.id === facility.id) {
        setSelected(null);
        setDirections(null);
      }
      feedback.info(`Removed ${facility.name} from Saved Places`);
      await Promise.all([loadSaved(), refreshHome()]);
    } catch {
      feedback.error('Could not remove saved facility.');
    }
  };

  const handleDirections = async (facility: FacilityItem, mode: 'WALKING' | 'DRIVING' = travelMode) => {
    setSelected(facility);
    try {
      const dir = await workerSupportService.getDirections(facility.id, {
        workerId: workerIdParam,
        originLat: origin.lat ?? undefined,
        originLng: origin.lng ?? undefined,
        travelMode: mode,
      });
      setDirections(dir);
    } catch {
      feedback.warning('Route lookup failed; use the verified address directly.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[24px] liquid-glass-panel p-5 border border-surface-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-ink-primary flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-[#1F3FAC] dark:text-blue-400" />
            <span>Saved Places</span>
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            Quick access and walking/driving directions to bookmarked canteens, drinking water booths, hospitals, and CSC centres.
          </p>
        </div>
        <Link
          to="/worker-support/nearby"
          className="px-4 py-2 rounded-full bg-[#1F3FAC] text-white text-xs font-semibold"
        >
          Discover More Places
        </Link>
      </div>

      {loading ? (
        <div className="rounded-[24px] liquid-glass-panel p-6 text-xs text-ink-secondary">
          Loading bookmarked facilities...
        </div>
      ) : saved.length === 0 ? (
        <div className="rounded-[24px] liquid-glass-panel p-8 text-center space-y-2 border border-surface-border">
          <Bookmark className="w-8 h-8 text-ink-muted mx-auto" />
          <p className="text-sm font-bold text-ink-primary">No Saved Places Yet</p>
          <p className="text-xs text-ink-secondary">
            Tap Save on any clinic, restaurant, shelter, or water booth in Nearby Places to pin it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-3">
            <WorkerSupportMap
              site={homeData?.selectedSite}
              originLat={origin.lat}
              originLng={origin.lng}
              originLabel={origin.label}
              originSource={origin.mode}
              facilities={saved}
              selectedFacilityId={selected?.id}
              directions={directions}
              onSelectFacility={(f) => setSelected(f)}
              height="420px"
            />

            {directions && selected && (
              <div className="rounded-[24px] liquid-glass-panel p-4 border border-[#1F3FAC]/35 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-ink-primary">
                    Route to {directions.facilityName}: {directions.distanceKm.toFixed(2)} km
                    {directions.durationSeconds != null
                      ? ` (~${Math.max(1, Math.round(directions.durationSeconds / 60))} min ${directions.travelMode.toLowerCase()})`
                      : ' (straight-line distance only)'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTravelMode('WALKING');
                        void handleDirections(selected, 'WALKING');
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        travelMode === 'WALKING'
                          ? 'bg-[#1F3FAC] text-white'
                          : 'bg-surface-card border border-surface-border text-ink-secondary'
                      }`}
                    >
                      <Footprints className="w-3.5 h-3.5" />
                      <span>Walk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTravelMode('DRIVING');
                        void handleDirections(selected, 'DRIVING');
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        travelMode === 'DRIVING'
                          ? 'bg-[#1F3FAC] text-white'
                          : 'bg-surface-card border border-surface-border text-ink-secondary'
                      }`}
                    >
                      <Car className="w-3.5 h-3.5" />
                      <span>Drive</span>
                    </button>
                  </div>
                </div>
                {directions.durationSeconds != null && (
                  <p className="text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Estimated {directions.travelMode.toLowerCase()} time: ~{Math.max(1, Math.round(directions.durationSeconds / 60))} min
                  </p>
                )}
                {directions.fallbackNotice && (
                  <p className="text-amber-600 dark:text-amber-300">{directions.fallbackNotice}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <a
                    href={directions.osmDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1F3FAC] text-white font-semibold"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>OpenStreetMap</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={directions.geoUri}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-card border border-surface-border font-semibold text-ink-primary"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Device Map</span>
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-3">
            {saved.map((f) => (
              <div
                key={f.id}
                className="rounded-[24px] liquid-glass-panel p-4 border border-surface-border flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  {f.savedLabel && (
                    <span className="inline-block px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold mb-1">
                      {f.savedLabel}
                    </span>
                  )}
                  <h2 className="text-sm font-bold text-ink-primary">{f.name}</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    {[f.addressLine, f.locality, f.district, f.pincode].filter(Boolean).join(', ')}
                  </p>
                  {f.distanceKm != null && (
                    <p className="text-xs font-semibold text-[#1F3FAC] dark:text-blue-400 mt-1">
                      {f.distanceKm.toFixed(2)} km from {origin.label}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleDirections(f)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#1F3FAC] text-white text-xs font-semibold min-h-[36px]"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Route</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${f.name} from saved`}
                    onClick={() => void handleRemove(f)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-card border border-surface-border hover:border-rose-500/40 hover:text-rose-600 text-xs font-semibold min-h-[36px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
