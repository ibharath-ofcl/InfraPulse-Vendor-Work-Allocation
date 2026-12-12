package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.AssignmentStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;

import java.time.LocalDate;

public record FinanceWorkforceRecordDto(
    String workerId,
    String workerCode,
    String fullName,
    String jobRole,
    WorkerStatus currentStatus,
    String vendorId,
    String vendorCode,
    String vendorName,
    String projectId,
    String projectCode,
    String projectName,
    String workZoneName,
    AssignmentStatus assignmentStatus,
    LocalDate assignmentStartDate,
    LocalDate assignmentEndDate,
    long verifiedAttendanceSessions,
    String latestPaymentRequestCode,
    String latestPaymentStatus
) {}
