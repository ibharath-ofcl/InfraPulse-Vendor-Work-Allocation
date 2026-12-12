package com.infrapulse.modules.commandcenter.dto;

import java.time.Instant;

public record DashboardPreferenceDto(
    String id,
    String userId,
    String defaultProjectId,
    boolean autoRefreshEnabled,
    int refreshIntervalSeconds,
    boolean compactKpis,
    String preferredMapLayer,
    String savedFiltersJson,
    Instant updatedAt
) {}
