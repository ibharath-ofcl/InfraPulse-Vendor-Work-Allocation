package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record PublicProjectDetailResponse(
    String publicId,
    String title,
    String summary,
    String category,
    String publicAuthority,
    String cityLocality,
    String district,
    String state,
    String region,
    String primaryPincode,
    PublicProjectStatus status,
    LocalDate startDate,
    LocalDate targetCompletionDate,
    LocalDate actualCompletionDate,
    Instant publishedAt,
    Instant lastVerifiedUpdate,
    boolean budgetDisclosed,
    BigDecimal approvedPublicBudget,
    String progressDisclosureNote,
    boolean featured,
    boolean demonstration,
    boolean hasApproved3dModel,
    PublicProgressResponse progress,
    long publishedWorkZonesCount,
    long publishedMediaCount
) {}
