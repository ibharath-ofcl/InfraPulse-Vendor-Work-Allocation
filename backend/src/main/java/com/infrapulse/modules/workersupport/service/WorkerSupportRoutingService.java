package com.infrapulse.modules.workersupport.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.workersupport.dto.AssignedSiteDto;
import com.infrapulse.modules.workersupport.dto.FacilityDirectionsResponse;
import com.infrapulse.modules.workersupport.dto.RoutePointDto;
import com.infrapulse.modules.workersupport.entity.EssentialFacility;
import com.infrapulse.modules.workersupport.repository.EssentialFacilityRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportAccessGuard;
import com.infrapulse.modules.workertrust.entity.Worker;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
public class WorkerSupportRoutingService {

    private final EssentialFacilityRepository facilityRepository;
    private final OsmSpatialClient osmSpatialClient;
    private final WorkerSupportAccessGuard accessGuard;
    private final WorkerSupportHomeService homeService;

    public WorkerSupportRoutingService(
        EssentialFacilityRepository facilityRepository,
        OsmSpatialClient osmSpatialClient,
        WorkerSupportAccessGuard accessGuard,
        WorkerSupportHomeService homeService
    ) {
        this.facilityRepository = facilityRepository;
        this.osmSpatialClient = osmSpatialClient;
        this.accessGuard = accessGuard;
        this.homeService = homeService;
    }

    @Transactional(readOnly = true)
    public FacilityDirectionsResponse getDirections(
        Authentication authentication,
        String requestedWorkerId,
        String facilityId,
        BigDecimal originLat,
        BigDecimal originLng,
        String travelMode
    ) {
        EssentialFacility facility = facilityRepository.findById(facilityId)
            .orElseThrow(() -> new ResourceNotFoundException("Essential facility not found: " + facilityId));

        if (facility.getLatitude() == null || facility.getLongitude() == null) {
            throw new BadRequestException("Destination facility does not have valid map coordinates.");
        }

        BigDecimal resolvedOriginLat = originLat;
        BigDecimal resolvedOriginLng = originLng;
        if (resolvedOriginLat == null || resolvedOriginLng == null) {
            if (authentication != null && authentication.isAuthenticated()) {
                Worker worker = null;
                if (authentication.getPrincipal() instanceof com.infrapulse.modules.workersupport.security.WorkerSupportPrincipal
                    || (requestedWorkerId != null && !requestedWorkerId.isBlank())) {
                    worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
                }
                if (worker != null) {
                    Optional<AssignedSiteDto> siteOpt = homeService.resolveSelectedSite(worker);
                    if (siteOpt.isPresent()) {
                        resolvedOriginLat = siteOpt.get().centerLatitude();
                        resolvedOriginLng = siteOpt.get().centerLongitude();
                    }
                }
            }
        }

        if (resolvedOriginLat == null || resolvedOriginLng == null) {
            throw new BadRequestException("Origin coordinates are required (pass originLat & originLng or assign a site with coordinates).");
        }

        String normalizedMode = "DRIVING".equalsIgnoreCase(travelMode) ? "DRIVING" : "WALKING";
        String osmEngine = "DRIVING".equals(normalizedMode) ? "fossgis_osrm_car" : "fossgis_osrm_foot";
        String routeParam = URLEncoder.encode(
            String.format(Locale.ROOT, "%.6f,%.6f;%.6f,%.6f",
                resolvedOriginLat.doubleValue(), resolvedOriginLng.doubleValue(),
                facility.getLatitude().doubleValue(), facility.getLongitude().doubleValue()),
            StandardCharsets.UTF_8
        );
        String osmDirectionsUrl = "https://www.openstreetmap.org/directions?engine=" + osmEngine + "&route=" + routeParam;
        String encodedName = URLEncoder.encode(facility.getName(), StandardCharsets.UTF_8);
        String geoUri = String.format(Locale.ROOT, "geo:%.6f,%.6f?q=%.6f,%.6f(%s)",
            facility.getLatitude().doubleValue(), facility.getLongitude().doubleValue(),
            facility.getLatitude().doubleValue(), facility.getLongitude().doubleValue(),
            encodedName
        );

        String formattedAddress = buildFormattedAddress(facility);
        Optional<OsmSpatialClient.OsrmRoutePayload> osrmRoute = osmSpatialClient.fetchRouteViaOsrm(
            resolvedOriginLat.doubleValue(), resolvedOriginLng.doubleValue(),
            facility.getLatitude().doubleValue(), facility.getLongitude().doubleValue(),
            normalizedMode
        );

        if (osrmRoute.isPresent()) {
            OsmSpatialClient.OsrmRoutePayload r = osrmRoute.get();
            double distMeters = r.distanceMeters();
            double distKm = Math.round((distMeters / 1000.0) * 100.0) / 100.0;
            return new FacilityDirectionsResponse(
                facility.getId(),
                facility.getFacilityCode(),
                facility.getName(),
                formattedAddress,
                resolvedOriginLat,
                resolvedOriginLng,
                facility.getLatitude(),
                facility.getLongitude(),
                normalizedMode,
                "OSRM_ROUTE_AVAILABLE",
                distMeters,
                distKm,
                r.durationSeconds(),
                r.polylinePoints(),
                r.geoJsonCoordinates(),
                r.alternativeRoutes(),
                osmDirectionsUrl,
                geoUri,
                null
            );
        }

        // Honest fallback when OSRM is unavailable: straight-line Haversine distance ONLY, durationSeconds=null
        double straightKm = WorkerSupportHomeService.haversineKm(
            resolvedOriginLat.doubleValue(), resolvedOriginLng.doubleValue(),
            facility.getLatitude().doubleValue(), facility.getLongitude().doubleValue()
        );
        double straightMeters = Math.round(straightKm * 1000.0 * 10.0) / 10.0;
        double roundedKm = Math.round(straightKm * 100.0) / 100.0;
        List<RoutePointDto> straightLine = List.of(
            new RoutePointDto(resolvedOriginLat.doubleValue(), resolvedOriginLng.doubleValue()),
            new RoutePointDto(facility.getLatitude().doubleValue(), facility.getLongitude().doubleValue())
        );

        return new FacilityDirectionsResponse(
            facility.getId(),
            facility.getFacilityCode(),
            facility.getName(),
            formattedAddress,
            resolvedOriginLat,
            resolvedOriginLng,
            facility.getLatitude(),
            facility.getLongitude(),
            normalizedMode,
            "HAVERSINE_STRAIGHT_LINE_FALLBACK",
            straightMeters,
            roundedKm,
            null,
            straightLine,
            List.of(
                List.of(resolvedOriginLng.doubleValue(), resolvedOriginLat.doubleValue()),
                List.of(facility.getLongitude().doubleValue(), facility.getLatitude().doubleValue())
            ),
            List.of(),
            osmDirectionsUrl,
            geoUri,
            "Turn-by-turn road routing is temporarily unavailable. Showing straight-line distance only (travel duration not estimated). Verified address: "
                + (formattedAddress != null ? formattedAddress : facility.getName())
        );
    }

    private String buildFormattedAddress(EssentialFacility f) {
        return java.util.Arrays.stream(new String[]{
            f.getAddressLine(), f.getLocality(), f.getDistrict(), f.getState(), f.getPincode()
        })
            .filter(s -> s != null && !s.isBlank())
            .reduce((a, b) -> a + ", " + b)
            .orElse(null);
    }
}
