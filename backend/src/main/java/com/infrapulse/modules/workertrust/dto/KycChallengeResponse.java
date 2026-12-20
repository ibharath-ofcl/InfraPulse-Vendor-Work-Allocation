package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.LivenessChallengeType;

import java.time.Instant;

public record KycChallengeResponse(
    String challengeId,
    String challengeCode,
    String workerId,
    String projectId,
    String workZoneId,
    String shiftId,
    LivenessChallengeType challengeType,
    String instruction,
    String nonce,
    Instant issuedAt,
    Instant expiresAt,
    long ttlSeconds,
    boolean consumed
) {}
