package com.infrapulse.modules.workertrust.dto;

import jakarta.validation.constraints.NotBlank;

public record RevokeAuthorizationRequest(
    @NotBlank(message = "Mandatory reason is required to revoke a shift authorization")
    String reason
) {}
