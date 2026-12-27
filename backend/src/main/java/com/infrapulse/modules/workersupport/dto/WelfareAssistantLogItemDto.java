package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.AssistantGroundingMode;

import java.time.Instant;
import java.util.List;

public record WelfareAssistantLogItemDto(
    String id,
    String detectedIntent,
    AssistantGroundingMode groundingMode,
    String languageCode,
    String queryText,
    String answerText,
    List<String> referencedFacilityIds,
    List<String> referencedSchemeIds,
    Instant createdAt
) {}
