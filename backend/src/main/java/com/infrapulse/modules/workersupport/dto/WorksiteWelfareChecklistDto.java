package com.infrapulse.modules.workersupport.dto;

import com.infrapulse.modules.workersupport.enums.WelfareComplianceStatus;
import com.infrapulse.modules.workersupport.enums.WelfareProvisionStatus;

import java.time.Instant;

public record WorksiteWelfareChecklistDto(
    String id,
    String checklistCode,
    String projectId,
    String projectCode,
    String projectName,
    String workZoneId,
    String workZoneCode,
    String workZoneName,
    String vendorId,
    String vendorName,
    String assessedByName,
    WelfareProvisionStatus drinkingWaterStatus,
    WelfareProvisionStatus sanitationStatus,
    boolean shadedRestAreaAvailable,
    boolean firstAidKitAvailable,
    boolean nearbyGovtHospitalPosted,
    boolean cscWelfareNoticePosted,
    WelfareComplianceStatus overallComplianceStatus,
    String observations,
    Instant assessedAt
) {}
