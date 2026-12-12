package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.VerificationMethod;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record SubmitVerificationRequest(
    @NotNull(message = "Verification method is required")
    VerificationMethod verificationMethod,

    @NotBlank(message = "Verification reference or masked ID is required")
    String verificationReference,

    String purposeExplanation,

    @NotNull(message = "Informed consent must be recorded before verification")
    Boolean consentGranted,

    LocalDate expiryDate
) {}
