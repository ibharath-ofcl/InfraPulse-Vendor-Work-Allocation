package com.infrapulse.modules.workersupport.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.infrapulse.modules.workersupport.dto.AlternativeRouteDto;
import com.infrapulse.modules.workersupport.dto.LocationSearchCandidateDto;
import com.infrapulse.modules.workersupport.dto.RoutePointDto;
import com.infrapulse.modules.workersupport.enums.FacilityCategory;
import com.infrapulse.modules.workersupport.enums.FacilityOwnershipType;
import com.infrapulse.observability.CorrelationIdPropagationInterceptor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Spatial client integrating strictly within the existing OpenStreetMap / Leaflet ecosystem:
 * OSM Overpass API (nearby POIs), Nominatim (location search), and OSRM (walking/driving routes).
 * Degrades cleanly when external endpoints are disabled, rate-limited, or offline.
 */
@Service
public class OsmSpatialClient {

    private static final Logger log = LoggerFactory.getLogger(OsmSpatialClient.class);
    private static final long OVERPASS_COOLDOWN_SECONDS = 120L;

    public record OsmFacilityCandidate(
        String osmType,
        String osmId,
        String providerPlaceId,
        String sourceUrl,
        String name,
        FacilityCategory category,
        String subCategory,
        FacilityOwnershipType ownershipType,
        String addressLine,
        String locality,
        String district,
        String state,
        String pincode,
        BigDecimal latitude,
        BigDecimal longitude,
        Boolean vegetarianOption,
        Boolean nonVegetarianOption,
        String operatingHours,
        String contactPhone,
        String emergencyPhone
    ) {}

    public record OsmFetchResult(
        boolean liveSynced,
        String statusMessage,
        List<OsmFacilityCandidate> candidates
    ) {}

    public record OsrmRoutePayload(
        double distanceMeters,
        Double durationSeconds,
        List<RoutePointDto> polylinePoints,
        List<List<Double>> geoJsonCoordinates,
        List<AlternativeRouteDto> alternativeRoutes
    ) {}

    private final RestTemplate restTemplate;
    private final String overpassUrl;
    private final String nominatimUrl;
    private final String osrmUrl;
    private final boolean externalFetchEnabled;
    private final Map<String, Instant> overpassSyncCooldown = new ConcurrentHashMap<>();

    @Value("${worker-support.spatial.osrm-foot-url:}")
    private String osrmFootUrl = "";

    public OsmSpatialClient(
        @Value("${worker-support.spatial.overpass-url:https://overpass-api.de/api/interpreter}") String overpassUrl,
        @Value("${worker-support.spatial.nominatim-url:https://nominatim.openstreetmap.org}") String nominatimUrl,
        @Value("${worker-support.spatial.osrm-url:https://router.project-osrm.org/route/v1}") String osrmUrl,
        @Value("${worker-support.spatial.timeout-ms:5000}") int timeoutMs,
        @Value("${worker-support.spatial.external-fetch-enabled:true}") boolean externalFetchEnabled
    ) {
        this.overpassUrl = overpassUrl;
        this.nominatimUrl = nominatimUrl;
        this.osrmUrl = osrmUrl;
        this.externalFetchEnabled = externalFetchEnabled;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
        CorrelationIdPropagationInterceptor.attach(this.restTemplate);
    }

    public RestTemplate getRestTemplate() {
        return restTemplate;
    }

    public void clearCooldownCacheForTests() {
        overpassSyncCooldown.clear();
    }

    public void setOsrmFootUrlForTests(String osrmFootUrl) {
        this.osrmFootUrl = osrmFootUrl != null ? osrmFootUrl : "";
    }

