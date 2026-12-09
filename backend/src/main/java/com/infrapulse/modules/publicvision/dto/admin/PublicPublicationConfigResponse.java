package com.infrapulse.modules.publicvision.dto.admin;

import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.publicvision.enums.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record PublicPublicationConfigResponse(
    String profileId,
    String projectId,
    String projectCode,
    String publicCode,
    PublicPublicationStatus publicationStatus,
    String publicTitle,
    String publicSummary,
    String publicAuthority,
    String cityLocality,
    String publicCategory,
    PublicProjectStatus publicStatusOverride,
    PublicProjectStatus resolvedPublicStatus,
    boolean featured,
    Integer featuredRank,
    boolean demonstration,
    boolean showBudget,
    String progressDisclosureNote,
    String heroMediaCode,
    Instant submittedAt,
    Instant approvedAt,
    Instant publishedAt,
    Instant lastVerifiedAt,
    String rejectionReason,
    List<MilestoneCurationItem> milestones,
    List<TimelineCurationItem> timelineEvents,
    List<MediaCurationItem> mediaAssets,
    List<EvidenceCandidateItem> evidenceCandidates
) {
    public record MilestoneCurationItem(
        String milestoneId,
        String milestoneCode,
        int sequenceNumber,
        String internalTitle,
        MilestoneStatus internalStatus,
        LocalDate plannedEndDate,
        boolean disclosedPublicly,
        String publicTitle,
        String publicDescription,
        PublicProjectStatus publicStatusOverride,
        int displayOrder,
        Instant publishedAt
    ) {}

    public record TimelineCurationItem(
        String id,
        PublicTimelineEventType eventType,
        Instant eventDate,
        String title,
        String description,
        String sourceLabel,
        boolean published
    ) {}

    public record MediaCurationItem(
        String id,
        String publicMediaCode,
        PublicMediaType mediaType,
        PublicMediaApprovalStatus approvalStatus,
        String title,
        String caption,
        String sourceLabel,
        String disclosureText,
        boolean demonstration,
        Instant capturedAt,
        Instant publishedAt,
        String publicContentUrl
    ) {}

    public record EvidenceCandidateItem(
        String evidenceId,
        String evidenceCode,
        String category,
        String description,
        Instant captureTimestamp,
        String reviewStatus
    ) {}
}
