package com.infrapulse.modules.publicvision.dto.admin;

import com.infrapulse.modules.publicvision.enums.PublicTimelineEventType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record CreateTimelineEventRequest(
    @NotNull(message = "Timeline event type is required")
    PublicTimelineEventType eventType,

    Instant eventDate,

    @NotBlank(message = "Title is required")
    @Size(max = 255)
    String title,

    @Size(max = 2000)
    String description,

    @Size(max = 150)
    String sourceLabel,

    Boolean published
) {}
