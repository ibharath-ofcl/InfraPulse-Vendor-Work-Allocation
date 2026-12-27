package com.infrapulse.modules.workersupport.dto;

import java.time.Instant;

public record GovernmentSchemeVersionDto(
    String id,
    String schemeId,
    int versionNumber,
    String changeSummary,
    Instant verifiedAt,
    String verifiedByName,
    String snapshotJson
) {}
