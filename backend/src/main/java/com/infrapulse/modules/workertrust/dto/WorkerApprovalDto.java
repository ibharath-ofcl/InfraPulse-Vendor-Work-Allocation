package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.ApprovalDecision;

import java.time.Instant;

public record WorkerApprovalDto(
    String id,
    String reviewerName,
    ApprovalDecision decision,
    String reason,
    Instant decidedAt
) {}
