package com.infrapulse.modules.workertrust.dto;

import java.time.Instant;

public record KycConsentResponse(
    String id,
    String workerId,
    String workerCode,
    String policyVersion,
    String consentStatus,
    String purposeNotice,
    String processingService,
    String retentionDisclosure,
    String alternativeMethodNotice,
    Instant consentedAt,
    Instant withdrawalAt,
    String recordedBy
) {}
