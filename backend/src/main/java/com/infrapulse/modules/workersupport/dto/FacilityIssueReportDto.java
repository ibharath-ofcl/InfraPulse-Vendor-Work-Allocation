package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.FacilityCategory;
import com.infrapulse.modules.workersupport.enums.FacilityIssueSeverity;
import com.infrapulse.modules.workersupport.enums.FacilityIssueStatus;
import com.infrapulse.modules.workersupport.enums.FacilityIssueType;

import java.time.Instant;

public record FacilityIssueReportDto(
    String id,
    String issueCode,
    String facilityId,
    String facilityCode,
    String facilityName,
    FacilityCategory facilityCategory,
    String reportedByWorkerId,
    String reportedByWorkerCode,
    String reportedByWorkerName,
    String projectId,
    String workZoneId,
    FacilityIssueType issueType,
    FacilityIssueSeverity severity,
    String description,
    FacilityIssueStatus status,
    String resolutionNotes,
    String resolvedByName,
    Instant createdAt,
    Instant resolvedAt
) {}
