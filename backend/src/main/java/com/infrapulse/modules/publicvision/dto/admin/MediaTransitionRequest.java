package com.infrapulse.modules.publicvision.dto.admin;

import com.infrapulse.modules.publicvision.enums.PublicMediaApprovalStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record MediaTransitionRequest(
    @NotNull(message = "Target media approval status is required")
    PublicMediaApprovalStatus targetStatus,

    @Size(max = 1000)
    String reason
) {}
