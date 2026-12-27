package com.infrapulse.modules.workersupport.dto;

import jakarta.validation.constraints.NotBlank;

public record WorkerSupportSessionRequest(
    @NotBlank(message = "Worker code is required")
    String workerCode,

    @NotBlank(message = "Registered mobile number is required")
    String mobileNumber
) {}
