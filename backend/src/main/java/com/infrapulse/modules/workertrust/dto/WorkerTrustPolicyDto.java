package com.infrapulse.modules.workertrust.dto;

import java.time.Instant;

public record WorkerTrustPolicyDto(
    String id,
    String policyKey,
    boolean requireInformedConsent,
    boolean requireIdentityVerification,
    boolean allowAadhaarOffline,
    boolean allowPanTaxOnly,
    boolean requireValidSafetyTraining,
    boolean enforceStrictQrOnly,
    int qrValidityDays,
    int qrRotationDays,
    int maxDocumentSizeMb,
    String updatedByName,
    Instant updatedAt
) {}
