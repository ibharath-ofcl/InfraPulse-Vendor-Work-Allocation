package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.PublicTimelineEventType;

import java.time.Instant;

public record PublicTimelineEventResponse(
    String eventId,
    PublicTimelineEventType eventType,
    Instant eventDate,
    String title,
    String description,
    String sourceLabel
) {}
