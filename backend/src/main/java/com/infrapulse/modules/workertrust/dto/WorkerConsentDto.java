package com.infrapulse.modules.workertrust.dto;

import java.time.Instant;

public record WorkerConsentDto(
    String id,
    String consentType,
    String purpose,
    String consentVersion,
    Instant grantedAt,
    String recordedByName
) {}
