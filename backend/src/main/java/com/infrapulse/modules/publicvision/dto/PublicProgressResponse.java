package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;

import java.time.Instant;

public record PublicProgressResponse(
    String publicId,
    PublicProjectStatus overallStatus,
    Double overallProgressPercent,
    boolean progressAvailable,
    String measurementBasis,
    long totalPublishedMilestones,
    long completedMilestones,
    long inProgressMilestones,
    long upcomingMilestones,
    long delayedMilestones,
    long totalWorkZones,
    long completedWorkZones,
    Instant lastInspectionUpdateAt,
    Instant lastPublishedUpdateAt
) {}