    public OsmFetchResult fetchNearbyFromOverpass(
        double lat,
        double lng,
        double radiusKm,
        FacilityCategory categoryFilter
    ) {
        if (!externalFetchEnabled) {
            return new OsmFetchResult(false, "External OSM sync disabled; serving cached database facilities.", List.of());
        }

        int radiusMeters = Math.max(500, Math.min(25000, (int) Math.round(radiusKm * 1000.0)));
        String cooldownKey = String.format(Locale.ROOT, "%.2f:%.2f:%d:%s",
            lat, lng, radiusMeters, categoryFilter != null ? categoryFilter.name() : "ALL");
        Instant lastSync = overpassSyncCooldown.get(cooldownKey);
        if (lastSync != null && lastSync.plusSeconds(OVERPASS_COOLDOWN_SECONDS).isAfter(Instant.now())) {
            return new OsmFetchResult(false, "Serving recent OSM cache within rate-limit window.", List.of());
        }

        String ql = buildOverpassQuery(lat, lng, radiusMeters, categoryFilter);
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
            headers.set("User-Agent", "InfraPulseAI-WorkerSupport/1.0");
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("data", ql);

            ResponseEntity<JsonNode> response = restTemplate.postForEntity(
                overpassUrl,
                new HttpEntity<>(form, headers),
                JsonNode.class
            );

            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
                return new OsmFetchResult(false, "OSM Overpass returned non-success response; falling back to DB.", List.of());
            }

            JsonNode elements = response.getBody().path("elements");
            if (!elements.isArray()) {
                return new OsmFetchResult(true, "OSM Overpass returned 0 elements.", List.of());
            }

