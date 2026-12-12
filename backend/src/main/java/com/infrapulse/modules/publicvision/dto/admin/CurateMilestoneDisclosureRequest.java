package com.infrapulse.modules.publicvision.dto.admin;

import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CurateMilestoneDisclosureRequest(
    @NotNull(message = "Published flag is required")
    Boolean published,

    @Size(max = 255)
    String publicTitle,

    @Size(max = 2000)
    String publicDescription,

    PublicProjectStatus publicStatusOverride,
    Integer displayOrder
) {}
