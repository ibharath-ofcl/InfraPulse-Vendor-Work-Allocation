package com.infrapulse.modules.publicvision.dto;

import java.util.List;

public record PublicOverviewResponse(
    PublicStatsResponse stats,
    List<PublicProjectCardResponse> featuredProjects,
    List<PublicProjectCardResponse> ongoingProjects,
    List<PublicProjectCardResponse> completedProjects,
    List<PublicMapZoneResponse> mapPreviewZones,
    List<PublicMediaItemResponse> previewMedia,
    List<String> availableCategories,
    List<String> availableCities,
    boolean hasApproved3dModels
) {}
