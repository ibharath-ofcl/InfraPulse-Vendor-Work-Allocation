package com.infrapulse.modules.publicvision.dto;

import java.time.Instant;

public record PublicModelSummaryResponse(
    String modelCode,
    String title,
    String caption,
    String modelClassification,
    String sourceLabel,
    String disclosureText,
    String format,
    Instant publishedAt,
    String contentUrl
) {}
