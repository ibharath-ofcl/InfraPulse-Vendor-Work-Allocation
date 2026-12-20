package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.NotBlank;

public record ValidateShiftAuthorizationRequest(
    @NotBlank(message = "Worker ID is required")
    String workerId,
    @NotBlank(message = "Project ID is required")
    String projectId,
    @NotBlank(message = "Work zone ID is required")
    String workZoneId,
    String shiftId,
    String authorizationReference,
    String signedShiftJwt
) {}
