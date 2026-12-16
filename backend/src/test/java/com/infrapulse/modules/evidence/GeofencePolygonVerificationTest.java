package com.infrapulse.modules.evidence;

import com.infrapulse.modules.evidence.model.GeofenceStatus;
import com.infrapulse.modules.evidence.service.GeofenceVerificationService;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class GeofencePolygonVerificationTest {

    private final GeofenceVerificationService service = new GeofenceVerificationService();

    private static final String SQUARE_POLYGON_JSON = """
        {
          "type": "Polygon",
          "coordinates": [[
            [77.6000, 12.9700],
            [77.6040, 12.9700],
            [77.6040, 12.9740],
            [77.6000, 12.9740],
            [77.6000, 12.9700]
          ]]
        }
        """;

    private static final String POLYGON_WITH_HOLE_JSON = """
        {
          "type": "Feature",
          "geometry": {
            "type": "Polygon",
            "coordinates": [
              [
                [77.6000, 12.9700],
                [77.6100, 12.9700],
                [77.6100, 12.9800],
                [77.6000, 12.9800],
                [77.6000, 12.9700]
              ],
              [
                [77.6030, 12.9730],
                [77.6070, 12.9730],
                [77.6070, 12.9770],
                [77.6030, 12.9770],
                [77.6030, 12.9730]
              ]
            ]
          }
        }
        """;

    private static final String MULTI_POLYGON_JSON = """
        {
          "type": "MultiPolygon",
          "coordinates": [
            [[
              [80.2000, 13.0800],
              [80.2020, 13.0800],
              [80.2020, 13.0820],
              [80.2000, 13.0820],
              [80.2000, 13.0800]
            ]],
            [[
              [80.2100, 13.0900],
              [80.2120, 13.0900],
              [80.2120, 13.0920],
              [80.2100, 13.0920],
              [80.2100, 13.0900]
            ]]
          ]
        }
        """;

    private WorkZone buildPolygonZone(String geoJson, double centerLat, double centerLng) {
        Project project = new Project();
        project.setId(UUID.randomUUID().toString());
        WorkZone zone = new WorkZone(
            UUID.randomUUID().toString(),
            "WZ-POLY-01",
            project,
            "Polygon Zone",
            "EPSG:4326 polygon test zone",
            "560001",
            "MG Road",
            "Bengaluru",
            "Karnataka",
            BigDecimal.valueOf(centerLat),
            BigDecimal.valueOf(centerLng),
            ZoneStatus.ACTIVE,
            null
        );
        zone.setGeofenceRadiusMeters(150);
        zone.setBoundaryPolygonJson(geoJson);
        return zone;
    }

    @Test
    void pointInsideGeoJsonPolygonIsVerified() {
        WorkZone zone = buildPolygonZone(SQUARE_POLYGON_JSON, 12.9720, 77.6020);
        var result = service.verifyGeofenceDetailed(
            new BigDecimal("12.9725"),
            new BigDecimal("77.6025"),
            new BigDecimal("10.0"),
            zone,
            50.0
        );

        assertEquals(GeofenceStatus.VERIFIED, result.status());
        assertEquals("POLYGON_EPSG_4326", result.evaluationMode());
        assertEquals("EPSG:4326", result.coordinateReferenceSystem());
        assertTrue(result.insidePolygon());
        assertEquals(5, result.polygonVertexCount());
        assertNotNull(result.distanceMeters());
    }

    @Test
    void pointOnPolygonBoundaryEdgeAndVertexIsVerifiedConsistently() {
        WorkZone zone = buildPolygonZone(SQUARE_POLYGON_JSON, 12.9720, 77.6020);

        // Edge midpoint
        var edgeRes = service.verifyGeofenceDetailed(
            new BigDecimal("12.9700"),
            new BigDecimal("77.6020"),
            new BigDecimal("8.0"),
            zone,
            50.0
        );
        assertEquals(GeofenceStatus.VERIFIED, edgeRes.status());
        assertTrue(edgeRes.insidePolygon());

        // Corner vertex
        var vertexRes = service.verifyGeofenceDetailed(
            new BigDecimal("12.9740"),
            new BigDecimal("77.6040"),
            new BigDecimal("8.0"),
            zone,
            50.0
        );
        assertEquals(GeofenceStatus.VERIFIED, vertexRes.status());
        assertTrue(vertexRes.insidePolygon());
    }

    @Test
    void pointOutsideGeoJsonPolygonEvenWithinCircleRadiusIsOutOfBounds() {
        WorkZone zone = buildPolygonZone(SQUARE_POLYGON_JSON, 12.9720, 77.6020);
        zone.setGeofenceRadiusMeters(5000); // Large radius would pass radius-only, polygon must reject!

        var outsideRes = service.verifyGeofenceDetailed(
            new BigDecimal("12.9745"), // ~55m north of polygon boundary
            new BigDecimal("77.6020"),
            new BigDecimal("8.0"),
            zone,
            50.0
        );
        assertEquals(GeofenceStatus.OUT_OF_BOUNDS, outsideRes.status());
        assertEquals("POLYGON_EPSG_4326", outsideRes.evaluationMode());
        assertFalse(outsideRes.insidePolygon());
    }

    @Test
    void pointInsideExclusionHoleOfFeaturePolygonIsOutOfBounds() {
        WorkZone zone = buildPolygonZone(POLYGON_WITH_HOLE_JSON, 12.9750, 77.6050);

        // Inside outer ring, outside hole -> VERIFIED
        var validOuter = service.verifyGeofenceDetailed(
            new BigDecimal("12.9710"),
            new BigDecimal("77.6050"),
            new BigDecimal("12.0"),
            zone,
            50.0
        );
        assertEquals(GeofenceStatus.VERIFIED, validOuter.status());

        // Inside exclusion hole -> OUT_OF_BOUNDS
        var inHole = service.verifyGeofenceDetailed(
            new BigDecimal("12.9750"),
            new BigDecimal("77.6050"),
            new BigDecimal("12.0"),
            zone,
            50.0
        );
        assertEquals(GeofenceStatus.OUT_OF_BOUNDS, inHole.status());
    }

    @Test
    void multiPolygonEvaluatesBothDisjointSectors() {
        WorkZone zone = buildPolygonZone(MULTI_POLYGON_JSON, 13.0810, 80.2010);

        var inSecondSector = service.verifyGeofenceDetailed(
            new BigDecimal("13.0910"),
            new BigDecimal("80.2110"),
            new BigDecimal("10.0"),
            zone,
            50.0
        );
        assertEquals(GeofenceStatus.VERIFIED, inSecondSector.status());

        var inGapBetween = service.verifyGeofenceDetailed(
            new BigDecimal("13.0860"),
            new BigDecimal("80.2060"),
            new BigDecimal("10.0"),
            zone,
            50.0
        );
        assertEquals(GeofenceStatus.OUT_OF_BOUNDS, inGapBetween.status());
    }

    @Test
    void reversedLatLngAndOutOfRangeCoordinatesAreRejected() {
        WorkZone zone = buildPolygonZone(SQUARE_POLYGON_JSON, 12.9720, 77.6020);

        // Reversed lat/lng for Bengaluru -> lat=77.602, lng=12.972
        var reversed = service.verifyGeofence(
            new BigDecimal("77.6020"),
            new BigDecimal("12.9720"),
            new BigDecimal("10.0"),
            zone
        );
        assertEquals(GeofenceStatus.OUT_OF_BOUNDS, reversed.status());

        // Impossible latitude
        var invalidLat = service.verifyGeofence(
            new BigDecimal("95.0000"),
            new BigDecimal("77.6020"),
            new BigDecimal("10.0"),
            zone
        );
        assertEquals(GeofenceStatus.OUT_OF_BOUNDS, invalidLat.status());
    }

    @Test
    void configurableAccuracyThresholdRejectsCoarseGpsReadings() {
        WorkZone zone = buildPolygonZone(SQUARE_POLYGON_JSON, 12.9720, 77.6020);
        var coarse = service.verifyGeofence(
            new BigDecimal("12.9720"),
            new BigDecimal("77.6020"),
            new BigDecimal("35.0"),
            zone,
            25.0
        );
        assertEquals(GeofenceStatus.ACCURACY_TOO_LOW, coarse.status());
    }
}
