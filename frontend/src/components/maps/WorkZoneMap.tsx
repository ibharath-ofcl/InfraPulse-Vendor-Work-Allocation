import React, { useEffect, useRef, useMemo, useCallback, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Maximize2, MapPin, RotateCcw, WifiOff, Layers } from 'lucide-react';
import { DistanceUnit, useTheme } from '../../context/ThemeContext';
import { formatRadiusFromMeters } from '../../utils/settingsFormatters';
import { ErrorBoundary } from '../common/ErrorBoundary';
import {
  clusterZonesForZoom,
  filterZonesInViewport,
  GeoBounds,
  simplifyGeoJsonGeometry,
} from '../../utils/mapGeometry';

export interface MapZoneData {
  id: string;
  code: string;
  name: string;
  pinCode: string;
  locality?: string;
  district?: string;
  state?: string;
  region?: string;
  projectId?: string;
  projectName?: string;
  status: string;
  currentWorkType?: string;
  assignedVendorName?: string;
  activeWork?: number;
  totalAssignments?: number;
  blockedWork?: number;
  completedWork?: number;
  delayedWork?: number;
  pendingInspectionsCount?: number;
  openIncidentsCount?: number;
  workersOnSiteCount?: number;
  boundaryPolygonJson?: string | null;
  geofenceRadiusMeters?: number | null;
  assignedVendors?: string[];
  dependencyStatus?: string;
  blockingReason?: string;
  lat: number;
  lng: number;
  isApproximate?: boolean;
}

export interface WorkZoneMapProps {
  zones: MapZoneData[];
  selectedZoneId?: string;
  onSelectZone?: (zone: MapZoneData) => void;
  onResetFilters?: () => void;
  height?: string;
  className?: string;
}

const escapeHtml = (unsafe?: string | number | null): string => {
  if (unsafe === undefined || unsafe === null) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

const getMarkerColor = (status: string): string => {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
    case 'IN_PROGRESS':
      return '#0D9488'; // InfraPulse Teal
    case 'COMPLETED':
      return '#10B981'; // Emerald Green
    case 'BLOCKED':
      return '#EF4444'; // Rose Red
    case 'DELAYED':
      return '#D97706'; // Amber Warning
    case 'AVAILABLE':
      return '#0284C7'; // Sky / Cyan
    case 'INACTIVE':
    default:
      return '#64748B'; // Slate Grey
  }
};

