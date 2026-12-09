package com.infrapulse.modules.commandcenter.dto;

import java.time.Instant;

public record CommandSyncMetadataDto(
    Instant evaluatedAt,
    String updateMode,
    int recommendedPollingIntervalSeconds,
    boolean autoRefreshEnabled
) {}
