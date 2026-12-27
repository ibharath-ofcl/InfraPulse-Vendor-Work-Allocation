package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.FacilityAvailabilityStatus;
import com.infrapulse.modules.workersupport.enums.FacilityVerificationStatus;
import jakarta.validation.constraints.NotNull;

public record VerifyFacilityRequest(
    @NotNull(message = "Verification status is required")
    FacilityVerificationStatus verificationStatus,

    FacilityAvailabilityStatus availabilityStatus,
    Boolean availabilityConfirmedByProvider,
    String operatingHours,
    String priceRangeLabel
) {}
