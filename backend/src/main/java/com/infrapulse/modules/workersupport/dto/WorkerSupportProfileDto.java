package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.HousingSituation;
import java.time.Instant;

public record WorkerSupportProfileDto(
    String preferredLanguage,
    String preferredProjectId,
    String preferredWorkZoneId,
    String homeState,
    String currentState,
    String maritalStatus,
    Integer dependentsCount,
    Boolean hasSchoolGoingChildren,
    HousingSituation housingSituation,
    String rationCardStatus,
    Boolean eshramRegistered,
    Boolean tnuwwbRegistered,
    Boolean bocwRegistered,
    Boolean bankAccountActive,
    Boolean aadhaarSeeded,
    Boolean disabilitySupportNeeded,
    String annualIncomeBand,
    boolean profileConsentGranted,
    String consentVersion,
    Instant consentedAt,
    Instant updatedAt
) {}
