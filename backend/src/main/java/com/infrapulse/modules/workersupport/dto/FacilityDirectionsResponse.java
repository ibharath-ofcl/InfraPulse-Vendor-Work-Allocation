package com.infrapulse.modules.workersupport.dto;

import java.math.BigDecimal;
import java.util.List;

public record FacilityDirectionsResponse(
    String facilityId,
    String facilityCode,
    String facilityName,
    String facilityAddress,
    BigDecimal originLatitude,
    BigDecimal originLongitude,
    BigDecimal destinationLatitude,
    BigDecimal destinationLongitude,
    String travelMode,
    String routeStatus,
    double distanceMeters,
    double distanceKm,
    Double durationSeconds,
    List<RoutePointDto> polylinePoints,
    List<List<Double>> routeGeoJsonCoordinates,
    List<AlternativeRouteDto> alternativeRoutes,
    String osmDirectionsUrl,
    String geoUri,
    String fallbackNotice
) {}
