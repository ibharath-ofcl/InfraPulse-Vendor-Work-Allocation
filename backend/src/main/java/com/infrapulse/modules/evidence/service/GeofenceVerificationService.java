package com.infrapulse.modules.evidence.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.evidence.model.GeofenceStatus;
import com.infrapulse.modules.workzone.entity.WorkZone;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Service
public class GeofenceVerificationService {

    private static final Logger log = LoggerFactory.getLogger(GeofenceVerificationService.class);
    private static final double DEFAULT_MAX_PERMITTED_ACCURACY_METERS = 50.0;
    private static final double EARTH_RADIUS_METERS = 6371000.0;
    private static final double BOUNDARY_TOLERANCE_METERS = 0.5;
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    public record GeofenceVerificationResult(
            GeofenceStatus status,
            BigDecimal distanceMeters,
            String message
    ) {}

    public record DetailedGeofenceResult(
            GeofenceStatus status,
            BigDecimal distanceMeters,
            String message,
            String evaluationMode,
            String coordinateReferenceSystem,
            boolean insidePolygon,
            int polygonVertexCount
    ) {}

    public GeofenceVerificationResult verifyGeofence(
            BigDecimal reportedLat,
            BigDecimal reportedLng,
            BigDecimal gpsAccuracyMeters,
            WorkZone workZone
    ) {
        return verifyGeofence(reportedLat, reportedLng, gpsAccuracyMeters, workZone, DEFAULT_MAX_PERMITTED_ACCURACY_METERS);
    }

    public GeofenceVerificationResult verifyGeofence(
            BigDecimal reportedLat,
            BigDecimal reportedLng,
            BigDecimal gpsAccuracyMeters,
            WorkZone workZone,
            double maxPermittedAccuracyMeters
    ) {
        DetailedGeofenceResult detailed = verifyGeofenceDetailed(
                reportedLat,
                reportedLng,
                gpsAccuracyMeters,
                workZone,
                maxPermittedAccuracyMeters
        );
        return new GeofenceVerificationResult(detailed.status(), detailed.distanceMeters(), detailed.message());
    }

