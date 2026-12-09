package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;

import java.time.Instant;
import java.time.LocalDate;

public record PublicMilestoneResponse(
    String milestoneReference,
    int sequenceNumber,
    String title,
    String description,
    String milestoneType,
    PublicProjectStatus publicStatus,
    LocalDate plannedStartDate,
    LocalDate plannedEndDate,
    LocalDate actualCompletionDate,
    boolean delayed,
    Instant publishedAt
) {}
