package com.infrapulse.modules.publicvision.dto.admin;

import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpsertPublicProfileRequest(
    @NotBlank(message = "Public title is required")
    @Size(max = 255)
    String publicTitle,

    @NotBlank(message = "Public summary is required")
    @Size(max = 4000)
    String publicSummary,

    @Size(max = 255)
    String publicAuthority,

    @NotBlank(message = "City or locality is required")
    @Size(max = 150)
    String cityLocality,

    @NotBlank(message = "Public category is required")
    @Size(max = 80)
    String publicCategory,

    PublicProjectStatus publicStatusOverride,
    Boolean featured,
    Integer featuredRank,
    Boolean showBudget,

    @Size(max = 500)
    String progressDisclosureNote,

    @Size(max = 64)
    String heroMediaCode
) {}
