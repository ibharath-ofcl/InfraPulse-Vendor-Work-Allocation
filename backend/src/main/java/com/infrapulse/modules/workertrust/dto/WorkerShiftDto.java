package com.infrapulse.modules.workertrust.dto;

import java.time.Instant;
import java.time.LocalDate;

public record WorkerShiftDto(
    String id,
    String shiftCode,
    String projectId,
    String projectCode,
    String projectName,
    String workZoneId,
    String zoneCode,
    String zoneName,
    String vendorId,
    String vendorName,
    String workerAssignmentId,
    String shiftName,
    LocalDate shiftDate,
    Instant startTime,
    Instant endTime,
    String shiftStatus,
    boolean eligibleNow,
    Instant createdAt
) {}
