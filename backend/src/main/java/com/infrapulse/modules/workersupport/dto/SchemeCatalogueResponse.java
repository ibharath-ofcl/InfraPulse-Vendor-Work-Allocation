package com.infrapulse.modules.workersupport.dto;

import java.util.List;

public record SchemeCatalogueResponse(
    List<GovernmentSchemeDto> schemes,
    long totalCount,
    long activeCount,
    String selectedLanguage,
    List<SchemeStateSummaryDto> availableStates,
    List<String> availableCategories,
    String disclaimerNotice
) {}
