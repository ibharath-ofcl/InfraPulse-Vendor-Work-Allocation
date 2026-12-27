package com.infrapulse.modules.workersupport.dto;

import java.util.List;

public record AlternativeRouteDto(
    int routeIndex,
    double distanceMeters,
    double distanceKm,
    Double durationSeconds,
    List<RoutePointDto> polylinePoints
) {}
