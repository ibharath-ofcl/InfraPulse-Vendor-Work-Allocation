package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;

public record ShiftAuthorizationValidationResponse(
    boolean valid,
    KycAuthorizationStatus status,
    String blockingReason,
    String publicReference,
    String workerCode,
    String projectCode,
    String zoneCode,
    String shiftCode,
    VerificationReceiptDto receipt
) {}
