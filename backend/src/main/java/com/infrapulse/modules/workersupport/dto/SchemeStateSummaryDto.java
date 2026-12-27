package com.infrapulse.modules.workersupport.dto;

public record SchemeStateSummaryDto(
    String stateCode,
    String stateName,
    long schemeCount
) {}
