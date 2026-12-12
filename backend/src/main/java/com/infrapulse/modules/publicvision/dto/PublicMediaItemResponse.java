package com.infrapulse.modules.publicvision.dto;

import com.infrapulse.modules.publicvision.enums.PublicMediaType;

import java.time.Instant;

public record PublicMediaItemResponse(
    String mediaCode,
    String projectPublicId,
    String projectTitle,
    PublicMediaType mediaType,
    String title,
    String caption,
    String sourceLabel,
    String disclosureText,
    boolean demonstration,
    Instant capturedAt,
    Instant publishedAt,
    String mimeType,
    String contentUrl
) {}
