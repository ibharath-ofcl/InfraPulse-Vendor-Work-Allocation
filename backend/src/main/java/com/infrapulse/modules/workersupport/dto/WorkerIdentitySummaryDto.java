package com.infrapulse.modules.workersupport.dto;

public record WorkerIdentitySummaryDto(
    String workerId,
    String workerCode,
    String fullName,
    String jobRole,
    String status,
    String vendorId,
    String vendorName,
    String preferredLanguage
) {}
