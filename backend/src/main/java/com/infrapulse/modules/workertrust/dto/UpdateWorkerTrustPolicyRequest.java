package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateWorkerTrustPolicyRequest(
    boolean requireInformedConsent,
    boolean requireIdentityVerification,
    boolean allowAadhaarOffline,
    boolean allowPanTaxOnly,
    boolean requireValidSafetyTraining,
    boolean enforceStrictQrOnly,
    @Min(7) @Max(730) int qrValidityDays,
    @Min(7) @Max(365) int qrRotationDays,
    @Min(1) @Max(25) int maxDocumentSizeMb
) {}
