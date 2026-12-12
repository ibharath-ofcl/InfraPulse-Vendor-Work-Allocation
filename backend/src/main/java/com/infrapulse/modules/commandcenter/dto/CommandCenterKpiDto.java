package com.infrapulse.modules.commandcenter.dto;

public record CommandCenterKpiDto(
    long totalProjects,
    long activeProjects,
    long completedProjects,
    long delayedProjects,
    long totalWorkZones,
    long activeVendors,
    long approvedWorkers,
    long workersOnSite,
    long pendingInspections,
    long failedInspections,
    long blockedAssignments,
    long pendingMilestoneApprovals,
    long openSafetyIncidents,
    long outstandingCorrectiveActions
) {}
