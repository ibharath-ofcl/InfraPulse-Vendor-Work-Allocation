import type L from 'leaflet';
import type { MapZoneData } from '../components/maps/WorkZoneMap';

export const OSM_PRIMARY_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_FALLBACK_TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
export const OSM_FALLBACK_ATTRIBUTION = '&copy; OpenStreetMap contributors &copy; CARTO';

export type OsmTileStatus = 'primary' | 'fallback' | 'offline';

export function attachResilientOsmTiles(
  leaflet: typeof L,
  map: L.Map,
  onStatusChange: (status: OsmTileStatus) => void
): void {
  let usingFallback = false;
  let consecutiveErrors = 0;

  const createLayer = (url: string, attribution: string, isBackup: boolean) => {
    const layer = leaflet.tileLayer(url, {
      maxZoom: 19,
      minZoom: 3,
      keepBuffer: 6,
      updateWhenIdle: true,
      updateWhenZooming: false,
      attribution,
    });

    layer.on('tileload', () => {
      consecutiveErrors = 0;
      onStatusChange(isBackup ? 'fallback' : 'primary');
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
        onStatusChange('fallback');
        createLayer(OSM_FALLBACK_TILE_URL, OSM_FALLBACK_ATTRIBUTION, true).addTo(map);
      } else if (isBackup && consecutiveErrors >= 4) {
        onStatusChange('offline');
      }
    });

    return layer;
  };

  createLayer(OSM_PRIMARY_TILE_URL, OSM_ATTRIBUTION, false).addTo(map);
}

export interface GeoBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface ZoneClusterGroup {
  id: string;
  lat: number;
  lng: number;
  count: number;
  dominantStatus: string;
  zones: MapZoneData[];
  bounds: GeoBounds;
}

const STATUS_PRIORITY: Record<string, number> = {
  BLOCKED: 5,
  DELAYED: 4,
  ACTIVE: 3,
  IN_PROGRESS: 3,
  AVAILABLE: 2,
  COMPLETED: 1,
  INACTIVE: 0,
};

export function filterZonesInViewport(
  zones: MapZoneData[],
  bounds?: GeoBounds | null,
  paddingFactor = 0.25
): MapZoneData[] {
  if (!bounds) return zones;
  const latSpan = Math.max(Math.abs(bounds.north - bounds.south), 0.01);
  const lngSpan = Math.max(Math.abs(bounds.east - bounds.west), 0.01);
  const latPad = latSpan * paddingFactor;
  const lngPad = lngSpan * paddingFactor;

  return zones.filter(
    (z) =>
      z.lat >= bounds.south - latPad &&
      z.lat <= bounds.north + latPad &&
      z.lng >= bounds.west - lngPad &&
      z.lng <= bounds.east + lngPad
  );
}

export function clusterZonesForZoom(
  zones: MapZoneData[],
  zoom: number,
  options: {
    selectedZoneId?: string;
    clusterMinCount?: number;
    clusterMaxZoom?: number;
  } = {}
): {
  singles: MapZoneData[];
  clusters: ZoneClusterGroup[];
} {
  const { selectedZoneId, clusterMinCount = 3, clusterMaxZoom = 12 } = options;

  if (zoom > clusterMaxZoom || zones.length < clusterMinCount) {
    return { singles: zones, clusters: [] };
  }

  // Adaptive spatial bucket size in degrees scaled inversely with zoom
  const cellSizeDeg = 18 / Math.pow(2, Math.max(zoom, 4));
  const buckets = new Map<string, MapZoneData[]>();
  const singles: MapZoneData[] = [];

  for (const zone of zones) {
    if (selectedZoneId && zone.id === selectedZoneId) {
      singles.push(zone);
      continue;
    }
    const row = Math.floor(zone.lat / cellSizeDeg);
    const col = Math.floor(zone.lng / cellSizeDeg);
    const key = `${row}:${col}`;
    const list = buckets.get(key);
    if (list) {
      list.push(zone);
    } else {
      buckets.set(key, [zone]);
    }
  }

  const clusters: ZoneClusterGroup[] = [];
  for (const [key, group] of buckets.entries()) {
    if (group.length === 1) {
      singles.push(group[0]);
      continue;
    }
    let sumLat = 0;
    let sumLng = 0;
    let north = -90;
    let south = 90;
    let east = -180;
    let west = 180;
    let dominantStatus = group[0].status;
    let maxPriority = STATUS_PRIORITY[dominantStatus?.toUpperCase()] ?? 0;

    for (const item of group) {
      sumLat += item.lat;
      sumLng += item.lng;
      north = Math.max(north, item.lat);
      south = Math.min(south, item.lat);
      east = Math.max(east, item.lng);
      west = Math.min(west, item.lng);
      const prio = STATUS_PRIORITY[item.status?.toUpperCase()] ?? 0;
      if (prio > maxPriority) {
        maxPriority = prio;
        dominantStatus = item.status;
      }
    }

    clusters.push({
      id: `cluster-${key}`,
      lat: sumLat / group.length,
      lng: sumLng / group.length,
      count: group.length,
      dominantStatus,
      zones: group,
      bounds: { north, south, east, west },
    });
  }

  return { singles, clusters };
}

