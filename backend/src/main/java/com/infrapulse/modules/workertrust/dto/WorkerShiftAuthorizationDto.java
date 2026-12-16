package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;

import java.time.Instant;

public record WorkerShiftAuthorizationDto(
    String id,
    String publicReference,
    String workerId,
    String workerCode,
    String workerName,
    String projectId,
    String projectCode,
    String workZoneId,
    String zoneCode,
    String shiftId,
    String shiftCode,
    String sessionId,
    String sessionReference,
    String jwtJti,
    String tokenHash,
    KycAuthorizationStatus status,
    Instant issuedAt,
    Instant expiresAt,
    String auditEventHash,
    String signingKeyVersion,
    String revocationReason,
    String revokedByName,
    Instant revokedAt,
    VerificationReceiptDto receipt
) {}
