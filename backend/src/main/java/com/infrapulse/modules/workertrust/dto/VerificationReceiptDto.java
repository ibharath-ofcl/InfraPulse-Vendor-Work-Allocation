package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;

import java.time.Instant;

public record VerificationReceiptDto(
    String publicAuthorizationReference,
    KycAuthorizationStatus authorizationStatus,
    String workerId,
    String workerCode,
    String workerName,
    String projectId,
    String projectCode,
    String workZoneId,
    String zoneCode,
    String shiftId,
    String shiftCode,
    Instant verificationTimestamp,
    Instant expiryTimestamp,
    String auditEventReference,
    String previousAuditHash,
    String auditEventHash,
    String canonicalPayloadSha256,
    String modelVersion,
    String policyVersion,
    String signingKeyVersion,
    String signatureAlgorithm,
    String tokenFingerprint,
    boolean auditIntegrityVerified,
    String integrityNote
) {}
