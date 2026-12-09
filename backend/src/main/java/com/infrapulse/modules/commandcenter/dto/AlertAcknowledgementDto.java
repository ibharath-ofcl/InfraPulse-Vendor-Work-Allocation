package com.infrapulse.modules.commandcenter.dto;

import java.time.Instant;

public record AlertAcknowledgementDto(
    String id,
    String actorId,
    String actorName,
    String actorRole,
    String actionType,
    String comment,
    Instant createdAt
) {}
