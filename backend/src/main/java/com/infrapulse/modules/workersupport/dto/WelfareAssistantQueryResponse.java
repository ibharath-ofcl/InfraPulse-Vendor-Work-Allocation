package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.AssistantGroundingMode;

import java.time.Instant;
import java.util.List;

public record WelfareAssistantQueryResponse(
    String logId,
    String detectedIntent,
    AssistantGroundingMode groundingMode,
    String languageCode,
    String queryText,
    String answerText,
    List<FacilityDto> citedFacilities,
    List<GovernmentSchemeDto> citedSchemes,
    List<AssistantSuggestedActionDto> suggestedActions,
    List<String> followUpPrompts,
    String groundingDisclaimer,
    Instant createdAt
) {}