            List<OsmFacilityCandidate> parsed = new ArrayList<>();
            for (JsonNode el : elements) {
                mapOverpassElement(el, categoryFilter).ifPresent(parsed::add);
            }
            overpassSyncCooldown.put(cooldownKey, Instant.now());
            return new OsmFetchResult(true, "Synced " + parsed.size() + " places from OpenStreetMap Overpass.", parsed);
        } catch (Exception ex) {
            log.warn("OSM Overpass fetch unavailable at ({}, {}): {}", lat, lng, ex.getMessage());
            return new OsmFetchResult(false, "OSM Overpass unavailable (" + ex.getClass().getSimpleName() + "); serving DB cache.", List.of());
        }
    }

    public List<LocationSearchCandidateDto> searchLocationsViaNominatim(String query) {
        if (!externalFetchEnabled || query == null || query.isBlank()) {
            return List.of();
        }
        try {
            // Pass URI object directly so RestTemplate does not double-encode spaces (%20 -> %2520)
            URI searchUri = UriComponentsBuilder.fromHttpUrl(nominatimUrl + "/search")
                .queryParam("format", "jsonv2")
                .queryParam("addressdetails", 1)
                .queryParam("countrycodes", "in")
                .queryParam("limit", 8)
                .queryParam("q", query.trim())
                .build()
                .encode()
                .toUri();

            HttpHeaders headers = new HttpHeaders();
            headers.set("User-Agent", "InfraPulseAI-WorkerSupport/1.0");
            ResponseEntity<JsonNode> response = restTemplate.exchange(
                searchUri, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class
            );

            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null || !response.getBody().isArray()) {
                return List.of();
            }

            List<LocationSearchCandidateDto> results = new ArrayList<>();
            for (JsonNode item : response.getBody()) {
                double latVal = item.path("lat").asDouble(Double.NaN);
                double lonVal = item.path("lon").asDouble(Double.NaN);
                if (Double.isNaN(latVal) || Double.isNaN(lonVal)) {
                    continue;
                }
                JsonNode addr = item.path("address");
                String locality = firstNonBlank(
                    addr.path("suburb").asText(""),
                    addr.path("neighbourhood").asText(""),
                    addr.path("city_district").asText(""),
                    addr.path("town").asText(""),
                    addr.path("city").asText("")
                );
                String district = firstNonBlank(
                    addr.path("state_district").asText(""),
                    addr.path("county").asText(""),
                    addr.path("city").asText("")
                );
                String state = addr.path("state").asText("");
                String postcode = addr.path("postcode").asText("");

                results.add(new LocationSearchCandidateDto(
                    item.path("display_name").asText(query.trim()),
                    emptyToNull(locality),
                    emptyToNull(district),
                    emptyToNull(state),
                    emptyToNull(postcode),
                    BigDecimal.valueOf(latVal).setScale(6, RoundingMode.HALF_UP),
                    BigDecimal.valueOf(lonVal).setScale(6, RoundingMode.HALF_UP),
                    "OSM_NOMINATIM"
                ));
            }
            return results;
        } catch (Exception ex) {
            log.warn("Nominatim search unavailable for '{}': {}", query, ex.getMessage());
            return List.of();
        }
    }

    public Optional<OsrmRoutePayload> fetchRouteViaOsrm(
        double originLat,
        double originLng,
        double destLat,
        double destLng,
        String travelMode
    ) {
        if (!externalFetchEnabled) {
            return Optional.empty();
        }
        boolean isWalking = !"DRIVING".equalsIgnoreCase(travelMode);
        String osrmProfile = isWalking ? "foot" : "driving";
        String coordinates = String.format(Locale.ROOT, "%.6f,%.6f;%.6f,%.6f", originLng, originLat, destLng, destLat);
        String selectedBase = (isWalking && osrmFootUrl != null && !osrmFootUrl.isBlank()) ? osrmFootUrl : osrmUrl;
        String base = selectedBase.endsWith("/") ? selectedBase.substring(0, selectedBase.length() - 1) : selectedBase;
        URI routeUri = UriComponentsBuilder.fromHttpUrl(base + "/" + osrmProfile + "/" + coordinates)
            .queryParam("overview", "full")
            .queryParam("geometries", "geojson")
            .queryParam("alternatives", "true")
            .queryParam("steps", "false")
            .build(true)
            .toUri();

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.set("User-Agent", "InfraPulseAI-WorkerSupport/1.0");
            ResponseEntity<JsonNode> response = restTemplate.exchange(
                routeUri, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class
            );
            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
                return Optional.empty();
            }
            JsonNode body = response.getBody();
            if (!"Ok".equalsIgnoreCase(body.path("code").asText(""))) {
                return Optional.empty();
            }
            JsonNode routes = body.path("routes");
            if (!routes.isArray() || routes.isEmpty()) {
                return Optional.empty();
            }

            JsonNode primary = routes.get(0);
            double distanceMeters = primary.path("distance").asDouble(-1);
            double rawDurationSeconds = primary.path("duration").asDouble(-1);
            if (distanceMeters < 0 || rawDurationSeconds < 0) {
                return Optional.empty();
            }

            // Guard against OSRM servers aliasing 'foot' onto car speed (> 3.5 m/s = 12.6 km/h)
            Double durationSeconds = Math.round(rawDurationSeconds * 10.0) / 10.0;
            if (isWalking && rawDurationSeconds > 0 && (distanceMeters / rawDurationSeconds) > 3.5) {
                log.warn("OSRM foot profile returned unrealistic walking speed ({}m in {}s); withholding travel time.",
                    distanceMeters, rawDurationSeconds);
                durationSeconds = null;
            }

            List<List<Double>> geoCoords = new ArrayList<>();
            List<RoutePointDto> polyline = extractGeoJsonPoints(primary.path("geometry").path("coordinates"), geoCoords);

            List<AlternativeRouteDto> alternatives = new ArrayList<>();
            for (int i = 1; i < routes.size(); i++) {
                JsonNode alt = routes.get(i);
                double altDist = alt.path("distance").asDouble(-1);
                double altDur = alt.path("duration").asDouble(-1);
                if (altDist >= 0) {
                    List<RoutePointDto> altPoints = extractGeoJsonPoints(alt.path("geometry").path("coordinates"), null);
                    Double safeAltDur = altDur >= 0 ? Math.round(altDur * 10.0) / 10.0 : null;
                    if (isWalking && safeAltDur != null && safeAltDur > 0 && (altDist / safeAltDur) > 3.5) {
                        safeAltDur = null;
                    }
                    alternatives.add(new AlternativeRouteDto(
                        i,
                        Math.round(altDist * 10.0) / 10.0,
                        Math.round((altDist / 1000.0) * 100.0) / 100.0,
                        safeAltDur,
                        altPoints
                    ));
                }
            }

            return Optional.of(new OsrmRoutePayload(
                Math.round(distanceMeters * 10.0) / 10.0,
                durationSeconds,
                polyline,
                geoCoords,
                alternatives
            ));
        } catch (Exception ex) {
            log.warn("OSRM route unavailable for mode={}: {}", osrmProfile, ex.getMessage());
            return Optional.empty();
        }
    }

    private List<RoutePointDto> extractGeoJsonPoints(JsonNode coordsNode, List<List<Double>> rawTarget) {
        List<RoutePointDto> points = new ArrayList<>();
        if (coordsNode == null || !coordsNode.isArray()) {
            return points;
        }
        for (JsonNode pair : coordsNode) {
            if (pair.isArray() && pair.size() >= 2) {
                double lng = pair.get(0).asDouble();
                double lat = pair.get(1).asDouble();
                points.add(new RoutePointDto(lat, lng));
                if (rawTarget != null) {
                    rawTarget.add(List.of(lng, lat));
                }
            }
        }
        return points;
    }

    private String buildOverpassQuery(double lat, double lng, int radiusMeters, FacilityCategory category) {
        StringBuilder union = new StringBuilder();
        union.append("[out:json][timeout:10];(");
        String around = String.format(Locale.ROOT, "(around:%d,%.6f,%.6f)", radiusMeters, lat, lng);

        if (category == null || category == FacilityCategory.FOOD) {
            union.append("nwr[\"amenity\"~\"restaurant|fast_food|cafe|canteen|food_court\"]").append(around).append(";");
        }
        if (category == null || category == FacilityCategory.ACCOMMODATION) {
            union.append("nwr[\"tourism\"~\"hostel|hotel|guest_house|motel\"]").append(around).append(";");
        }
        if (category == null || category == FacilityCategory.HEALTHCARE) {
            union.append("nwr[\"amenity\"~\"hospital|clinic|doctors|pharmacy|dentist\"]").append(around).append(";");
        }
        if (category == null || category == FacilityCategory.DRINKING_WATER) {
            union.append("nwr[\"amenity\"~\"drinking_water|water_point\"]").append(around).append(";");
        }
        if (category == null || category == FacilityCategory.SANITATION_REST) {
            union.append("nwr[\"amenity\"~\"toilets|shelter\"]").append(around).append(";");
        }
        if (category == null || category == FacilityCategory.GOVT_ASSISTANCE) {
            union.append("nwr[\"office\"~\"government|employment_agency\"]").append(around).append(";");
            union.append("nwr[\"amenity\"~\"townhall|public_building\"]").append(around).append(";");
        }
        if (category == null || category == FacilityCategory.EDUCATION) {
            union.append("nwr[\"amenity\"~\"school|college|university|training\"]").append(around).append(";");
        }
        union.append(");out center 80;");
        return union.toString();
    }

    private Optional<OsmFacilityCandidate> mapOverpassElement(JsonNode el, FacilityCategory requestedCategory) {
        String osmType = el.path("type").asText("");
        String osmId = el.path("id").asText("");
        if (osmType.isBlank() || osmId.isBlank()) {
            return Optional.empty();
        }
        double lat = el.has("lat") ? el.path("lat").asDouble(Double.NaN) : el.path("center").path("lat").asDouble(Double.NaN);
        double lng = el.has("lon") ? el.path("lon").asDouble(Double.NaN) : el.path("center").path("lon").asDouble(Double.NaN);
        if (Double.isNaN(lat) || Double.isNaN(lng)) {
            return Optional.empty();
        }

        JsonNode tags = el.path("tags");
        String amenity = tags.path("amenity").asText("");
        String tourism = tags.path("tourism").asText("");
        String office = tags.path("office").asText("");

        FacilityCategory resolvedCategory = resolveCategory(amenity, tourism, office, requestedCategory);
        if (resolvedCategory == null) {
            return Optional.empty();
        }

        String rawName = tags.path("name").asText("").trim();
        if (rawName.isBlank()) {
            if (resolvedCategory == FacilityCategory.DRINKING_WATER) {
                rawName = "Public Drinking Water Point";
            } else if (resolvedCategory == FacilityCategory.SANITATION_REST) {
                rawName = "Public Sanitation / Rest Facility";
            } else {
                return Optional.empty();
            }
        }

        String subCat = firstNonBlank(amenity, tourism, office);
        FacilityOwnershipType ownership = deduceOwnership(tags);
        String streetLine = String.join(", ", Arrays.stream(new String[]{
            tags.path("addr:housenumber").asText("").trim(),
            tags.path("addr:street").asText("").trim(),
            tags.path("addr:suburb").asText("").trim()
        }).filter(s -> !s.isBlank()).toList());

        String addressLine = firstNonBlank(tags.path("addr:full").asText("").trim(), streetLine);
        String locality = firstNonBlank(tags.path("addr:suburb").asText("").trim(), tags.path("addr:city").asText("").trim());
        String district = tags.path("addr:district").asText("").trim();
        String state = tags.path("addr:state").asText("").trim();
        String pincode = tags.path("addr:postcode").asText("").trim();

        String vegTag = tags.path("diet:vegetarian").asText("").toLowerCase(Locale.ROOT);
        String nonVegTag = tags.path("diet:non_vegetarian").asText("").toLowerCase(Locale.ROOT);
        Boolean vegOption = "yes".equals(vegTag) || "only".equals(vegTag) ? Boolean.TRUE : ("no".equals(vegTag) ? Boolean.FALSE : null);
        Boolean nonVegOption = "yes".equals(nonVegTag) ? Boolean.TRUE : ("only".equals(vegTag) || "no".equals(nonVegTag) ? Boolean.FALSE : null);

        return Optional.of(new OsmFacilityCandidate(
            osmType,
            osmId,
            "osm:" + osmType + "/" + osmId,
            "https://www.openstreetmap.org/" + osmType + "/" + osmId,
            rawName,
            resolvedCategory,
            emptyToNull(subCat),
            ownership,
            emptyToNull(addressLine),
            emptyToNull(locality),
            emptyToNull(district),
            emptyToNull(state),
            emptyToNull(pincode),
            BigDecimal.valueOf(lat).setScale(6, RoundingMode.HALF_UP),
            BigDecimal.valueOf(lng).setScale(6, RoundingMode.HALF_UP),
            vegOption,
            nonVegOption,
            emptyToNull(tags.path("opening_hours").asText("").trim()),
            emptyToNull(firstNonBlank(tags.path("phone").asText("").trim(), tags.path("contact:phone").asText("").trim())),
            emptyToNull(tags.path("emergency:phone").asText("").trim())
        ));
    }

    private FacilityCategory resolveCategory(String amenity, String tourism, String office, FacilityCategory fallback) {
        if (Set.of("restaurant", "fast_food", "cafe", "canteen", "food_court").contains(amenity)) {
            return FacilityCategory.FOOD;
        }
        if (Set.of("hostel", "hotel", "guest_house", "motel").contains(tourism)) {
            return FacilityCategory.ACCOMMODATION;
        }
        if (Set.of("hospital", "clinic", "doctors", "pharmacy", "dentist").contains(amenity)) {
            return FacilityCategory.HEALTHCARE;
        }
        if (Set.of("drinking_water", "water_point").contains(amenity)) {
            return FacilityCategory.DRINKING_WATER;
        }
        if (Set.of("toilets", "shelter").contains(amenity)) {
            return FacilityCategory.SANITATION_REST;
        }
        if (Set.of("government", "employment_agency").contains(office) || Set.of("townhall", "public_building").contains(amenity)) {
            return FacilityCategory.GOVT_ASSISTANCE;
        }
        if (Set.of("school", "college", "university", "training").contains(amenity)) {
            return FacilityCategory.EDUCATION;
        }
        return fallback;
    }

    private FacilityOwnershipType deduceOwnership(JsonNode tags) {
        String combined = (
            tags.path("operator:type").asText("") + " "
                + tags.path("ownership").asText("") + " "
                + tags.path("operator").asText("")
        ).toLowerCase(Locale.ROOT);
        if (combined.contains("government") || combined.contains("public") || combined.contains("municipal")
            || combined.contains("corporation") || combined.contains("state") || combined.contains("tamil nadu")) {
            return FacilityOwnershipType.GOVERNMENT;
        }
        if (combined.contains("ngo") || combined.contains("charity") || combined.contains("trust")) {
            return FacilityOwnershipType.NGO;
        }
        if (combined.contains("community")) {
            return FacilityOwnershipType.COMMUNITY;
        }
        if (combined.contains("private")) {
            return FacilityOwnershipType.PRIVATE;
        }
        return FacilityOwnershipType.UNKNOWN;
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return "";
    }

    private static String emptyToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }
}
