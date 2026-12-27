package com.infrapulse.modules.workersupport.dto;

import jakarta.validation.constraints.NotBlank;

public record WorkerSupportQrSessionRequest(
    @NotBlank(message = "WorkerTrust QR payload is required")
    String qrPayload
) {}
