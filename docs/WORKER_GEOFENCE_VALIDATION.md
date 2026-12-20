# InfraPulse WorkerTrust — EPSG:4326 Polygon Geofence Validation (Stage 3)

## 1. Purpose
Pre-shift worker identity verification and infrastructure evidence capture require accurate spatial validation against the assigned `WorkZone` rather than relying on coarse postal PIN code matching alone. [GeofenceVerificationService.java](../backend/src/main/java/com/infrapulse/modules/evidence/service/GeofenceVerificationService.java) implements deterministic **EPSG:4326 (WGS 84)** GeoJSON polygon containment with sub-meter boundary tolerance while maintaining backwards compatibility with legacy radius-based zones.

---

## 2. Geometry Support & Evaluation Order

1. **Coordinate Sanity Validation**:
   - Null `reportedLat` or `reportedLng` returns `UNVERIFIED_NO_GPS` (`manualFallbackAvailable = true` in `WorkerKycService`).
   - Non-finite or out-of-range WGS 84 coordinates (`lat < -90` or `lat > 90`, `lng < -180` or `lng > 180`, catching reversed `[lng, lat]` latitude errors > 90°) return `OUT_OF_BOUNDS`.
2. **GPS Accuracy Threshold**:
   - Configured via `worker_trust_policies.kyc_max_gps_accuracy_meters` (default `50.0m`) and `worker-kyc.max-gps-accuracy-meters`.
   - For pre-shift Video KYC (`POST /api/workers/verify`), a non-null `gps_accuracy` reading `<= threshold` is required; missing accuracy or readings `> threshold` (or `< 0`) return `ACCURACY_TOO_LOW` and route the session to `INCONCLUSIVE` supervisor manual review.
3. **EPSG:4326 GeoJSON Polygon Evaluation (`POLYGON_EPSG_4326`)**:
   - Reads `work_zones.boundary_polygon_json` (`TEXT` GeoJSON column compatible across PostgreSQL/PostGIS and H2).
   - Follows GeoJSON RFC 7946 `[longitude, latitude]` coordinate ordering for `Polygon`, `MultiPolygon`, `Feature`, and `FeatureCollection`.
   - **Boundary Handling**: Computes local equirectangular point-to-segment distance in meters against every outer ring edge; coordinates within `0.5m` of an edge or vertex consistently evaluate inside (`VERIFIED`) regardless of IEEE-754 floating-point edge rounding.
   - **Interior Exclusion Rings (Holes)**: Any point inside an interior exclusion ring (`rings[1..n]`) is rejected as `OUT_OF_BOUNDS`.
   - **Distance Calculation**: Computes Haversine distance (`EARTH_RADIUS_METERS = 6,371,000m`) relative to the registered zone center (or computed polygon centroid when center coordinates are absent).
4. **Radius Fallback (`RADIUS_FALLBACK`)**:
   - When `boundaryPolygonJson` is absent, validates Haversine distance against `work_zones.geofence_radius_meters` (default `500m`).

---

## 3. Outcomes Mapped in Pre-Shift KYC

| `GeofenceStatus` | Pre-Shift KYC Effect | Notes |
| :--- | :--- | :--- |
| `VERIFIED` | Eligible to proceed (`VERIFIED` if biometrics also pass) | Point verified inside EPSG:4326 zone polygon (or radius fallback) with acceptable GPS accuracy |
| `OUT_OF_BOUNDS` | Hard Block (`overallStatus = FAILED`) | Coordinate lies outside assigned work-zone polygon boundary or fails EPSG:4326 range check |
| `ACCURACY_TOO_LOW` | `overallStatus = INCONCLUSIVE` | Accuracy exceeds permitted meter threshold; supervisor manual check required |
| `UNVERIFIED_NO_GPS` | `overallStatus = INCONCLUSIVE` | GPS unavailable/denied by device; worker can complete authorized manual fallback verification |

---

## 4. Security & Operational Caveat

Browser `navigator.geolocation` coordinates are **device-reported telemetry**, not cryptographic proof of physical location. Spoofed OS GPS providers or browser extensions cannot be prevented solely by latitude/longitude math. Therefore InfraPulse enforces server-side polygon validation alongside **assigned shift matching**, **live supervisor gate presence (Field Engineer / QR)**, **single-use liveness challenges**, and immutable audit logging.
