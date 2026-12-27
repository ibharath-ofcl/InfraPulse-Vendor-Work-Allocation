package com.infrapulse.modules.workersupport.dto;

import java.math.BigDecimal;
import java.util.List;

public record NearbyFacilitiesResponse(
    BigDecimal originLatitude,
    BigDecimal originLongitude,
    String originLabel,
    String originSource,
    double radiusKm,
    int totalCount,
    String dataSourceStatus,
    String osmSyncMessage,
    List<FacilityDto> facilities
) {}
