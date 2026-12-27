package com.infrapulse.modules.workersupport.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record AssignedSiteDto(
    String assignmentId,
    String projectId,
    String projectCode,
    String projectName,
    String projectType,
    String workZoneId,
    String zoneCode,
    String zoneName,
    String pincode,
    String locality,
    String district,
    String state,
    BigDecimal centerLatitude,
    BigDecimal centerLongitude,
    Integer geofenceRadiusMeters,
    boolean hasPolygonBoundary,
    String boundaryPolygonJson,
    LocalDate startDate,
    LocalDate endDate,
    String assignmentStatus,
    String requiredRole,
    boolean selected
) {}
