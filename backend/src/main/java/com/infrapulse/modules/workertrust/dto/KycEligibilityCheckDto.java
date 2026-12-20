package com.infrapulse.modules.workertrust.dto;

public record KycEligibilityCheckDto(
    String code,
    String label,
    boolean passed,
    String detail
) {}
