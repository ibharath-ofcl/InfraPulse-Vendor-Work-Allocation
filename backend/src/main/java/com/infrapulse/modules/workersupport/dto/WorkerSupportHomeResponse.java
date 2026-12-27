package com.infrapulse.modules.workersupport.dto;

import java.util.List;

public record WorkerSupportHomeResponse(
    WorkerIdentitySummaryDto worker,
    AssignedSiteDto selectedSite,
    List<AssignedSiteDto> activeSites,
    List<String> locationSourceOptions,
    boolean hasAssignedSiteCoordinates,
    WorkerSupportProfileDto profile,
    long nearbyVerifiedFacilitiesCount,
    long savedFacilitiesCount,
    long activeSchemesCount,
    long recommendationsCount,
    long openIssueReportsCount,
    long unreadNotificationsCount,
    List<WorkerWelfareNotificationDto> recentNotifications,
    String safetyNotice
) {}
