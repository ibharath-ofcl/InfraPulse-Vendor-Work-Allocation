package com.infrapulse.modules.workertrust.dto;

import java.util.List;

public record KycEligibilityResponse(
    String workerId,
    String workerCode,
    String workerName,
    String workerStatus,
    boolean eligible,
    List<String> blockingReasons,
    List<KycEligibilityCheckDto> checks,
    String projectId,
    String projectCode,
    String workZoneId,
    String zoneCode,
    String shiftId,
    String shiftCode,
    boolean hasActiveBiometricConsent,
    boolean manualFallbackAvailable
) {}
