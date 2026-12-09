package com.infrapulse.modules.commandcenter.dto;

import java.util.List;

public record CommandMapZoneDto(
    String id,
    String code,
    String name,
    String projectId,
    String projectCode,
    String projectName,
    String pincode,
    String locality,
    String district,
    String state,
    Double latitude,
    Double longitude,
    Integer geofenceRadiusMeters,
    String boundaryPolygonJson,
    String zoneStatus,
    String visualStatus,
    List<String> assignedVendors,
    String assignedVendorName,
    String currentWorkType,
    long activeWorkCount,
    long totalAssignments,
    long blockedWorkCount,
    long completedWorkCount,
    long delayedWorkCount,
    long pendingInspectionsCount,
    long openIncidentsCount,
    long workersOnSiteCount,
    String dependencyStatus,
    String blockingReason
) {}
