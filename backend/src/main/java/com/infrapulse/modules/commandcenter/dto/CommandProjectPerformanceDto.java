package com.infrapulse.modules.commandcenter.dto;

import java.time.LocalDate;
import java.util.List;

public record CommandProjectPerformanceDto(
    String projectId,
    String projectCode,
    String projectName,
    String location,
    String projectManagerName,
    List<String> assignedVendors,
    LocalDate startDate,
    LocalDate targetEndDate,
    LocalDate actualEndDate,
    double plannedProgressPercent,
    Double actualProgressPercent,
    String progressDataStatus,
    String projectHealth,
    boolean delayed,
    long delayDays,
    String delayStatus,
    String qualityStatus,
    String status,
    long totalAssignments,
    long completedAssignments,
    long blockedAssignments
) {}
