package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.NotBlank;

import java.time.LocalDate;

public record UpdateWorkerRequest(
    @NotBlank(message = "Worker full name is required")
    String fullName,

    @NotBlank(message = "Mobile number is required")
    String mobileNumber,

    String email,
    LocalDate dateOfBirth,
    String jobRole,
    String skillsExperience,
    String addressSummary,
    Integer experienceYears,
    String qualifications,
    String safetyTrainingDetails,
    String emergencyContactName,
    String emergencyContactPhone
) {}
