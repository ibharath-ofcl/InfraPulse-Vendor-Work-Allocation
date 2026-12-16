package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.NotNull;

public record RecordKycConsentRequest(
    @NotNull(message = "Consent confirmation must be explicitly provided")
    Boolean consentConfirmed,
    String policyVersion
) {}
