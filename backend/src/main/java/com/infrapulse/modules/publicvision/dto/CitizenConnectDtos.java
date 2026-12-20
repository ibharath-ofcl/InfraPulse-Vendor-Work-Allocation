package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.CitizenReportCategory;
import com.infrapulse.modules.publicvision.enums.CitizenReportPriority;
import com.infrapulse.modules.publicvision.enums.CitizenReportStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public class CitizenConnectDtos {

    public record SubmitCitizenReportRequest(
        String publicProjectId,
        String workZoneId,
        @NotNull(message = "Category is required")
        CitizenReportCategory category,
        @NotBlank(message = "Issue title is required")
        @Size(min = 5, max = 255, message = "Title must be between 5 and 255 characters")
        String title,
        @NotBlank(message = "Description is required")
        @Size(min = 10, max = 3000, message = "Description must be between 10 and 3000 characters")
        String description,
        @Size(max = 160)
        String locality,
        @Pattern(regexp = "^$|^[0-9]{6}$", message = "PIN code must be 6 digits")
        String pinCode,
        Double latitude,
        Double longitude,
        @Size(max = 120)
        String reporterName,
        @Size(max = 160)
        String reporterContact,
        CitizenReportPriority priority
    ) {}

    public record PublicCitizenReportResponse(
        String id,
        String reportCode,
        String publicProjectId,
        String projectTitle,
        CitizenReportCategory category,
        String title,
        String description,
        String locality,
        String pinCode,
        Double latitude,
        Double longitude,
        String reporterDisplay,
        CitizenReportStatus status,
        CitizenReportPriority priority,
        String resolutionNotes,
        Instant resolvedAt,
        Instant createdAt,
        Instant updatedAt
    ) {}

    public record CitizenReportAdminResponse(
        String id,
        String reportCode,
        String publicProjectId,
        String projectId,
        String projectName,
        String workZoneId,
        CitizenReportCategory category,
        String title,
        String description,
        String locality,
        String pinCode,
        Double latitude,
        Double longitude,
        String reporterName,
        String reporterContactMasked,
        CitizenReportStatus status,
        CitizenReportPriority priority,
        String resolutionNotes,
        String assignedToUserId,
        String assignedToName,
        Instant resolvedAt,
        Instant createdAt,
        Instant updatedAt
    ) {}

    public record UpdateCitizenReportStatusRequest(
        @NotNull(message = "Target status is required")
        CitizenReportStatus status,
        CitizenReportPriority priority,
        String assignedToUserId,
        @Size(max = 2000)
        String resolutionNotes
    ) {}
}
