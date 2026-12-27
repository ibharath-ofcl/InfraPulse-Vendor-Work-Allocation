import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, LocateFixed, MapPin, Maximize2, RotateCcw, WifiOff } from 'lucide-react';
import { ErrorBoundary } from '../common/ErrorBoundary';
import {
  AssignedSite,
  FacilityCategory,
  FacilityDirectionsResponse,
  FacilityItem,
} from '../../types/workerSupport';
import { MapZoneData } from './WorkZoneMap';
import {
  attachResilientOsmTiles,
  clusterZonesForZoom,
  filterZonesInViewport,
  GeoBounds,
  OsmTileStatus,
  simplifyGeoJsonGeometry,
} from '../../utils/mapGeometry';

export interface WorkerSupportMapProps {
  site?: AssignedSite | null;
  originLat?: number | null;
  originLng?: number | null;
  originLabel?: string;
  originSource?: string;
  facilities: FacilityItem[];
  selectedFacilityId?: string | null;
  directions?: FacilityDirectionsResponse | null;
  onSelectFacility?: (facility: FacilityItem) => void;
  onResetFilters?: () => void;
  height?: string;
  className?: string;
}

const CATEGORY_STYLE: Record<FacilityCategory, { color: string; shortLabel: string; label: string }> = {
  FOOD: { color: '#D97706', shortLabel: 'FD', label: 'Food & Mess' },
  ACCOMMODATION: { color: '#4F46E5', shortLabel: 'ST', label: 'Accommodation' },
  HEALTHCARE: { color: '#E11D48', shortLabel: 'HC', label: 'Healthcare' },
  DRINKING_WATER: { color: '#0284C7', shortLabel: 'W', label: 'Drinking Water' },
  SANITATION_REST: { color: '#0D9488', shortLabel: 'SR', label: 'Sanitation & Rest' },
  GOVT_ASSISTANCE: { color: '#1F3FAC', shortLabel: 'GS', label: 'Govt Assistance' },
  EDUCATION: { color: '#7C3AED', shortLabel: 'ED', label: 'Education' },
};

function createSitePinIcon(label: string, isCustomOrigin = false): L.DivIcon {
  const bg = isCustomOrigin ? '#7C3AED' : '#0F172A';
  const ring = isCustomOrigin ? 'rgba(124, 58, 237, 0.25)' : 'rgba(31, 63, 172, 0.28)';
  const text = isCustomOrigin ? 'YOU' : 'SITE';
  return L.divIcon({
    className: 'worker-support-origin-pin',
    html: `
      <div title="${label.replace(/"/g, '&quot;')}" style="
        display:flex;align-items:center;justify-content:center;
        width:36px;height:36px;border-radius:12px;
        background:${bg};color:#fff;font-size:9px;font-weight:800;letter-spacing:0.04em;
        border:2px solid #fff;box-shadow:0 0 0 4px ${ring}, 0 6px 14px rgba(15,23,42,0.35);
      ">${text}</div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function createFacilityIcon(facility: FacilityItem, isSelected: boolean): L.DivIcon {
  const style = CATEGORY_STYLE[facility.category] || { color: '#2563EB', shortLabel: 'PL', label: 'Place' };
  const borderColor =
    facility.verificationStatus === 'FLAGGED_UNSAFE'
      ? '#DC2626'
      : facility.verificationStatus === 'VERIFIED'
      ? '#10B981'
      : '#FFFFFF';
  const size = isSelected ? 36 : 30;
  const ring = isSelected ? `0 0 0 4px ${style.color}44, 0 8px 18px rgba(15,23,42,0.32)` : '0 4px 10px rgba(15,23,42,0.28)';

  return L.divIcon({
    className: 'worker-support-facility-pin',
    html: `
      <div style="
        width:${size}px;height:${size}px;border-radius:9999px;
        background:${style.color};color:#fff;
        display:flex;align-items:center;justify-content:center;
        font-size:${isSelected ? 11 : 10}px;font-weight:800;
        border:2.5px solid ${borderColor};
        box-shadow:${ring};
        transform:${isSelected ? 'scale(1.06)' : 'scale(1)'};
      ">${style.shortLabel}</div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2) - 4],
  });
}

