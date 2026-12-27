package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.GovernmentLevel;
import com.infrapulse.modules.workersupport.enums.SchemeApplicationMode;
import com.infrapulse.modules.workersupport.enums.SchemeCategory;
import com.infrapulse.modules.workersupport.enums.SchemeStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record CreateGovernmentSchemeRequest(
    @NotBlank @Size(max = 255) String schemeName,
    @NotNull GovernmentLevel governmentLevel,
    @Size(max = 24) String stateCode,
    @Size(max = 120) String stateName,
    @NotBlank @Size(max = 255) String departmentName,
    @NotNull SchemeCategory category,
    @NotBlank String shortSummary,
    @NotBlank String benefitsSummary,
    String financialAssistanceSummary,
    @NotBlank String eligibilitySummary,
    List<String> requiredDocuments,
    List<String> applicationSteps,
    @NotBlank @Size(max = 500) String officialWebsiteUrl,
    @Size(max = 500) String officialApplicationUrl,
    @Size(max = 120) String helplineNumber,
    SchemeApplicationMode applicationMode,
    SchemeStatus schemeStatus,
    LocalDate validFrom,
    LocalDate validUntil,
    @NotBlank @Size(max = 500) String sourceReference,
    @Size(max = 500) String changeSummary
) {}
