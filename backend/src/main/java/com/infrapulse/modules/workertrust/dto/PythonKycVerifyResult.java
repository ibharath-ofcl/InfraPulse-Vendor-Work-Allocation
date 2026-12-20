package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.KycStageStatus;

import java.util.List;

public record PythonKycVerifyResult(
    boolean serviceAvailable,
    int httpStatus,
    String serviceErrorMessage,
    KycStageStatus overallStatus,
    String modelVersion,
    String policyVersion,
    boolean cpuOnlyMode,
    long processingDurationMs,
    boolean manualReviewRecommended,
    List<String> failureOrReviewReasons,
    String enhancementBackend,
    KycStageStatus ocrStatus,
    String maskedDocumentReference,
    Double ocrConfidence,
    KycStageStatus faceMatchStatus,
    String faceMatchTier,
    Double faceMatchScore,
    boolean rawEmbeddingsRetained,
    KycStageStatus livenessStatus,
    Double livenessScore,
    String livenessMethod,
    boolean duplicateFramesDetected
) {
    public static PythonKycVerifyResult serviceUnavailable(String reason, int httpStatus) {
        return new PythonKycVerifyResult(
            false,
            httpStatus,
            reason,
            KycStageStatus.REQUIRES_MANUAL_REVIEW,
            "UNAVAILABLE",
            "WT-KYC-2026-V1",
            true,
            0L,
            true,
            List.of(reason != null ? reason : "Automated Video KYC service unavailable"),
            "UNAVAILABLE",
            KycStageStatus.REQUIRES_MANUAL_REVIEW,
            null,
            null,
            KycStageStatus.REQUIRES_MANUAL_REVIEW,
            "UNABLE_TO_DETERMINE",
            null,
            false,
            KycStageStatus.REQUIRES_MANUAL_REVIEW,
            null,
            "MANUAL_FALLBACK_REQUIRED",
            false
        );
    }
}
