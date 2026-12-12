package com.infrapulse.modules.publicvision.dto.admin;

import com.infrapulse.modules.publicvision.enums.PublicPublicationStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PublicationTransitionRequest(
    @NotNull(message = "Target publication status is required")
    PublicPublicationStatus targetStatus,

    @Size(max = 1000)
    String reason
) {}
