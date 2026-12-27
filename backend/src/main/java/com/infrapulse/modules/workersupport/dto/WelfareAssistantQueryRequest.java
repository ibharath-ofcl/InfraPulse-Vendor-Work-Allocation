package com.infrapulse.modules.workersupport.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record WelfareAssistantQueryRequest(
    @NotBlank @Size(max = 1000) String queryText,
    @Size(max = 16) String languageCode,
    @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal lat,
    @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal lng,
    @Min(1) @Max(50) Double radiusKm
) {}
