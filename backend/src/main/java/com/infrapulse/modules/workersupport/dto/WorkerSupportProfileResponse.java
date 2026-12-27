package com.infrapulse.modules.workersupport.dto;

public record WorkerSupportProfileResponse(
    WorkerSupportProfileDto profile,
    String workerCode,
    String workerName,
    Integer computedAgeYears,
    String assignedSiteState,
    String consentPolicyVersion,
    String consentNotice
) {}
