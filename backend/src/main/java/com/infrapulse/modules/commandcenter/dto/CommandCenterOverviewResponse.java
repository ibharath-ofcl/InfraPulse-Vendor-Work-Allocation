package com.infrapulse.modules.commandcenter.dto;

import com.infrapulse.modules.dashboard.dto.RecentActivityItem;

import java.util.List;

public record CommandCenterOverviewResponse(
    CommandCenterKpiDto kpis,
    List<CommandProjectPerformanceDto> projectPerformance,
    List<CommandMapZoneDto> mapZones,
    List<CommandVendorMetricDto> vendorPerformance,
    List<OperationalAlertDto> alerts,
    long totalAlertsCount,
    CommandRoleSectionDto roleSection,
    List<RecentActivityItem> recentEvents,
    CommandSyncMetadataDto syncMetadata,
    DashboardPreferenceDto preferences
) {}
