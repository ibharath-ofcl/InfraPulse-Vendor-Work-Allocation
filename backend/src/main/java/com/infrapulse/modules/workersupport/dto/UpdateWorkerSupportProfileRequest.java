package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.HousingSituation;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record UpdateWorkerSupportProfileRequest(
    @Size(max = 16) String preferredLanguage,
    @Size(max = 120) String homeState,
    @Size(max = 120) String currentState,
    @Size(max = 32) String maritalStatus,
    @Min(0) @Max(20) Integer dependentsCount,
    Boolean hasSchoolGoingChildren,
    HousingSituation housingSituation,
    @Size(max = 48) String rationCardStatus,
    Boolean eshramRegistered,
    Boolean tnuwwbRegistered,
    Boolean bocwRegistered,
    Boolean bankAccountActive,
    Boolean aadhaarSeeded,
    Boolean disabilitySupportNeeded,
    @Size(max = 64) String annualIncomeBand,
    boolean profileConsentGranted,
    @Size(max = 48) String consentVersion
) {}
