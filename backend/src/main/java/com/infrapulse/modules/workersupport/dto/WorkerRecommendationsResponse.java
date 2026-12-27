package com.infrapulse.modules.workersupport.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record WorkerRecommendationsResponse(
    boolean profileConsentGranted,
    String workerCode,
    String workerName,
    Integer workerAgeYears,
    String homeState,
    String currentState,
    Instant lastEvaluatedAt,
    int totalEvaluatedCount,
    Map<String, Long> tierCounts,
    List<SchemeRecommendationDto> recommendations,
    String transparencyNotice
) {}
