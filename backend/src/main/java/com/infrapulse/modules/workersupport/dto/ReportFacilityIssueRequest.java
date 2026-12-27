package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.FacilityIssueSeverity;
import com.infrapulse.modules.workersupport.enums.FacilityIssueType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ReportFacilityIssueRequest(
    @NotNull(message = "Issue type is required")
    FacilityIssueType issueType,

    FacilityIssueSeverity severity,

    @NotBlank(message = "Description is required")
    String description,

    String projectId,
    String workZoneId
) {}
