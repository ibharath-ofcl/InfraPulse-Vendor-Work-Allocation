package com.infrapulse.modules.workersupport.dto;

public record WorkerSupportAuthResponse(
    String accessToken,
    String tokenType,
    long expiresInSeconds,
    WorkerIdentitySummaryDto worker
) {}