const createMarkerIcon = (isSelected: boolean, color: string): L.DivIcon => {
  const size = isSelected ? 34 : 26;
  const pulseHtml = isSelected
    ? `<span style="position: absolute; inset: -6px; border-radius: 50%; border: 2.5px solid ${color}; opacity: 0.75; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>`
    : '';

  return L.divIcon({
    className: 'infrapulse-zone-marker',
    html: `
      <div style="
        position: relative;
        width: ${size}px;
        height: ${size}px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      ">
        ${pulseHtml}
        <div style="
          width: ${size}px;
          height: ${size}px;
          background-color: ${color};
          border: ${isSelected ? '3px solid #FFFFFF' : '2px solid #FFFFFF'};
          border-radius: 50%;
          box-shadow: ${
            isSelected
              ? `0 0 0 3px ${color}, 0 6px 14px rgba(0,0,0,0.35)`
              : '0 3px 8px rgba(0,0,0,0.25)'
          };
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          transform: ${isSelected ? 'scale(1.12)' : 'scale(1)'};
        ">
          <div style="
            width: ${isSelected ? '10px' : '8px'};
            height: ${isSelected ? '10px' : '8px'};
            background-color: #FFFFFF;
            border-radius: 50%;
          "></div>
        </div>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 4],
  });
};

const createClusterIcon = (count: number, color: string): L.DivIcon => {
  const size = count >= 20 ? 44 : 38;
  return L.divIcon({
    className: 'infrapulse-zone-cluster',
    html: `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: 9999px;
        background: ${color};
        border: 3px solid #ffffff;
        color: #ffffff;
        font-size: 12px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 14px rgba(15,23,42,0.28);
        cursor: pointer;
      " title="${count} work zones clustered (click to zoom in)">
        ${count}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

const createPopupElement = (
  zone: MapZoneData,
  color: string,
  distanceUnit: DistanceUnit,
  showSafetyBadges: boolean
): HTMLElement => {
  const div = document.createElement('div');
  div.className = 'infrapulse-popup-content text-xs font-sans';
  div.style.minWidth = '240px';
  div.style.maxWidth = '290px';

  div.innerHTML = `
    <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 6px; padding-bottom: 6px; border-bottom: 1px solid rgb(var(--surface-border-rgb));">
      <div>
        <span style="
          display: inline-block;
          font-family: ui-monospace, monospace;
          font-weight: 700;
          font-size: 11px;
          color: #2563EB;
          background: rgba(37, 99, 235, 0.12);
          padding: 2px 8px;
          border-radius: 9999px;
          border: 1px solid rgba(59, 130, 246, 0.30);
        ">${escapeHtml(zone.code)}</span>
        <h4 style="margin: 4px 0 0; font-size: 13px; font-weight: 700; color: rgb(var(--ink-primary-rgb)); line-height: 1.3;">
          ${escapeHtml(zone.name)}
        </h4>
      </div>
      <span style="
        font-size: 10px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 9999px;
        background: ${color}1A;
        color: ${color};
        border: 1px solid ${color}45;
        white-space: nowrap;
      ">${escapeHtml(zone.status)}</span>
    </div>

    <div style="font-size: 11px; color: rgb(var(--ink-secondary-rgb)); margin-bottom: 8px; line-height: 1.5;">
      <div style="display: flex; align-items: center; gap: 4px;">
        <span style="color: rgb(var(--ink-muted-rgb));">📍 Locality:</span>
        <strong style="color: rgb(var(--ink-primary-rgb));">${escapeHtml(zone.locality || zone.region || 'General Sector')}</strong>
      </div>
      <div style="display: flex; align-items: center; gap: 4px;">
        <span style="color: rgb(var(--ink-muted-rgb));">📮 Postal PIN:</span>
        <strong style="color: rgb(var(--ink-primary-rgb)); font-family: ui-monospace, monospace;">${escapeHtml(zone.pinCode)}</strong>
        ${zone.district ? `<span style="color: rgb(var(--ink-muted-rgb));">(${escapeHtml(zone.district)})</span>` : ''}
      </div>
    </div>

    <div style="background: rgb(var(--surface-hover-rgb)); border: 1px solid rgb(var(--surface-border-rgb)); border-radius: 16px; padding: 8px 10px; font-size: 11px; margin-bottom: 8px;">
      <div style="color: rgb(var(--ink-muted-rgb)); font-size: 10px; text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;">Associated Project</div>
      <div style="color: #3B82F6; font-weight: 600; word-break: break-word;">
        ${escapeHtml(zone.projectName || 'Infrastructure Works')}
      </div>
      <div style="margin-top: 4px; display: flex; justify-content: space-between; align-items: baseline; gap: 6px;">
        <span style="color: rgb(var(--ink-muted-rgb)); white-space: nowrap;">Assigned Vendor:</span>
        <strong style="color: rgb(var(--ink-primary-rgb)); text-align: right; word-break: break-word;">
          ${escapeHtml(zone.assignedVendorName || 'Pending Allocation')}
        </strong>
      </div>
      ${
        zone.currentWorkType
          ? `<div style="margin-top: 4px; display: flex; justify-content: space-between; align-items: center; font-size: 10px;">
              <span style="color: rgb(var(--ink-muted-rgb));">Work Type:</span>
              <span style="color: rgb(var(--ink-secondary-rgb)); font-weight: 600;">${escapeHtml(zone.currentWorkType)}</span>
            </div>`
          : ''
      }
    </div>

    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; padding-top: 4px; border-top: 1px solid rgb(var(--surface-border-rgb));">
      <span style="color: rgb(var(--ink-muted-rgb));">Assigned Tasks:</span>
      <span style="font-weight: 700; color: #3B82F6;">
        ${
          typeof zone.activeWork === 'number'
            ? `${zone.activeWork} active`
            : typeof zone.totalAssignments === 'number'
            ? `${zone.totalAssignments} tasks`
            : '0 active'
        }
      </span>
    </div>

    ${
      zone.blockingReason
        ? `<div style="margin-top: 6px; font-size: 10px; color: #EF4444; background: rgba(239, 68, 68, 0.12); padding: 6px 10px; border-radius: 14px; border: 1px solid rgba(239, 68, 68, 0.30);">
            ⚠️ ${escapeHtml(zone.blockingReason)}
          </div>`
        : ''
    }

    ${
      showSafetyBadges &&
      (typeof zone.workersOnSiteCount === 'number' || typeof zone.pendingInspectionsCount === 'number' || typeof zone.openIncidentsCount === 'number')
        ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;font-size:10px;font-weight:600;">
            ${typeof zone.workersOnSiteCount === 'number' ? `<span style="padding:2px 8px;border-radius:9999px;background:rgba(16,185,129,0.12);color:#047857;">On Site: ${zone.workersOnSiteCount}</span>` : ''}
            ${typeof zone.pendingInspectionsCount === 'number' ? `<span style="padding:2px 8px;border-radius:9999px;background:rgba(124,58,237,0.12);color:#6D28D9;">QA Pending: ${zone.pendingInspectionsCount}</span>` : ''}
            ${typeof zone.openIncidentsCount === 'number' && zone.openIncidentsCount > 0 ? `<span style="padding:2px 8px;border-radius:9999px;background:rgba(239,68,68,0.14);color:#DC2626;">Incidents: ${zone.openIncidentsCount}</span>` : ''}
          </div>`
        : ''
    }

    ${
      zone.geofenceRadiusMeters
        ? `<div style="margin-top: 6px; font-size: 10px; color: rgb(var(--ink-secondary-rgb)); display: flex; justify-content: space-between;">
            <span>Geofence Radius:</span>
            <strong style="color: rgb(var(--ink-primary-rgb));">${escapeHtml(formatRadiusFromMeters(zone.geofenceRadiusMeters, distanceUnit))}</strong>
          </div>`
        : ''
    }

    <div style="margin-top: 6px; padding-top: 4px; border-top: 1px dashed rgb(var(--surface-border-rgb)); font-size: 10px; color: rgb(var(--ink-muted-rgb)); font-family: ui-monospace, monospace; display: flex; justify-content: space-between;">
      <span>GPS: ${zone.lat.toFixed(4)}°, ${zone.lng.toFixed(4)}°</span>
      <span style="color: ${zone.isApproximate ? '#F59E0B' : '#10B981'}; font-weight: 600;">
        ${zone.isApproximate ? 'Approximate Centroid' : 'GPS Verified (WGS 84)'}
      </span>
    </div>
  `;
  return div;
};

const PRIMARY_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const FALLBACK_TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

const WorkZoneMapInner: React.FC<WorkZoneMapProps> = ({
  zones,
  selectedZoneId,
  onSelectZone,
  onResetFilters,
  height = '450px',
  className = '',
}) => {
  const { siteSettings } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.FeatureGroup | null>(null);
  const markersMapRef = useRef<{ [key: string]: L.Marker }>({});
  const lastZoneIdsRef = useRef<string>('');
  const [tileStatus, setTileStatus] = useState<'primary' | 'fallback' | 'offline'>('primary');
  const [showMarkers, setShowMarkers] = useState(true);
  const [showBoundaries, setShowBoundaries] = useState(true);
  const [showGeofences, setShowGeofences] = useState(true);
  const [clusteringEnabled, setClusteringEnabled] = useState(true);
  const [viewportZoom, setViewportZoom] = useState(12);
  const [viewportBounds, setViewportBounds] = useState<GeoBounds | null>(null);

  // Filter only zones that have valid numerical coordinates
  const validZones = useMemo(() => {
    return zones.filter(
      (z) =>
        typeof z.lat === 'number' &&
        typeof z.lng === 'number' &&
        !isNaN(z.lat) &&
        !isNaN(z.lng) &&
        z.lat >= -90 &&
        z.lat <= 90 &&
        z.lng >= -180 &&
        z.lng <= 180
    );
  }, [zones]);

  // Initial Map Construction (Runs ONCE on mount)
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    if ((mapContainerRef.current as any)._leaflet_id) {
      return;
    }

    // Default center around Chennai corridor
    const defaultCenter: [number, number] = [13.0827, 80.2707];

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 12,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      dragging: true,
      fadeAnimation: false, // Prevents tile flickering/fade delays
      zoomAnimation: false,
    });

    // Primary OpenStreetMap Tile Source with automatic fallback to CartoDB Voyager & offline notice
    let activeTileLayer: L.TileLayer | null = null;
    let usingFallback = false;
    let consecutiveErrors = 0;

    const attachTileLayer = (url: string, attribution: string, isBackup: boolean) => {
      const layer = L.tileLayer(url, {
        maxZoom: 19,
        minZoom: 3,
        keepBuffer: 6,
        updateWhenIdle: true,
        updateWhenZooming: false,
        attribution,
      });

      layer.on('tileload', () => {
        consecutiveErrors = 0;
        setTileStatus(isBackup ? 'fallback' : 'primary');
      });

      layer.on('tileerror', () => {
        consecutiveErrors += 1;
        if (!isBackup && !usingFallback && consecutiveErrors >= 4) {
          usingFallback = true;
          consecutiveErrors = 0;
          try {
            map.removeLayer(layer);
          } catch {
            // Ignore remove errors during unmount
          }
          setTileStatus('fallback');
          activeTileLayer = attachTileLayer(
            FALLBACK_TILE_URL,
            '&copy; OpenStreetMap contributors &copy; CARTO',
            true
          );
          activeTileLayer.addTo(map);
        } else if (isBackup && consecutiveErrors >= 4) {
          setTileStatus('offline');
        }
      });

      return layer;
    };

    activeTileLayer = attachTileLayer(
      PRIMARY_TILE_URL,
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      false
    );
    activeTileLayer.addTo(map);

    // Create a dedicated feature group for markers to avoid touching tile layers
    const markersLayer = L.featureGroup().addTo(map);
    markersLayerRef.current = markersLayer;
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

    // Trigger initial layout calculation cleanly
    const initTimer = setTimeout(() => {
      map.invalidateSize({ pan: false });
      syncViewport();
    }, 120);

    return () => {
      clearTimeout(initTimer);
      try {
        map.off('zoomend', syncViewport);
        map.off('moveend', syncViewport);
        (map as any)._panAnim?.stop?.();
        map.stop();
        map.remove();
      } catch {
        // Ignore teardown races if Leaflet transition finished mid-unmount
      }
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      markersMapRef.current = {};
    };
  }, []);

  // Update Markers, Clusters, Simplified Polygons & Geofence Circles
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    // Check if the actual set of zone IDs changed to avoid redundant bounds jumps
    const currentZoneIds = validZones.map((z) => z.id).sort().join(',');
    const zonesListChanged = lastZoneIdsRef.current !== currentZoneIds;

    // Clear previous layers cleanly
    markersLayer.clearLayers();
    markersMapRef.current = {};

    if (validZones.length === 0) {
      lastZoneIdsRef.current = '';
      return;
    }

    const latLngs: L.LatLngExpression[] = validZones.map((z) => [z.lat, z.lng]);

    // Auto-fit bounds ONLY when the set of zones has changed (e.g. search/filter applied)
    if (zonesListChanged) {
      lastZoneIdsRef.current = currentZoneIds;
      if (latLngs.length > 1) {
        try {
          const bounds = L.latLngBounds(latLngs);
          map.fitBounds(bounds, {
            padding: [48, 48],
            maxZoom: 14,
            animate: false, // Instant fit to avoid tile churn
          });
        } catch (err) {
          console.warn('Error auto-fitting map bounds:', err);
        }
      } else if (latLngs.length === 1) {
        map.setView(latLngs[0], 14, { animate: false });
      }
    }

    // Viewport culling for dense datasets while preserving selected zone
    const culledZones =
      validZones.length > 15 && viewportBounds
        ? filterZonesInViewport(validZones, viewportBounds)
        : validZones;
    const visibleZones =
      selectedZoneId && !culledZones.some((z) => z.id === selectedZoneId)
        ? [...culledZones, ...validZones.filter((z) => z.id === selectedZoneId)]
        : culledZones;

    // Boundaries & Geofences layers (zoom-adaptive GeoJSON simplification)
    visibleZones.forEach((zone) => {
      const isSelected = zone.id === selectedZoneId;
      const color = getMarkerColor(zone.status);

      if (showGeofences && zone.geofenceRadiusMeters && zone.geofenceRadiusMeters > 0) {
        try {
          const circle = L.circle([zone.lat, zone.lng], {
            radius: zone.geofenceRadiusMeters,
            color,
            weight: isSelected ? 2 : 1,
            dashArray: '4 4',
            fillColor: color,
            fillOpacity: isSelected ? 0.14 : 0.06,
          });
          circle.on('click', () => {
            if (onSelectZone) onSelectZone(zone);
          });
          circle.addTo(markersLayer);
        } catch {
          // Ignore malformed circle inputs cleanly
        }
      }

      if (showBoundaries && zone.boundaryPolygonJson) {
        const simplifiedGeo = simplifyGeoJsonGeometry(zone.boundaryPolygonJson, viewportZoom);
        if (simplifiedGeo) {
          try {
            const polyLayer = L.geoJSON(simplifiedGeo as any, {
              style: {
                color,
                weight: isSelected ? 3 : 2,
                fillColor: color,
                fillOpacity: isSelected ? 0.24 : 0.12,
              },
            });
            polyLayer.on('click', () => {
              if (onSelectZone) onSelectZone(zone);
            });
            polyLayer.addTo(markersLayer);
          } catch {
            // Ignore malformed optional geometry without blocking markers
          }
        }
      }
    });

    if (showMarkers) {
      const { singles, clusters } = clusterZonesForZoom(visibleZones, viewportZoom, {
        selectedZoneId,
        clusterMinCount: clusteringEnabled ? 3 : 999999,
        clusterMaxZoom: 12,
      });

      clusters.forEach((cluster) => {
        const color = getMarkerColor(cluster.dominantStatus);
        const clusterMarker = L.marker([cluster.lat, cluster.lng], {
          icon: createClusterIcon(cluster.count, color),
          title: `${cluster.count} work zones in corridor`,
          zIndexOffset: 500,
        });
        clusterMarker.on('click', () => {
          const cb = L.latLngBounds([
            [cluster.bounds.south, cluster.bounds.west],
            [cluster.bounds.north, cluster.bounds.east],
          ]);
          map.fitBounds(cb, { padding: [56, 56], maxZoom: 15, animate: true });
        });
        clusterMarker.addTo(markersLayer);
      });

      singles.forEach((zone) => {
        const isSelected = zone.id === selectedZoneId;
        const color = getMarkerColor(zone.status);
        const icon = createMarkerIcon(isSelected, color);
        const marker = L.marker([zone.lat, zone.lng], {
          icon,
          title: `${zone.name} (${zone.code})`,
          zIndexOffset: isSelected ? 1000 : 0,
        });

        const popupEl = createPopupElement(
          zone,
          color,
          siteSettings.distanceUnit,
          siteSettings.enableWorkerTrustBadges
        );
        marker.bindPopup(popupEl, {
          minWidth: 240,
          maxWidth: 300,
          maxHeight: 360,
          className: 'infrapulse-map-popup',
          autoPan: true,
          autoPanPadding: [24, 24],
          autoPanPaddingTopLeft: [30, 30],
          keepInView: true,
        });

        marker.on('click', () => {
          if (onSelectZone) {
            onSelectZone(zone);
          }
        });

        marker.addTo(markersLayer);
        markersMapRef.current[zone.id] = marker;
      });
    }
  }, [
    validZones,
    selectedZoneId,
    showMarkers,
    showBoundaries,
    showGeofences,
    clusteringEnabled,
    viewportZoom,
    viewportBounds,
    onSelectZone,
    siteSettings.distanceUnit,
    siteSettings.enableWorkerTrustBadges,
  ]);

  // Handle selectedZoneId change (smooth pan and open popup without recreating markers)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedZoneId) return;

    const marker = markersMapRef.current[selectedZoneId];
    const selected = validZones.find((z) => z.id === selectedZoneId);

    // Update marker styling (scale & zIndex) for all without re-adding layers
    validZones.forEach((zone) => {
      const m = markersMapRef.current[zone.id];
      if (m) {
        const isSel = zone.id === selectedZoneId;
        const color = getMarkerColor(zone.status);
        m.setIcon(createMarkerIcon(isSel, color));
        m.setZIndexOffset(isSel ? 1000 : 0);
      }
    });

    if (marker && selected) {
      // Snap cleanly to selected location without leaving orphan pan transition timers on route switches
      map.panTo([selected.lat, selected.lng], { animate: false });
      marker.openPopup();
    }
  }, [selectedZoneId, validZones]);

  // Debounced Container Resize Handling
  useEffect(() => {
    const map = mapInstanceRef.current;
    const container = mapContainerRef.current;
    if (!map || !container || typeof ResizeObserver === 'undefined') return;

    let resizeTimer: any = null;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          if (resizeTimer) clearTimeout(resizeTimer);
          resizeTimer = setTimeout(() => {
            if (mapInstanceRef.current) {
              mapInstanceRef.current.invalidateSize({ pan: false, debounceMoveend: true });
            }
          }, 120);
        }
      }
    });

    observer.observe(container);

    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      observer.disconnect();
    };
  }, [height]);

  const handleResetView = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map || validZones.length === 0) return;

    if (validZones.length > 1) {
      const latLngs = validZones.map((z) => [z.lat, z.lng] as [number, number]);
      map.fitBounds(L.latLngBounds(latLngs), {
        padding: [48, 48],
        maxZoom: 14,
        animate: true,
      });
    } else if (validZones.length === 1) {
      map.setView([validZones[0].lat, validZones[0].lng], 14, { animate: true });
    }
  }, [validZones]);

  const isFillHeight = height === '100%';

  return (
    <div
      role="region"
      aria-label="Infrastructure Work Zones Map"
      className={`relative rounded-xl overflow-hidden border border-surface-border bg-slate-100 shadow-card ${
        isFillHeight ? 'flex-1 h-full min-h-[380px] flex flex-col' : ''
      } ${className}`}
    >
      {/* Map Canvas */}
      <div
        ref={mapContainerRef}
        style={isFillHeight ? { width: '100%' } : { height, width: '100%' }}
        className={`z-0 ${isFillHeight ? 'flex-1 h-full min-h-[380px]' : ''}`}
      />

      {/* Map Header Controls Overlay (Top Left beside Leaflet zoom buttons) */}
      <div className="absolute top-3 left-14 right-3 z-[400] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {validZones.length > 0 && (
          <button
            type="button"
            onClick={handleResetView}
            className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 bg-white/95 dark:bg-slate-900/90 hover:bg-white text-slate-700 dark:text-slate-100 hover:text-slate-900 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm backdrop-blur transition-colors"
            title="Fit map bounds to all currently displayed work zones"
          >
            <Maximize2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Fit All Zones ({validZones.length})</span>
          </button>
        )}

        {validZones.length > 0 && (
          <div
            role="group"
            aria-label="Map layer controls"
            className="pointer-events-auto inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 shadow-sm backdrop-blur text-[10.5px] font-semibold"
          >
            <Layers className="w-3 h-3 text-blue-600 ml-1 mr-0.5 hidden sm:inline" aria-hidden="true" />
            <button
              type="button"
              aria-pressed={showMarkers}
              onClick={() => setShowMarkers((v) => !v)}
              className={`px-2 py-0.5 rounded transition-colors ${
                showMarkers
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Markers
            </button>
            <button
              type="button"
              aria-pressed={clusteringEnabled}
              onClick={() => setClusteringEnabled((v) => !v)}
              className={`px-2 py-0.5 rounded transition-colors ${
                clusteringEnabled
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Cluster
            </button>
            <button
              type="button"
              aria-pressed={showBoundaries}
              onClick={() => setShowBoundaries((v) => !v)}
              className={`px-2 py-0.5 rounded transition-colors ${
                showBoundaries
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Zones
            </button>
            <button
              type="button"
              aria-pressed={showGeofences}
              onClick={() => setShowGeofences((v) => !v)}
              className={`px-2 py-0.5 rounded transition-colors ${
                showGeofences
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Geofence
            </button>
          </div>
        )}
      </div>

      {/* Empty State Overlay if no valid coordinates match */}
      {validZones.length === 0 && (
        <div className="absolute inset-0 z-[400] bg-slate-900/10 backdrop-blur-[2px] flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-white/95 border border-slate-200 rounded-xl p-5 shadow-lg max-w-sm text-center pointer-events-auto">
            <MapPin className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <h4 className="font-bold text-xs text-slate-800">No Matching Work Zones</h4>
            <p className="text-[11px] text-slate-500 mt-1 mb-3">
              No registered work zones match the current search or filter criteria.
            </p>
            {onResetFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            )}
          </div>
        </div>
      )}
      {/* Offline / Fallback Tile Status Pill */}
      {tileStatus !== 'primary' && (
        <div
          role="status"
          className="absolute bottom-3 left-3 z-[400] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[11px] font-medium backdrop-blur border border-white/15 shadow-sm"
        >
          {tileStatus === 'offline' && <WifiOff className="w-3 h-3 text-amber-400" aria-hidden="true" />}
          <span>
            {tileStatus === 'offline'
              ? 'Map tiles unavailable offline — geofence markers remain active'
              : 'Using redundant basemap tile mirror'}
          </span>
        </div>
      )}
    </div>
  );
};

export const WorkZoneMap: React.FC<WorkZoneMapProps> = (props) => (
  <ErrorBoundary
    variant="widget"
    fallbackTitle="Infrastructure Map Unavailable"
    fallbackDescription="The geospatial map viewer encountered an unexpected rendering issue."
  >
    <WorkZoneMapInner {...props} />
  </ErrorBoundary>
);
