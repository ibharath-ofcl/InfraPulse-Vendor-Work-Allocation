package com.infrapulse.modules.publicvision.dto;

import java.time.Instant;

public record PublicStatsResponse(
    long totalPublishedProjects,
    long ongoingProjects,
    long completedProjects,
    long publishedWorkZones,
    long verifiedMilestones,
    Instant lastVerifiedAt
) {}
