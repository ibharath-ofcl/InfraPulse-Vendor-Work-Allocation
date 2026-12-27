package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.EligibilityTier;
import com.infrapulse.modules.workersupport.enums.GovernmentLevel;
import com.infrapulse.modules.workersupport.enums.SchemeApplicationMode;
import com.infrapulse.modules.workersupport.enums.SchemeCategory;
import com.infrapulse.modules.workersupport.enums.SchemeStatus;

import java.time.Instant;
import java.util.List;

public record SchemeRecommendationDto(
    String id,
    String schemeId,
    String schemeCode,
    String schemeName,
    GovernmentLevel governmentLevel,
    String stateCode,
    String stateName,
    String departmentName,
    SchemeCategory category,
    SchemeStatus schemeStatus,
    SchemeApplicationMode applicationMode,
    String shortSummary,
    String financialAssistanceSummary,
    String officialWebsiteUrl,
    String officialApplicationUrl,
    String helplineNumber,
    int evaluatedSchemeVersion,
    boolean schemeUpdatedSinceEvaluation,
    EligibilityTier eligibilityTier,
    List<String> matchedRules,
    List<String> missingRequirements,
    String ruleExplanation,
    boolean bookmarkedByWorker,
    boolean workerReportedApplied,
    long totalRedirectCount,
    Instant evaluatedAt
) {}