    public DetailedGeofenceResult verifyGeofenceDetailed(
            BigDecimal reportedLat,
            BigDecimal reportedLng,
            BigDecimal gpsAccuracyMeters,
            WorkZone workZone,
            double maxPermittedAccuracyMeters
    ) {
        double effectiveMaxAccuracy = maxPermittedAccuracyMeters > 0
                ? maxPermittedAccuracyMeters
                : DEFAULT_MAX_PERMITTED_ACCURACY_METERS;

        if (workZone == null) {
            return new DetailedGeofenceResult(
                    GeofenceStatus.UNVERIFIED_NO_GPS,
                    null,
                    "Work zone missing for geofence verification",
                    "NONE",
                    "EPSG:4326",
                    false,
                    0
            );
        }

        if (reportedLat == null || reportedLng == null) {
            return new DetailedGeofenceResult(
                    GeofenceStatus.UNVERIFIED_NO_GPS,
                    null,
                    "GPS coordinates not provided; awaiting location capture or supervisor manual fallback",
                    "NONE",
                    "EPSG:4326",
                    false,
                    0
            );
        }

        double lat = reportedLat.doubleValue();
        double lng = reportedLng.doubleValue();
        if (!Double.isFinite(lat) || !Double.isFinite(lng) || lat < -90.0 || lat > 90.0 || lng < -180.0 || lng > 180.0) {
            return new DetailedGeofenceResult(
                    GeofenceStatus.OUT_OF_BOUNDS,
                    null,
                    "Invalid EPSG:4326 GPS coordinates (latitude must be in [-90, 90] and longitude in [-180, 180])",
                    "COORDINATE_VALIDATION",
                    "EPSG:4326",
                    false,
                    0
            );
        }

        if (gpsAccuracyMeters != null) {
            double accuracy = gpsAccuracyMeters.doubleValue();
            if (!Double.isFinite(accuracy) || accuracy < 0.0 || accuracy > effectiveMaxAccuracy) {
                return new DetailedGeofenceResult(
                        GeofenceStatus.ACCURACY_TOO_LOW,
                        null,
                        String.format("GPS accuracy %.1fm outside permitted %.0fm threshold", accuracy, effectiveMaxAccuracy),
                        "ACCURACY_CHECK",
                        "EPSG:4326",
                        false,
                        0
                );
            }
        }

        String polygonJson = workZone.getBoundaryPolygonJson();
        if (polygonJson != null && !polygonJson.isBlank()) {
            try {
                PolygonEvaluation eval = evaluateGeoJsonPolygon(lat, lng, polygonJson);
                if (eval.parsed && eval.vertexCount >= 3) {
                    double refLat = workZone.getCenterLatitude() != null
                            ? workZone.getCenterLatitude().doubleValue()
                            : eval.centroidLat;
                    double refLng = workZone.getCenterLongitude() != null
                            ? workZone.getCenterLongitude().doubleValue()
                            : eval.centroidLng;
                    double centerDistance = calculateHaversineMeters(lat, lng, refLat, refLng);
                    BigDecimal distanceBd = BigDecimal.valueOf(centerDistance).setScale(2, RoundingMode.HALF_UP);

                    if (eval.inside) {
                        String msg = eval.onBoundary
                                ? String.format("Verified on EPSG:4326 polygon boundary for zone %s (%.1fm from zone reference)",
                                        workZone.getZoneCode(), centerDistance)
                                : String.format("Verified inside EPSG:4326 polygon geofence for zone %s (%.1fm from zone reference)",
                                        workZone.getZoneCode(), centerDistance);
                        return new DetailedGeofenceResult(
                                GeofenceStatus.VERIFIED,
                                distanceBd,
                                msg,
                                "POLYGON_EPSG_4326",
                                "EPSG:4326",
                                true,
                                eval.vertexCount
                        );
                    }

                    return new DetailedGeofenceResult(
                            GeofenceStatus.OUT_OF_BOUNDS,
                            distanceBd,
                            String.format("Coordinates lie %.1fm outside EPSG:4326 polygon boundary of zone %s",
                                    eval.minEdgeDistanceMeters, workZone.getZoneCode()),
                            "POLYGON_EPSG_4326",
                            "EPSG:4326",
                            false,
                            eval.vertexCount
                    );
                }
            } catch (Exception ex) {
                log.warn("Failed parsing boundaryPolygonJson for zone {}; falling back to radius check: {}",
                        workZone.getZoneCode(), ex.getMessage());
            }
        }

        if (workZone.getCenterLatitude() == null || workZone.getCenterLongitude() == null) {
            return new DetailedGeofenceResult(
                    GeofenceStatus.UNVERIFIED_NO_GPS,
                    null,
                    "Work zone does not have registered geofence geometry or center coordinates",
                    "NONE",
                    "EPSG:4326",
                    false,
                    0
            );
        }

        double distance = calculateHaversineMeters(
                lat,
                lng,
                workZone.getCenterLatitude().doubleValue(),
                workZone.getCenterLongitude().doubleValue()
        );
        BigDecimal distanceBd = BigDecimal.valueOf(distance).setScale(2, RoundingMode.HALF_UP);
        int permittedRadius = workZone.getGeofenceRadiusMeters() != null ? workZone.getGeofenceRadiusMeters() : 500;

        if (distance <= permittedRadius) {
            return new DetailedGeofenceResult(
                    GeofenceStatus.VERIFIED,
                    distanceBd,
                    String.format("Verified within %dm radius geofence of zone %s (distance: %.1fm)",
                            permittedRadius, workZone.getZoneCode(), distance),
                    "RADIUS_FALLBACK",
                    "EPSG:4326",
                    false,
                    0
            );
        }

        return new DetailedGeofenceResult(
                GeofenceStatus.OUT_OF_BOUNDS,
                distanceBd,
                String.format("Coordinates %.1fm from zone center exceed %dm geofence radius", distance, permittedRadius),
                "RADIUS_FALLBACK",
                "EPSG:4326",
                false,
                0
        );
    }

