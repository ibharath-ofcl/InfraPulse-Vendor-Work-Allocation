package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateKycChallengeRequest(
    @NotBlank(message = "Project ID is required")
    String projectId,
    @NotBlank(message = "Work zone ID is required")
    String workZoneId,
    @NotBlank(message = "Shift ID is required")
    String shiftId
) {}
