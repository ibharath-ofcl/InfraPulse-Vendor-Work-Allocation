package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.SchemeStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateSchemeStatusRequest(
    @NotNull SchemeStatus targetStatus,
    @NotBlank @Size(max = 500) String changeSummary
) {}