    private PolygonEvaluation evaluateGeoJsonPolygon(double lat, double lng, String geoJsonText) throws Exception {
        JsonNode root = OBJECT_MAPPER.readTree(geoJsonText);
        if (root == null || root.isMissingNode() || root.isNull()) {
            return PolygonEvaluation.unparsed();
        }
        String type = root.path("type").asText("");
        if ("Feature".equalsIgnoreCase(type)) {
            return evaluateGeometryNode(lat, lng, root.path("geometry"));
        }
        if ("FeatureCollection".equalsIgnoreCase(type)) {
            JsonNode features = root.path("features");
            if (!features.isArray() || features.isEmpty()) {
                return PolygonEvaluation.unparsed();
            }
            PolygonEvaluation bestMiss = null;
            int totalVertices = 0;
            for (JsonNode feature : features) {
                PolygonEvaluation candidate = evaluateGeometryNode(lat, lng, feature.path("geometry"));
                if (!candidate.parsed) {
                    continue;
                }
                totalVertices += candidate.vertexCount;
                if (candidate.inside) {
                    return new PolygonEvaluation(true, true, candidate.onBoundary, 0.0,
                            candidate.centroidLat, candidate.centroidLng, totalVertices);
                }
                if (bestMiss == null || candidate.minEdgeDistanceMeters < bestMiss.minEdgeDistanceMeters) {
                    bestMiss = candidate;
                }
            }
            if (bestMiss != null) {
                return new PolygonEvaluation(true, false, false, bestMiss.minEdgeDistanceMeters,
                        bestMiss.centroidLat, bestMiss.centroidLng, totalVertices);
            }
            return PolygonEvaluation.unparsed();
        }
        return evaluateGeometryNode(lat, lng, root);
    }

    private PolygonEvaluation evaluateGeometryNode(double lat, double lng, JsonNode geometry) {
        if (geometry == null || geometry.isMissingNode() || geometry.isNull()) {
            return PolygonEvaluation.unparsed();
        }
        String type = geometry.path("type").asText("");
        JsonNode coords = geometry.path("coordinates");
        if (!coords.isArray() || coords.isEmpty()) {
            return PolygonEvaluation.unparsed();
        }

        if ("Polygon".equalsIgnoreCase(type)) {
            return evaluateSinglePolygon(lat, lng, coords);
        }
        if ("MultiPolygon".equalsIgnoreCase(type)) {
            PolygonEvaluation bestMiss = null;
            int totalVertices = 0;
            for (JsonNode polyCoords : coords) {
                PolygonEvaluation candidate = evaluateSinglePolygon(lat, lng, polyCoords);
                if (!candidate.parsed) {
                    continue;
                }
                totalVertices += candidate.vertexCount;
                if (candidate.inside) {
                    return new PolygonEvaluation(true, true, candidate.onBoundary, 0.0,
                            candidate.centroidLat, candidate.centroidLng, totalVertices);
                }
                if (bestMiss == null || candidate.minEdgeDistanceMeters < bestMiss.minEdgeDistanceMeters) {
                    bestMiss = candidate;
                }
            }
            if (bestMiss != null) {
                return new PolygonEvaluation(true, false, false, bestMiss.minEdgeDistanceMeters,
                        bestMiss.centroidLat, bestMiss.centroidLng, totalVertices);
            }
            return PolygonEvaluation.unparsed();
        }
        return PolygonEvaluation.unparsed();
    }

    private PolygonEvaluation evaluateSinglePolygon(double lat, double lng, JsonNode ringsNode) {
        if (!ringsNode.isArray() || ringsNode.isEmpty()) {
            return PolygonEvaluation.unparsed();
        }
        List<double[]> outerRing = parseRing(ringsNode.get(0));
        if (outerRing.size() < 3) {
            return PolygonEvaluation.unparsed();
        }

        double[] centroid = computeRingCentroid(outerRing);
        RingCheck outerCheck = checkRingContainment(lat, lng, outerRing);
        if (!outerCheck.inside) {
            return new PolygonEvaluation(true, false, false, outerCheck.minEdgeDistanceMeters,
                    centroid[0], centroid[1], outerRing.size());
        }

        if (outerCheck.onBoundary) {
            return new PolygonEvaluation(true, true, true, 0.0, centroid[0], centroid[1], outerRing.size());
        }

        // Respect GeoJSON polygon holes (interior rings exclude area)
        for (int r = 1; r < ringsNode.size(); r++) {
            List<double[]> holeRing = parseRing(ringsNode.get(r));
            if (holeRing.size() >= 3) {
                RingCheck holeCheck = checkRingContainment(lat, lng, holeRing);
                if (holeCheck.inside && !holeCheck.onBoundary) {
                    return new PolygonEvaluation(true, false, false, holeCheck.minEdgeDistanceMeters,
                            centroid[0], centroid[1], outerRing.size());
                }
            }
        }

        return new PolygonEvaluation(true, true, false, 0.0, centroid[0], centroid[1], outerRing.size());
    }

