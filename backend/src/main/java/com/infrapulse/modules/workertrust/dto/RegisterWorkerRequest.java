package com.infrapulse.modules.workertrust.dto;

import com.infrapulse.modules.workertrust.enums.VerificationMethod;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record RegisterWorkerRequest(
    @NotBlank(message = "Worker full name is required")
    String fullName,

    @NotBlank(message = "Mobile number is required")
    String mobileNumber,

    String email,

    LocalDate dateOfBirth,

    String jobRole,

    String skillsExperience,

    String emergencyContactName,

    String emergencyContactPhone,

    String vendorId,

    @NotNull(message = "Explicit privacy consent must be acknowledged")
    Boolean consentGranted,

    VerificationMethod verificationMethod,

    String verificationReference,

    String addressSummary,

    Integer experienceYears,

    String qualifications,

    String safetyTrainingDetails
) {
    public RegisterWorkerRequest(
        String fullName,
        String mobileNumber,
        String email,
        LocalDate dateOfBirth,
        String jobRole,
        String skillsExperience,
        String emergencyContactName,
        String emergencyContactPhone,
        String vendorId,
        Boolean consentGranted,
        VerificationMethod verificationMethod,
        String verificationReference
    ) {
        this(fullName, mobileNumber, email, dateOfBirth, jobRole, skillsExperience,
            emergencyContactName, emergencyContactPhone, vendorId, consentGranted,
            verificationMethod, verificationReference, null, null, null, null);
    }
}
