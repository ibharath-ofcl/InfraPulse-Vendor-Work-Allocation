package com.infrapulse.modules.workertrust.dto;

import java.time.Instant;

public record WorkerKycPolicyDto(
    String policyKey,
    boolean kycEnabled,
    double kycFaceMatchThreshold,
    double kycWeakMatchThreshold,
    double kycLivenessThreshold,
    double kycMaxGpsAccuracyMeters,
    int kycChallengeTtlSeconds,
    int kycAuthExpiryMinutes,
    int kycTempRetentionSeconds,
    String kycPolicyVersion,
    String activeSigningKeyVersion,
    String publicKeyFingerprintSha256,
    boolean requirePreShiftKycForSiteEntry,
    boolean requirePreShiftKycForEvidence,
    boolean requirePreShiftKycForWorkExecution,
    Instant updatedAt
) {}
