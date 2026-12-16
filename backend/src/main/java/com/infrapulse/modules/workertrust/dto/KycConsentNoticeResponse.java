package com.infrapulse.modules.workertrust.dto;

import java.time.Instant;
import java.util.List;

public record KycConsentNoticeResponse(
    String policyVersion,
    String purposeNotice,
    List<String> dataProcessed,
    String processingService,
    String retentionDisclosure,
    List<String> authorizedRecipients,
    String reviewRequestProcess,
    String alternativeMethodNotice,
    boolean currentlyGranted,
    Instant latestConsentedAt
) {}
