package com.infrapulse.modules.commandcenter.dto;

public record CommandVendorMetricDto(
    String vendorId,
    String vendorCode,
    String companyName,
    String vendorStatus,
    long assignedWork,
    long completedWork,
    long onTimeCompleted,
    long passedInspections,
    long failedInspections,
    long repeatedDefects,
    long openCorrectiveActions,
    long closedCorrectiveActions,
    long pendingWork,
    long blockedWork,
    long activeWorkZones
) {}
