package com.infrapulse.modules.workersupport.dto;

import jakarta.validation.constraints.NotBlank;

public record SelectActiveSiteRequest(
    @NotBlank(message = "Project ID is required")
    String projectId,

    @NotBlank(message = "Work zone ID is required")
    String workZoneId
) {}
