package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.time.LocalDate;

public record CreateWorkerShiftRequest(
    @NotBlank(message = "Project ID is required")
    String projectId,
    @NotBlank(message = "Work zone ID is required")
    String workZoneId,
    String vendorId,
    String workerAssignmentId,
    @NotBlank(message = "Shift name is required")
    String shiftName,
    @NotNull(message = "Shift date is required")
    LocalDate shiftDate,
    @NotNull(message = "Shift start time is required")
    Instant startTime,
    @NotNull(message = "Shift end time is required")
    Instant endTime
) {}
