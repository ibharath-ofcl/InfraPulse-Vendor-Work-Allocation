package com.infrapulse.modules.notifications.dto;

import com.infrapulse.modules.notifications.entity.PlatformNotification;

import java.time.Instant;

public record PlatformNotificationDto(
    String id,
    String recipientUserId,
    String category,
    String severity,
    String eventType,
    String title,
    String message,
    String referenceType,
    String referenceId,
    String deepLink,
    boolean read,
    Instant readAt,
    Instant createdAt
) {
    public static PlatformNotificationDto fromEntity(PlatformNotification n) {
        return new PlatformNotificationDto(
            n.getId(),
            n.getRecipientUserId(),
            n.getCategory(),
            n.getSeverity(),
            n.getEventType(),
            n.getTitle(),
            n.getMessage(),
            n.getReferenceType(),
            n.getReferenceId(),
            n.getDeepLink(),
            n.getReadAt() != null,
            n.getReadAt(),
            n.getCreatedAt()
        );
    }
}
