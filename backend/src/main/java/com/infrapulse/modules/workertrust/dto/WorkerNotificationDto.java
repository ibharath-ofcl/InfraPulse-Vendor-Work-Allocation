package com.infrapulse.modules.workertrust.dto;

import java.time.Instant;

public record WorkerNotificationDto(
    String id,
    String notificationType,
    String message,
    String referenceType,
    String referenceId,
    boolean isRead,
    Instant readAt,
    Instant createdAt
) {}