function perpendicularDistance(
  pt: [number, number],
  lineStart: [number, number],
  lineEnd: [number, number]
): number {
  const dx = lineEnd[0] - lineStart[0];
  const dy = lineEnd[1] - lineStart[1];
  if (dx === 0 && dy === 0) {
    return Math.hypot(pt[0] - lineStart[0], pt[1] - lineStart[1]);
  }
  const t = ((pt[0] - lineStart[0]) * dx + (pt[1] - lineStart[1]) * dy) / (dx * dx + dy * dy);
  const clamped = Math.max(0, Math.min(1, t));
  const projX = lineStart[0] + clamped * dx;
  const projY = lineStart[1] + clamped * dy;
  return Math.hypot(pt[0] - projX, pt[1] - projY);
}

/**
 * Ramer-Douglas-Peucker simplification for polygon coordinate rings while preserving closed rings.
 */
export function simplifyRingRdp(
  ring: Array<[number, number]>,
  toleranceDeg: number
): Array<[number, number]> {
  if (toleranceDeg <= 0 || ring.length <= 5) {
    return ring;
  }

  const rdp = (pts: Array<[number, number]>): Array<[number, number]> => {
    if (pts.length <= 2) return pts;
    let maxDist = 0;
    let index = 0;
    const endIdx = pts.length - 1;
    for (let i = 1; i < endIdx; i++) {
      const dist = perpendicularDistance(pts[i], pts[0], pts[endIdx]);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (maxDist > toleranceDeg) {
      const left = rdp(pts.slice(0, index + 1));
      const right = rdp(pts.slice(index));
      return [...left.slice(0, -1), ...right];
    }
    return [pts[0], pts[endIdx]];
  };

  const first = ring[0];
  const last = ring[ring.length - 1];
  const isClosed = first[0] === last[0] && first[1] === last[1];
  const openPts = isClosed ? ring.slice(0, -1) : ring;
  const simplified = rdp(openPts);

  if (simplified.length < 3) {
    return ring;
  }
  return isClosed ? [...simplified, simplified[0]] : simplified;
}

export function getZoomSimplificationTolerance(zoom: number): number {
  if (zoom >= 15) return 0;
  if (zoom >= 12) return 0.00008;
  return 0.0003;
}

export function simplifyGeoJsonGeometry(rawJson: string, zoom: number): unknown | null {
  try {
    const geo = JSON.parse(rawJson);
    const tol = getZoomSimplificationTolerance(zoom);
    if (!geo || typeof geo !== 'object' || tol <= 0) {
      return geo;
    }

    const simplifyPolygonCoords = (coords: unknown): unknown => {
      if (!Array.isArray(coords)) return coords;
      return coords.map((ring) =>
        Array.isArray(ring) ? simplifyRingRdp(ring as Array<[number, number]>, tol) : ring
      );
    };

    if (geo.type === 'Polygon') {
      return { ...geo, coordinates: simplifyPolygonCoords(geo.coordinates) };
    }
    if (geo.type === 'MultiPolygon' && Array.isArray(geo.coordinates)) {
      return { ...geo, coordinates: geo.coordinates.map(simplifyPolygonCoords) };
    }
    if (geo.type === 'Feature' && geo.geometry) {
      const g = geo.geometry;
      if (g.type === 'Polygon') {
        return { ...geo, geometry: { ...g, coordinates: simplifyPolygonCoords(g.coordinates) } };
      }
      if (g.type === 'MultiPolygon' && Array.isArray(g.coordinates)) {
        return { ...geo, geometry: { ...g, coordinates: g.coordinates.map(simplifyPolygonCoords) } };
      }
    }
    return geo;
  } catch {
    return null;
  }
}
