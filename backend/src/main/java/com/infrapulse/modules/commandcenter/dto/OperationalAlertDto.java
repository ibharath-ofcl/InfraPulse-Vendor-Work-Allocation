package com.infrapulse.modules.commandcenter.dto;

import java.time.Instant;
import java.util.List;

public record OperationalAlertDto(
    String id,
    String alertCode,
    String category,
    String severity,
    String sourceModule,
    String title,
    String message,
    String projectId,
    String projectCode,
    String projectName,
    String workZoneId,
    String workZoneCode,
    String workZoneName,
    String vendorId,
    String vendorName,
    String assignmentId,
    String referenceType,
    String referenceId,
    String responsiblePersonName,
    String responsiblePersonRole,
    String status,
    String resolutionNotes,
    Instant createdAt,
    Instant updatedAt,
    Instant resolvedAt,
    String resolvedByName,
    List<AlertAcknowledgementDto> resolutionHistory
) {}
