package com.infrapulse.modules.commandcenter.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record UpdateDashboardPreferenceRequest(
    @Size(max = 36)
    String defaultProjectId,

    Boolean autoRefreshEnabled,

    @Min(value = 15, message = "Refresh interval must be at least 15 seconds")
    @Max(value = 3600, message = "Refresh interval cannot exceed 3600 seconds")
    Integer refreshIntervalSeconds,

    Boolean compactKpis,

    @Size(max = 50)
    String preferredMapLayer,

    @Size(max = 4000)
    String savedFiltersJson
) {}