    private List<double[]> parseRing(JsonNode ringNode) {
        List<double[]> points = new ArrayList<>();
        if (ringNode == null || !ringNode.isArray()) {
            return points;
        }
        for (JsonNode pt : ringNode) {
            if (pt.isArray() && pt.size() >= 2 && pt.get(0).isNumber() && pt.get(1).isNumber()) {
                double lng = pt.get(0).asDouble(); // GeoJSON RFC 7946 order: [longitude, latitude]
                double lat = pt.get(1).asDouble();
                if (Double.isFinite(lat) && Double.isFinite(lng)
                        && lat >= -90.0 && lat <= 90.0 && lng >= -180.0 && lng <= 180.0) {
                    points.add(new double[]{lng, lat});
                }
            }
        }
        return points;
    }

    private RingCheck checkRingContainment(double lat, double lng, List<double[]> ring) {
        int n = ring.size();
        boolean inside = false;
        double minDistMeters = Double.MAX_VALUE;

        for (int i = 0, j = n - 1; i < n; j = i++) {
            double lngI = ring.get(i)[0];
            double latI = ring.get(i)[1];
            double lngJ = ring.get(j)[0];
            double latJ = ring.get(j)[1];

            double segDist = pointToSegmentDistanceMeters(lat, lng, latI, lngI, latJ, lngJ);
            if (segDist < minDistMeters) {
                minDistMeters = segDist;
            }
            if (segDist <= BOUNDARY_TOLERANCE_METERS) {
                return new RingCheck(true, true, segDist);
            }

            boolean straddles = (latI > lat) != (latJ > lat);
            if (straddles) {
                double intersectLng = (lngJ - lngI) * (lat - latI) / (latJ - latI) + lngI;
                if (lng < intersectLng) {
                    inside = !inside;
                }
            }
        }

        return new RingCheck(inside, false, minDistMeters);
    }

    private double[] computeRingCentroid(List<double[]> ring) {
        int count = ring.size();
        // Exclude duplicate closing vertex if present in GeoJSON ring
        if (count > 1 && ring.get(0)[0] == ring.get(count - 1)[0] && ring.get(0)[1] == ring.get(count - 1)[1]) {
            count--;
        }
        double sumLat = 0.0;
        double sumLng = 0.0;
        for (int i = 0; i < count; i++) {
            sumLng += ring.get(i)[0];
            sumLat += ring.get(i)[1];
        }
        return new double[]{sumLat / count, sumLng / count};
    }

    private double pointToSegmentDistanceMeters(
            double latP, double lngP,
            double latA, double lngA,
            double latB, double lngB
    ) {
        // Local equirectangular projection around point P is sub-meter accurate at city/zone scales
        double refLatRad = Math.toRadians(latP);
        double metersPerDegLat = EARTH_RADIUS_METERS * Math.PI / 180.0;
        double metersPerDegLng = metersPerDegLat * Math.max(0.01, Math.cos(refLatRad));

        double ax = (lngA - lngP) * metersPerDegLng;
        double ay = (latA - latP) * metersPerDegLat;
        double bx = (lngB - lngP) * metersPerDegLng;
        double by = (latB - latP) * metersPerDegLat;

        double dx = bx - ax;
        double dy = by - ay;
        double lenSq = dx * dx + dy * dy;
        if (lenSq < 1e-12) {
            return Math.hypot(ax, ay);
        }
        double t = Math.max(0.0, Math.min(1.0, -(ax * dx + ay * dy) / lenSq));
        double projX = ax + t * dx;
        double projY = ay + t * dy;
        return Math.hypot(projX, projY);
    }

    private double calculateHaversineMeters(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return EARTH_RADIUS_METERS * c;
    }

    private record RingCheck(boolean inside, boolean onBoundary, double minEdgeDistanceMeters) {}

    private record PolygonEvaluation(
            boolean parsed,
            boolean inside,
            boolean onBoundary,
            double minEdgeDistanceMeters,
            double centroidLat,
            double centroidLng,
            int vertexCount
    ) {
        static PolygonEvaluation unparsed() {
            return new PolygonEvaluation(false, false, false, Double.MAX_VALUE, 0.0, 0.0, 0);
        }
    }
}
