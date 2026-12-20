package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.KycReviewDecisionStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ManualKycReviewRequest(
    @NotNull(message = "Review decision (APPROVED or REJECTED) is required")
    KycReviewDecisionStatus decision,
    @NotBlank(message = "Mandatory review rationale is required")
    String notes,
    Boolean confirmPhysicalGatePresence
) {}
