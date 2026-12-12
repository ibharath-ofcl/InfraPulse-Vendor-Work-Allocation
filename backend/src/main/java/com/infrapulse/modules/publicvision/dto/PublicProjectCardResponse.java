package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.PublicMediaType;
import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;

import java.time.Instant;
import java.time.LocalDate;

public record PublicProjectCardResponse(
    String publicId,
    String title,
    String summary,
    String category,
    String publicAuthority,
    String cityLocality,
    String state,
    String primaryPincode,
    PublicProjectStatus status,
    LocalDate startDate,
    LocalDate targetCompletionDate,
    Instant lastVerifiedUpdate,
    Double publishedProgressPercent,
    String progressBasisLabel,
    String heroImageUrl,
    PublicMediaType heroImageMediaType,
    String heroImageSourceLabel,
    String heroImageDisclosure,
    boolean featured,
    boolean demonstration,
    boolean hasApproved3dModel,
    long publishedWorkZonesCount,
    long publishedMilestonesCount
) {}
