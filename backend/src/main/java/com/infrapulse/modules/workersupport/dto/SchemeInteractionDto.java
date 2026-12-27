package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.SchemeInteractionType;

import java.time.Instant;

public record SchemeInteractionDto(
    String id,
    String schemeId,
    String schemeCode,
    String schemeName,
    SchemeInteractionType interactionType,
    String officialUrlVisited,
    String notes,
    Instant createdAt
) {}
