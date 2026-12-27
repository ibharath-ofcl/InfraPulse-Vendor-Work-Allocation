package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.SchemeInteractionType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RecordSchemeInteractionRequest(
    @NotNull SchemeInteractionType interactionType,
    @Size(max = 500) String officialUrlVisited,
    @Size(max = 1000) String notes
) {}