function createClusterIcon(count: number, zoomBounds: GeoBounds): L.DivIcon {
  const px = count > 20 ? 40 : 34;
  return L.divIcon({
    className: 'worker-support-cluster-pin',
    html: `
      <div data-north="${zoomBounds.north}" style="
        width:${px}px;height:${px}px;border-radius:9999px;
        background:#1F3FAC;color:#fff;border:2.5px solid #fff;
        display:flex;align-items:center;justify-content:center;
        font-size:12px;font-weight:800;
        box-shadow:0 0 0 4px rgba(31,63,172,0.25), 0 6px 14px rgba(15,23,42,0.3);
      ">${count}</div>
    `,
    iconSize: [px, px],
    iconAnchor: [px / 2, px / 2],
  });
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const WorkerSupportMapInner: React.FC<WorkerSupportMapProps> = ({
  site,
  originLat,
  originLng,
  originLabel,
  originSource,
  facilities,
  selectedFacilityId,
  directions,
  onSelectFacility,
  onResetFilters,
  height = '420px',
  className = '',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.FeatureGroup | null>(null);
  const fittedKeyRef = useRef<string>('');
  const [tileStatus, setTileStatus] = useState<OsmTileStatus>('primary');
  const [clusteringEnabled, setClusteringEnabled] = useState(true);
  const [showSiteBoundary, setShowSiteBoundary] = useState(true);
  const [showRoute, setShowRoute] = useState(true);
  const [viewportZoom, setViewportZoom] = useState(14);
  const [viewportBounds, setViewportBounds] = useState<GeoBounds | null>(null);

  const validFacilities = useMemo(
    () =>
      facilities.filter(
        (f) =>
          typeof f.latitude === 'number' &&
          typeof f.longitude === 'number' &&
          !Number.isNaN(f.latitude) &&
          !Number.isNaN(f.longitude) &&
          f.latitude >= -90 &&
          f.latitude <= 90 &&
          f.longitude >= -180 &&
          f.longitude <= 180
      ),
    [facilities]
  );

  // Mount Leaflet map once using shared resilient OpenStreetMap tile pipeline
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    if ((mapContainerRef.current as unknown as { _leaflet_id?: number })._leaflet_id) return;

    const initialLat = originLat ?? site?.centerLatitude ?? 13.085;
    const initialLng = originLng ?? site?.centerLongitude ?? 80.2101;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true,
      fadeAnimation: false,
      zoomAnimation: false,
    });

    attachResilientOsmTiles(L, map, setTileStatus);

    const overlay = L.featureGroup().addTo(map);
    overlayLayerRef.current = overlay;
    mapInstanceRef.current = map;

    const syncViewport = () => {
      try {
        const b = map.getBounds();
        setViewportZoom(map.getZoom());
        setViewportBounds({
          north: b.getNorth(),
          south: b.getSouth(),
          east: b.getEast(),
          west: b.getWest(),
        });
      } catch {
        // Ignore reads during teardown
      }
    };

    map.on('zoomend', syncViewport);
    map.on('moveend', syncViewport);

    const timer = setTimeout(() => {
      map.invalidateSize({ pan: false });
      syncViewport();
    }, 100);

    return () => {
      clearTimeout(timer);
      try {
        map.off('zoomend', syncViewport);
        map.off('moveend', syncViewport);
        (map as unknown as { _panAnim?: { stop?: () => void } })._panAnim?.stop?.();
        map.stop();
        map.remove();
      } catch {
        // Ignore unmount races
      }
      mapInstanceRef.current = null;
      overlayLayerRef.current = null;
    };
  }, []);

  // Keep Leaflet container size synced across mobile/desktop layout switches
  useEffect(() => {
    const map = mapInstanceRef.current;
    const el = mapContainerRef.current;
    if (!map || !el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fitMapToActiveGeometry = () => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const coords: Array<[number, number]> = [];
    if (site?.centerLatitude != null && site?.centerLongitude != null) {
      coords.push([site.centerLatitude, site.centerLongitude]);
    }
    if (originLat != null && originLng != null) {
      coords.push([originLat, originLng]);
    }
    if (directions && directions.polylinePoints.length > 0 && showRoute) {
      for (const p of directions.polylinePoints) {
        coords.push([p.lat, p.lng]);
      }
    } else {
      for (const f of validFacilities.slice(0, 40)) {
        coords.push([f.latitude, f.longitude]);
      }
    }

    if (coords.length === 1) {
      map.setView(coords[0], 15, { animate: false });
    } else if (coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [44, 44], maxZoom: 16, animate: false });
    }
  };

  // Update markers, boundaries, and active route polyline cleanly
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = overlayLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    // 1. Assigned construction site boundary + geofence ring + site marker
    if (site && site.centerLatitude != null && site.centerLongitude != null) {
      if (showSiteBoundary) {
        if (site.hasPolygonBoundary && site.boundaryPolygonJson) {
          const simplified = simplifyGeoJsonGeometry(site.boundaryPolygonJson, viewportZoom);
          if (simplified) {
            try {
              L.geoJSON(simplified as GeoJSON.GeoJsonObject, {
                style: {
                  color: '#1F3FAC',
                  weight: 2,
                  opacity: 0.8,
                  fillColor: '#3B82F6',
                  fillOpacity: 0.12,
                },
              }).addTo(layerGroup);
            } catch {
              // Ignore malformed zone polygon
            }
          }
        }
        if (site.geofenceRadiusMeters && site.geofenceRadiusMeters > 0) {
          L.circle([site.centerLatitude, site.centerLongitude], {
            radius: site.geofenceRadiusMeters,
            color: '#1F3FAC',
            weight: 1.5,
            dashArray: '5, 5',
            fillColor: '#2563EB',
            fillOpacity: 0.06,
          }).addTo(layerGroup);
        }
      }

      const siteMarker = L.marker([site.centerLatitude, site.centerLongitude], {
        icon: createSitePinIcon(site.zoneName || 'Assigned Construction Site', false),
        zIndexOffset: 700,
      });
      siteMarker.bindPopup(
        `<div style="min-width:190px;font-family:Inter,sans-serif">
          <div style="font-size:10px;font-weight:700;color:#1F3FAC;text-transform:uppercase">Assigned Construction Site</div>
          <div style="font-size:13px;font-weight:700;color:#0F172A;margin-top:2px">${escapeHtml(site.zoneName || 'Work Zone')}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px">${escapeHtml(site.projectName || '')}</div>
          <div style="font-size:11px;color:#64748B;margin-top:2px">PIN: ${escapeHtml(site.pincode || '—')}</div>
        </div>`,
        { className: 'infrapulse-map-popup' }
      );
      siteMarker.addTo(layerGroup);
    }

    // 2. Custom GPS or manual search origin marker if different from site center
    if (
      originLat != null &&
      originLng != null &&
      originSource !== 'ASSIGNED_CONSTRUCTION_SITE' &&
      originSource !== 'SITE_UNASSIGNED_DB_VIEW'
    ) {
      const originMarker = L.marker([originLat, originLng], {
        icon: createSitePinIcon(originLabel || 'Selected Search Origin', true),
        zIndexOffset: 750,
      });
      originMarker.bindPopup(
        `<div style="font-family:Inter,sans-serif">
          <div style="font-size:10px;font-weight:700;color:#7C3AED;text-transform:uppercase">Search Origin</div>
          <div style="font-size:12px;font-weight:700;color:#0F172A;margin-top:2px">${escapeHtml(originLabel || 'Selected Location')}</div>
        </div>`,
        { className: 'infrapulse-map-popup' }
      );
      originMarker.addTo(layerGroup);
    }

    // 3. Route polyline overlay when directions are active
    if (directions && showRoute && directions.polylinePoints.length >= 2) {
      for (const alt of directions.alternativeRoutes || []) {
        if (alt.polylinePoints.length >= 2) {
          L.polyline(
            alt.polylinePoints.map((p) => [p.lat, p.lng] as [number, number]),
            {
              color: '#64748B',
              weight: 3,
              opacity: 0.55,
              dashArray: '4, 6',
            }
          ).addTo(layerGroup);
        }
      }

      const isOsrm = directions.routeStatus === 'OSRM_ROUTE_AVAILABLE';
      L.polyline(
        directions.polylinePoints.map((p) => [p.lat, p.lng] as [number, number]),
        {
          color: isOsrm ? '#1F3FAC' : '#D97706',
          weight: isOsrm ? 5 : 3,
          opacity: 0.9,
          dashArray: isOsrm ? undefined : '6, 8',
        }
      ).addTo(layerGroup);
    }

    // 4. Facilities mapped through existing viewport culling & cluster helpers
    const proxyZones: Array<MapZoneData & { _facility: FacilityItem }> = validFacilities.map((f) => ({
      id: f.id,
      code: f.facilityCode,
      name: f.name,
      pinCode: f.pincode || '',
      projectName: CATEGORY_STYLE[f.category]?.label || f.category,
      locality: f.locality || '',
      status: f.verificationStatus,
      lat: f.latitude,
      lng: f.longitude,
      _facility: f,
    }));

    const inView = filterZonesInViewport(proxyZones, viewportBounds, 0.35) as Array<
      MapZoneData & { _facility: FacilityItem }
    >;

    const { singles, clusters } = clusteringEnabled
      ? clusterZonesForZoom(inView, viewportZoom, {
          selectedZoneId: selectedFacilityId || undefined,
          clusterMinCount: 4,
          clusterMaxZoom: 14,
        })
      : { singles: inView, clusters: [] };

    for (const item of singles as Array<MapZoneData & { _facility?: FacilityItem }>) {
      const f = item._facility || validFacilities.find((candidate) => candidate.id === item.id);
      if (!f) continue;
      const isSelected = f.id === selectedFacilityId;
      const marker = L.marker([f.latitude, f.longitude], {
        icon: createFacilityIcon(f, isSelected),
        zIndexOffset: isSelected ? 650 : 250,
      });

      const catLabel = CATEGORY_STYLE[f.category]?.label || f.category;
      const distText = f.distanceKm != null ? `${f.distanceKm.toFixed(2)} km away` : '';
      marker.bindPopup(
        `<div style="min-width:200px;font-family:Inter,sans-serif">
          <div style="font-size:10px;font-weight:700;color:${CATEGORY_STYLE[f.category]?.color || '#2563EB'};text-transform:uppercase">${escapeHtml(catLabel)} · ${escapeHtml(f.ownershipType)}</div>
          <div style="font-size:13px;font-weight:700;color:#0F172A;margin-top:2px">${escapeHtml(f.name)}</div>
          <div style="font-size:11px;color:#475569;margin-top:3px">${escapeHtml(f.addressLine || f.locality || f.district || 'Address verified on click')}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;font-size:11px;font-weight:600">
            <span style="color:#0F172A">${escapeHtml(distText)}</span>
            <span style="color:${f.verificationStatus === 'VERIFIED' ? '#059669' : f.verificationStatus === 'FLAGGED_UNSAFE' ? '#DC2626' : '#D97706'}">${escapeHtml(f.verificationStatus.replace(/_/g, ' '))}</span>
          </div>
        </div>`,
        { className: 'infrapulse-map-popup' }
      );

      marker.on('click', () => {
        onSelectFacility?.(f);
      });
      marker.addTo(layerGroup);
    }

    for (const cluster of clusters) {
      const cMarker = L.marker([cluster.lat, cluster.lng], {
        icon: createClusterIcon(cluster.count, cluster.bounds),
        zIndexOffset: 400,
      });
      cMarker.on('click', () => {
        map.fitBounds(
          L.latLngBounds(
            [cluster.bounds.south, cluster.bounds.west],
            [cluster.bounds.north, cluster.bounds.east]
          ),
          { padding: [36, 36], maxZoom: 16 }
        );
      });
      cMarker.addTo(layerGroup);
    }

    const fitKey = `${site?.workZoneId || 'nosite'}:${originLat || ''}:${originLng || ''}:${directions?.facilityId || ''}:${validFacilities.map((f) => f.id).join(',')}`;
    if (fittedKeyRef.current !== fitKey) {
      fittedKeyRef.current = fitKey;
      fitMapToActiveGeometry();
    }
  }, [
    site,
    originLat,
    originLng,
    originLabel,
    originSource,
    validFacilities,
    selectedFacilityId,
    directions,
    clusteringEnabled,
    showSiteBoundary,
    showRoute,
    viewportZoom,
    viewportBounds,
    onSelectFacility,
  ]);

  const hasAnySpatialFeature =
    validFacilities.length > 0 || (site?.centerLatitude != null && site?.centerLongitude != null);

  return (
    <div
      role="region"
      aria-label="Worker Support Essential Facilities Map"
      className={`relative rounded-2xl overflow-hidden border border-surface-border bg-slate-100 dark:bg-slate-900 shadow-card ${className}`}
    >
      <div ref={mapContainerRef} style={{ height, width: '100%' }} className="z-0" />

      {/* Top Overlay Controls */}
      <div className="absolute top-3 left-14 right-3 z-[400] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {hasAnySpatialFeature && (
          <button
            type="button"
            onClick={fitMapToActiveGeometry}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 text-xs font-semibold border border-slate-200 dark:border-slate-700 shadow-sm hover:bg-white transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400" />
            <span>Fit ({validFacilities.length})</span>
          </button>
        )}

        <div
          role="group"
          aria-label="Worker Support map controls"
          className="pointer-events-auto inline-flex items-center gap-1 px-1.5 py-1 rounded-xl bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-sm text-[11px] font-semibold"
        >
          <Layers className="w-3.5 h-3.5 text-[#1F3FAC] dark:text-blue-400 ml-1 hidden sm:inline" />
          <button
            type="button"
            aria-pressed={clusteringEnabled}
            onClick={() => setClusteringEnabled((v) => !v)}
            className={`px-2 py-1 rounded-lg transition-colors ${
              clusteringEnabled ? 'bg-[#1F3FAC] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Cluster
          </button>
          <button
            type="button"
            aria-pressed={showSiteBoundary}
            onClick={() => setShowSiteBoundary((v) => !v)}
            className={`px-2 py-1 rounded-lg transition-colors ${
              showSiteBoundary ? 'bg-[#1F3FAC] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Site Zone
          </button>
          {directions && (
            <button
              type="button"
              aria-pressed={showRoute}
              onClick={() => setShowRoute((v) => !v)}
              className={`px-2 py-1 rounded-lg transition-colors ${
                showRoute ? 'bg-[#1F3FAC] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Route
            </button>
          )}
        </div>
      </div>

      {/* Category Legend Strip */}
      <div className="hidden md:flex absolute bottom-3 right-3 z-[400] items-center gap-2 px-3 py-1.5 rounded-xl bg-white/92 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-sm text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 backdrop-blur">
        <span className="inline-flex items-center gap-1">
          <LocateFixed className="w-3 h-3 text-slate-900 dark:text-white" />
          Site
        </span>
        {(['FOOD', 'ACCOMMODATION', 'HEALTHCARE', 'DRINKING_WATER', 'GOVT_ASSISTANCE'] as FacilityCategory[]).map(
          (cat) => (
            <span key={cat} className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: CATEGORY_STYLE[cat].color }}
              />
              {CATEGORY_STYLE[cat].label}
            </span>
          )
        )}
      </div>

      {validFacilities.length === 0 && !site?.centerLatitude && (
        <div className="absolute inset-0 z-[400] bg-slate-900/10 backdrop-blur-[2px] flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-white/95 dark:bg-slate-900/95 border border-surface-border rounded-2xl p-5 shadow-lg max-w-sm text-center pointer-events-auto">
            <MapPin className="w-8 h-8 text-[#1F3FAC] mx-auto mb-2" />
            <h4 className="font-bold text-sm text-ink-primary">No Essential Places Loaded</h4>
            <p className="text-xs text-ink-secondary mt-1 mb-3">
              Select a location, widen the radius filter, or sync live OpenStreetMap places around your worksite.
            </p>
            {onResetFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1F3FAC] text-white rounded-xl text-xs font-semibold shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            )}
          </div>
        </div>
      )}

      {tileStatus !== 'primary' && (
        <div
          role="status"
          className="absolute bottom-3 left-3 z-[400] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900/85 text-white text-[11px] font-medium backdrop-blur border border-white/15 shadow-sm"
        >
          {tileStatus === 'offline' && <WifiOff className="w-3 h-3 text-amber-400" aria-hidden="true" />}
          <span>
            {tileStatus === 'offline'
              ? 'Map tiles unavailable offline — facility markers & route stay active'
              : 'Using OpenStreetMap fallback tile mirror'}
          </span>
        </div>
      )}
    </div>
  );
};

export const WorkerSupportMap: React.FC<WorkerSupportMapProps> = (props) => (
  <ErrorBoundary
    variant="widget"
    fallbackTitle="Worker Support Map Unavailable"
    fallbackDescription="Unable to render the Leaflet/OpenStreetMap facility viewer cleanly."
  >
    <WorkerSupportMapInner {...props} />
  </ErrorBoundary>
);
