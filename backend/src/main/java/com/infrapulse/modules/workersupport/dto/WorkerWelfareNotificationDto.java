package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.WelfareNotificationCategory;
import java.time.Instant;

public record WorkerWelfareNotificationDto(
    String id,
    String notificationCode,
    WelfareNotificationCategory category,
    String title,
    String message,
    String referenceType,
    String referenceId,
    String deepLink,
    boolean read,
    Instant readAt,
    Instant createdAt
) {}
