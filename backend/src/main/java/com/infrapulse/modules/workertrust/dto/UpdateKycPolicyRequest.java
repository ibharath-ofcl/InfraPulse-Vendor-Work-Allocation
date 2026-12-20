package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateKycPolicyRequest(
    Boolean kycEnabled,
    @DecimalMin("0.30") @DecimalMax("0.98") Double kycFaceMatchThreshold,
    @DecimalMin("0.20") @DecimalMax("0.95") Double kycWeakMatchThreshold,
    @DecimalMin("0.25") @DecimalMax("0.98") Double kycLivenessThreshold,
    @DecimalMin("5.0") @DecimalMax("250.0") Double kycMaxGpsAccuracyMeters,
    @Min(30) @Max(600) Integer kycChallengeTtlSeconds,
    @Min(15) @Max(1440) Integer kycAuthExpiryMinutes,
    @Min(0) @Max(3600) Integer kycTempRetentionSeconds,
    String activeSigningKeyVersion,
    Boolean requirePreShiftKycForSiteEntry,
    Boolean requirePreShiftKycForEvidence,
    Boolean requirePreShiftKycForWorkExecution
) {}
