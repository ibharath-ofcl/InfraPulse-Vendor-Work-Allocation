package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;

import java.math.BigDecimal;

public record PublicMapZoneResponse(
    String zoneCode,
    String zoneName,
    String projectPublicId,
    String projectTitle,
    String pincode,
    String locality,
    String district,
    String state,
    PublicProjectStatus publicStatus,
    BigDecimal latitude,
    BigDecimal longitude,
    Integer geofenceRadiusMeters,
    String boundaryPolygonJson
) {}
