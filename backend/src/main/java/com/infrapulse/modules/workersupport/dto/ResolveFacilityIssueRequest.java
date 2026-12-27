package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.FacilityIssueStatus;
import com.infrapulse.modules.workersupport.enums.FacilityVerificationStatus;
import jakarta.validation.constraints.NotNull;

public record ResolveFacilityIssueRequest(
    @NotNull(message = "Resolution status is required")
    FacilityIssueStatus status,

    String resolutionNotes,
    FacilityVerificationStatus updatedFacilityStatus
) {}
