package com.infrapulse.modules.workersupport.dto;

import java.math.BigDecimal;

public record LocationSearchCandidateDto(
    String displayName,
    String locality,
    String district,
    String state,
    String pincode,
    BigDecimal latitude,
    BigDecimal longitude,
    String source
) {}
