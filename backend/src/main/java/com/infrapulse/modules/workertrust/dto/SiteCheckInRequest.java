package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.NotBlank;

public record SiteCheckInRequest(
    @NotBlank(message = "QR Token or Worker Code is required")
    String tokenOrWorkerCode,

    @NotBlank(message = "Project ID is required")
    String projectId,

    String workZoneId,

    String deviceReference,

    Double gpsLatitude,

    Double gpsLongitude,

    String locationSource,

    String shiftAuthorizationRef
) {
    public SiteCheckInRequest(String tokenOrWorkerCode, String projectId, String workZoneId, String deviceReference) {
        this(tokenOrWorkerCode, projectId, workZoneId, deviceReference, null, null, null, null);
    }

    public SiteCheckInRequest(String tokenOrWorkerCode, String projectId, String workZoneId, String deviceReference,
                              Double gpsLatitude, Double gpsLongitude, String locationSource) {
        this(tokenOrWorkerCode, projectId, workZoneId, deviceReference, gpsLatitude, gpsLongitude, locationSource, null);
    }
}
