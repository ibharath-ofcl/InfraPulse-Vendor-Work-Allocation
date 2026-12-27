package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.WelfareProvisionStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateWorksiteWelfareChecklistRequest(
    @NotBlank(message = "Project ID is required")
    String projectId,

    @NotBlank(message = "Work zone ID is required")
    String workZoneId,

    String vendorId,

    @NotNull(message = "Drinking water status is required")
    WelfareProvisionStatus drinkingWaterStatus,

    @NotNull(message = "Sanitation status is required")
    WelfareProvisionStatus sanitationStatus,

    boolean shadedRestAreaAvailable,
    boolean firstAidKitAvailable,
    boolean nearbyGovtHospitalPosted,
    boolean cscWelfareNoticePosted,
    String observations
) {}
