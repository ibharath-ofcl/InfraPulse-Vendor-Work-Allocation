package com.infrapulse.modules.publicvision.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.evidence.entity.WorkEvidence;
import com.infrapulse.modules.evidence.repository.WorkEvidenceRepository;
import com.infrapulse.modules.evidence.storage.EvidenceStorageService;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectManagerAssignmentRepository;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.publicvision.dto.admin.*;
import com.infrapulse.modules.publicvision.entity.ProjectMediaAsset;
import com.infrapulse.modules.publicvision.entity.PublicMilestoneDisclosure;
import com.infrapulse.modules.publicvision.entity.PublicProjectProfile;
import com.infrapulse.modules.publicvision.entity.PublicProjectTimelineEvent;
import com.infrapulse.modules.publicvision.enums.*;
import com.infrapulse.modules.publicvision.repository.ProjectMediaAssetRepository;
import com.infrapulse.modules.publicvision.repository.PublicMilestoneDisclosureRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectProfileRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectTimelineEventRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.time.Year;
import java.util.*;

@Service
public class PublicPublicationAdminService {

    private static final long MAX_MEDIA_BYTES = 8L * 1024L * 1024L;
    private static final Set<String> ALLOWED_IMAGE_MIME_TYPES = Set.of(
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp"
    );

    private final PublicProjectProfileRepository profileRepository;
    private final PublicMilestoneDisclosureRepository milestoneDisclosureRepository;
    private final PublicProjectTimelineEventRepository timelineRepository;
    private final ProjectMediaAssetRepository mediaRepository;
    private final ProjectRepository projectRepository;
    private final ProjectManagerAssignmentRepository pmAssignmentRepository;
    private final ProjectMilestoneRepository projectMilestoneRepository;
    private final WorkEvidenceRepository evidenceRepository;
    private final EvidenceStorageService evidenceStorageService;
    private final AuditService auditService;

    public PublicPublicationAdminService(
        PublicProjectProfileRepository profileRepository,
        PublicMilestoneDisclosureRepository milestoneDisclosureRepository,
        PublicProjectTimelineEventRepository timelineRepository,
        ProjectMediaAssetRepository mediaRepository,
        ProjectRepository projectRepository,
        ProjectManagerAssignmentRepository pmAssignmentRepository,
        ProjectMilestoneRepository projectMilestoneRepository,
        WorkEvidenceRepository evidenceRepository,
        EvidenceStorageService evidenceStorageService,
        AuditService auditService
    ) {
        this.profileRepository = profileRepository;
        this.milestoneDisclosureRepository = milestoneDisclosureRepository;
        this.timelineRepository = timelineRepository;
        this.mediaRepository = mediaRepository;
        this.projectRepository = projectRepository;
        this.pmAssignmentRepository = pmAssignmentRepository;
        this.projectMilestoneRepository = projectMilestoneRepository;
        this.evidenceRepository = evidenceRepository;
        this.evidenceStorageService = evidenceStorageService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PublicPublicationConfigResponse getPublicationConfig(String projectIdOrCode, User actor) {
        Project project = resolveProject(projectIdOrCode);
        requireAuthorizedPublisher(project, actor);

        Optional<PublicProjectProfile> existingOpt = profileRepository.findByProjectId(project.getId());
        if (existingOpt.isEmpty()) {
            return buildUninitializedConfig(project);
        }
        return toConfigDto(existingOpt.get(), project);
    }

    @Transactional
    public PublicPublicationConfigResponse upsertProfile(
        String projectIdOrCode,
        UpsertPublicProfileRequest req,
        User actor
    ) {
        Project project = resolveProject(projectIdOrCode);
        requireAuthorizedPublisher(project, actor);

        PublicProjectProfile profile = profileRepository.findByProjectId(project.getId())
            .orElseGet(() -> createNewProfileShell(project));

        profile.setPublicTitle(req.publicTitle().trim());
        profile.setPublicSummary(req.publicSummary().trim());
        profile.setPublicAuthority(req.publicAuthority() != null ? req.publicAuthority().trim() : project.getClientName());
        profile.setCityLocality(req.cityLocality().trim());
        profile.setPublicCategory(req.publicCategory().trim());
        profile.setPublicStatusOverride(req.publicStatusOverride());
        if (req.featured() != null) {
            profile.setFeatured(req.featured());
        }
        profile.setFeaturedRank(req.featuredRank());
        if (req.showBudget() != null) {
            profile.setShowBudget(req.showBudget());
        }
        profile.setProgressDisclosureNote(req.progressDisclosureNote() != null ? req.progressDisclosureNote().trim() : null);
        if (req.heroMediaCode() != null && !req.heroMediaCode().isBlank()) {
            profile.setHeroMediaCode(req.heroMediaCode().trim());
        }
        profile.setLastVerifiedAt(Instant.now());

        PublicProjectProfile saved = profileRepository.save(profile);
        auditService.logEvent(
            actor,
            "PUBLIC_VISION_PROFILE_SAVED",
            "PUBLIC_PROJECT_PROFILE",
            saved.getId(),
            "Saved Public Vision draft metadata for project " + project.getProjectCode() + " (" + saved.getPublicCode() + ")",
            "Admin/PM public portal curation"
        );
        return toConfigDto(saved, project);
    }

    @Transactional
    public PublicPublicationConfigResponse transitionPublicationStatus(
        String projectIdOrCode,
        PublicationTransitionRequest req,
        User actor
    ) {
        Project project = resolveProject(projectIdOrCode);
        requireAuthorizedPublisher(project, actor);

        PublicProjectProfile profile = profileRepository.findByProjectId(project.getId())
            .orElseThrow(() -> new BadRequestException("Save a Public Vision draft profile before changing publication state"));

        PublicPublicationStatus current = profile.getPublicationStatus();
        PublicPublicationStatus target = req.targetStatus();
        if (current == target) {
            throw new BadRequestException("Publication profile is already in status " + target);
        }

        validatePublicationTransition(profile, current, target);

        Instant now = Instant.now();
        profile.setPublicationStatus(target);
        if (target == PublicPublicationStatus.PENDING_REVIEW) {
            profile.setSubmittedBy(actor);
            profile.setSubmittedAt(now);
            profile.setRejectionReason(null);
        } else if (target == PublicPublicationStatus.APPROVED) {
            profile.setApprovedBy(actor);
            profile.setApprovedAt(now);
            profile.setRejectionReason(null);
        } else if (target == PublicPublicationStatus.PUBLISHED) {
            if (profile.getApprovedAt() == null) {
                profile.setApprovedBy(actor);
                profile.setApprovedAt(now);
            }
            profile.setPublishedAt(now);
            profile.setLastVerifiedAt(now);
            profile.setRejectionReason(null);
        } else if (target == PublicPublicationStatus.DRAFT) {
            profile.setRejectionReason(req.reason());
        }

        PublicProjectProfile saved = profileRepository.save(profile);
        auditService.logEvent(
            actor,
            "PUBLIC_VISION_STATUS_" + target.name(),
            "PUBLIC_PROJECT_PROFILE",
            saved.getId(),
            "Transitioned " + saved.getPublicCode() + " from " + current + " to " + target,
            req.reason() != null && !req.reason().isBlank() ? req.reason() : "Authorized publication workflow transition"
        );

        return toConfigDto(saved, project);
    }

    @Transactional
    public PublicPublicationConfigResponse curateMilestone(
        String projectIdOrCode,
        String milestoneId,
        CurateMilestoneDisclosureRequest req,
        User actor
    ) {
        Project project = resolveProject(projectIdOrCode);
        requireAuthorizedPublisher(project, actor);

        PublicProjectProfile profile = profileRepository.findByProjectId(project.getId())
            .orElseGet(() -> profileRepository.save(createNewProfileShell(project)));

        ProjectMilestone milestone = projectMilestoneRepository.findById(milestoneId)
            .orElseThrow(() -> new ResourceNotFoundException("Milestone not found"));

        if (!milestone.getProject().getId().equals(project.getId())) {
            throw new AccessDeniedException("Milestone does not belong to the specified project");
        }

        PublicMilestoneDisclosure disclosure = milestoneDisclosureRepository
            .findByPublicProfileIdAndMilestoneId(profile.getId(), milestone.getId())
            .orElseGet(() -> {
                PublicMilestoneDisclosure d = new PublicMilestoneDisclosure();
                d.setPublicProfile(profile);
                d.setMilestone(milestone);
                d.setDisplayOrder(milestone.getSequenceNumber());
                return d;
            });

        disclosure.setPublicTitle(req.publicTitle() != null ? req.publicTitle().trim() : null);
        disclosure.setPublicDescription(req.publicDescription() != null ? req.publicDescription().trim() : null);
        disclosure.setPublicStatusOverride(req.publicStatusOverride());
        if (req.displayOrder() != null) {
            disclosure.setDisplayOrder(req.displayOrder());
        }
        boolean publish = Boolean.TRUE.equals(req.published());
        disclosure.setPublished(publish);
        if (publish && disclosure.getPublishedAt() == null) {
            disclosure.setPublishedAt(Instant.now());
        } else if (!publish) {
            disclosure.setPublishedAt(null);
        }
        disclosure.setUpdatedBy(actor);
        milestoneDisclosureRepository.save(disclosure);

        profile.setLastVerifiedAt(Instant.now());
        profileRepository.save(profile);

        auditService.logEvent(
            actor,
            publish ? "PUBLIC_MILESTONE_PUBLISHED" : "PUBLIC_MILESTONE_HIDDEN",
            "PUBLIC_PROJECT_PROFILE",
            profile.getId(),
            (publish ? "Published " : "Hid ") + "milestone " + milestone.getMilestoneCode() + " in Public Vision",
            "Milestone public visibility update"
        );

        return toConfigDto(profile, project);
    }

    @Transactional
    public PublicPublicationConfigResponse addTimelineEvent(
        String projectIdOrCode,
        CreateTimelineEventRequest req,
        User actor
    ) {
        Project project = resolveProject(projectIdOrCode);
        requireAuthorizedPublisher(project, actor);

        PublicProjectProfile profile = profileRepository.findByProjectId(project.getId())
            .orElseGet(() -> profileRepository.save(createNewProfileShell(project)));

        PublicProjectTimelineEvent event = new PublicProjectTimelineEvent();
        event.setPublicProfile(profile);
        event.setEventType(req.eventType());
        event.setEventDate(req.eventDate() != null ? req.eventDate() : Instant.now());
        event.setTitle(req.title().trim());
        event.setDescription(req.description() != null ? req.description().trim() : null);
        event.setSourceLabel(req.sourceLabel() != null && !req.sourceLabel().isBlank()
            ? req.sourceLabel().trim()
            : "Verified Public Works Record");
        event.setPublished(req.published() == null || req.published());
        event.setCreatedBy(actor);
        timelineRepository.save(event);

        profile.setLastVerifiedAt(Instant.now());
        profileRepository.save(profile);

        auditService.logEvent(
            actor,
            "PUBLIC_TIMELINE_EVENT_ADDED",
            "PUBLIC_PROJECT_PROFILE",
            profile.getId(),
            "Added public timeline event '" + event.getTitle() + "' to " + profile.getPublicCode(),
            "Public timeline curation"
        );

        return toConfigDto(profile, project);
    }

    @Transactional
    public PublicPublicationConfigResponse toggleTimelineEventVisibility(
        String eventId,
        boolean published,
        User actor
    ) {
        PublicProjectTimelineEvent event = timelineRepository.findById(eventId)
            .orElseThrow(() -> new ResourceNotFoundException("Public timeline event not found"));
        Project project = event.getPublicProfile().getProject();
        requireAuthorizedPublisher(project, actor);

        event.setPublished(published);
        timelineRepository.save(event);

        auditService.logEvent(
            actor,
            "PUBLIC_TIMELINE_EVENT_VISIBILITY",
            "PUBLIC_PROJECT_PROFILE",
            event.getPublicProfile().getId(),
            (published ? "Published " : "Hid ") + "timeline event " + event.getTitle(),
            "Timeline visibility update"
        );
        return toConfigDto(event.getPublicProfile(), project);
    }

    @Transactional
    public PublicPublicationConfigResponse promoteEvidenceToPublicMedia(
        String projectIdOrCode,
        String evidenceId,
        String customTitle,
        String customCaption,
        User actor
    ) {
        Project project = resolveProject(projectIdOrCode);
        requireAuthorizedPublisher(project, actor);

        PublicProjectProfile profile = profileRepository.findByProjectId(project.getId())
            .orElseGet(() -> profileRepository.save(createNewProfileShell(project)));

        WorkEvidence evidence = evidenceRepository.findByIdAndIsDeletedFalse(evidenceId)
            .orElseThrow(() -> new ResourceNotFoundException("Site evidence record not found"));

        if (evidence.getProject() == null || !evidence.getProject().getId().equals(project.getId())) {
            throw new AccessDeniedException("Evidence record does not belong to the specified project");
        }

        ProjectMediaAsset asset = new ProjectMediaAsset();
        asset.setPublicMediaCode(nextMediaCode());
        asset.setPublicProfile(profile);
        asset.setWorkEvidence(evidence);
        asset.setStorageKey(evidence.getStorageKey());
        asset.setMediaType(PublicMediaType.ACTUAL_SITE_PHOTO);
        asset.setApprovalStatus(PublicMediaApprovalStatus.PENDING_REVIEW);
        asset.setTitle(hasText(customTitle) ? customTitle.trim() : "Site Photograph — " + evidence.getEvidenceCode());
        asset.setCaption(hasText(customCaption) ? customCaption.trim() : evidence.getDescription());
        asset.setSourceLabel("Actual site photograph");
        asset.setDisclosureText("Actual site photograph captured on site and submitted for public transparency review.");
        asset.setDemonstration(false);
        asset.setCapturedAt(evidence.getCaptureTimestamp());
        asset.setMimeType(hasText(evidence.getMimeType()) ? evidence.getMimeType() : "image/jpeg");
        asset.setFileSizeBytes(evidence.getFileSize());
        asset.setCreatedBy(actor);
        mediaRepository.save(asset);

        auditService.logEvent(
            actor,
            "PUBLIC_MEDIA_EVIDENCE_PROMOTED",
            "PROJECT_MEDIA_ASSET",
            asset.getId(),
            "Submitted field evidence " + evidence.getEvidenceCode() + " as " + asset.getPublicMediaCode(),
            "Site photography curation"
        );
        return toConfigDto(profile, project);
    }

    @Transactional
    public PublicPublicationConfigResponse uploadPublicMedia(
        String projectIdOrCode,
        MultipartFile file,
        PublicMediaType mediaType,
        String title,
        String caption,
        User actor
    ) throws IOException {
        Project project = resolveProject(projectIdOrCode);
        requireAuthorizedPublisher(project, actor);

        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Media image file cannot be empty");
        }
        if (file.getSize() > MAX_MEDIA_BYTES) {
            throw new BadRequestException("Uploaded image exceeds the 8 MB safety limit");
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_IMAGE_MIME_TYPES.contains(contentType)) {
            throw new BadRequestException("Only PNG, JPEG, and WEBP image files are permitted in Module 1 media upload");
        }
        if (mediaType == PublicMediaType.APPROVED_3D_MODEL) {
            throw new BadRequestException("Interactive 3D model onboarding is scheduled for Module 3");
        }

        PublicProjectProfile profile = profileRepository.findByProjectId(project.getId())
            .orElseGet(() -> profileRepository.save(createNewProfileShell(project)));

        EvidenceStorageService.StoredFileResult stored = evidenceStorageService.store(
            file,
            "public-vision-" + project.getId()
        );

        ProjectMediaAsset asset = new ProjectMediaAsset();
        asset.setPublicMediaCode(nextMediaCode());
        asset.setPublicProfile(profile);
        asset.setStorageKey(stored.storageKey());
        asset.setMediaType(mediaType);
        asset.setApprovalStatus(PublicMediaApprovalStatus.PENDING_REVIEW);
        asset.setTitle(hasText(title) ? title.trim() : "Public Project Visual");
        asset.setCaption(hasText(caption) ? caption.trim() : null);
        asset.setSourceLabel(defaultSourceLabel(mediaType));
        asset.setDisclosureText(defaultDisclosureText(mediaType));
        asset.setDemonstration(mediaType == PublicMediaType.AI_GENERATED_VISUALIZATION
            || mediaType == PublicMediaType.ILLUSTRATIVE_DIAGRAM);
        asset.setMimeType(stored.mimeType());
        asset.setFileSizeBytes(stored.fileSize());
        asset.setCreatedBy(actor);
        mediaRepository.save(asset);

        auditService.logEvent(
            actor,
            "PUBLIC_MEDIA_UPLOADED",
            "PROJECT_MEDIA_ASSET",
            asset.getId(),
            "Uploaded " + mediaType.name() + " asset " + asset.getPublicMediaCode() + " for review",
            "Public Vision media curation"
        );
        return toConfigDto(profile, project);
    }

    @Transactional
    public PublicPublicationConfigResponse transitionMediaStatus(
        String mediaId,
        MediaTransitionRequest req,
        User actor
    ) {
        ProjectMediaAsset asset = mediaRepository.findById(mediaId)
            .orElseThrow(() -> new ResourceNotFoundException("Public media asset not found"));
        Project project = asset.getPublicProfile().getProject();
        requireAuthorizedPublisher(project, actor);

        PublicMediaApprovalStatus target = req.targetStatus();
        Instant now = Instant.now();

        if (target == PublicMediaApprovalStatus.REJECTED && !hasText(req.reason())) {
            throw new BadRequestException("A documented reason is required when rejecting a public media asset");
        }

        asset.setApprovalStatus(target);
        if (target == PublicMediaApprovalStatus.APPROVED) {
            asset.setApprovedBy(actor);
            asset.setApprovedAt(now);
            asset.setRejectionReason(null);
        } else if (target == PublicMediaApprovalStatus.PUBLISHED) {
            if (asset.getApprovedAt() == null) {
                asset.setApprovedBy(actor);
                asset.setApprovedAt(now);
            }
            asset.setPublishedAt(now);
            asset.setRejectionReason(null);
            PublicProjectProfile profile = asset.getPublicProfile();
            if (!hasText(profile.getHeroMediaCode())) {
                profile.setHeroMediaCode(asset.getPublicMediaCode());
                profileRepository.save(profile);
            }
        } else if (target == PublicMediaApprovalStatus.REJECTED) {
            asset.setRejectionReason(req.reason());
        }
        mediaRepository.save(asset);

        auditService.logEvent(
            actor,
            "PUBLIC_MEDIA_STATUS_" + target.name(),
            "PROJECT_MEDIA_ASSET",
            asset.getId(),
            "Updated media asset " + asset.getPublicMediaCode() + " to " + target,
            hasText(req.reason()) ? req.reason() : "Authorized media moderation decision"
        );

        return toConfigDto(asset.getPublicProfile(), project);
    }

    private void validatePublicationTransition(
        PublicProjectProfile profile,
        PublicPublicationStatus current,
        PublicPublicationStatus target
    ) {
        if (current == PublicPublicationStatus.ARCHIVED && target != PublicPublicationStatus.DRAFT) {
            throw new BadRequestException("Archived public profiles can only be restored to DRAFT");
        }
        if (target == PublicPublicationStatus.PUBLISHED || target == PublicPublicationStatus.PENDING_REVIEW) {
            if (!hasText(profile.getPublicTitle()) || !hasText(profile.getPublicSummary()) || !hasText(profile.getCityLocality())) {
                throw new BadRequestException("Public title, summary, and city/locality are required before review or publication");
            }
        }
        if (target == PublicPublicationStatus.PUBLISHED) {
            if (current != PublicPublicationStatus.APPROVED
                && current != PublicPublicationStatus.UNPUBLISHED
                && current != PublicPublicationStatus.PENDING_REVIEW) {
                throw new BadRequestException("Project profile must pass review or approval before public publication (current: " + current + ")");
            }
        }
    }

    private PublicProjectProfile createNewProfileShell(Project project) {
        PublicProjectProfile p = new PublicProjectProfile();
        p.setProject(project);
        p.setPublicCode(nextPublicCode());
        p.setPublicationStatus(PublicPublicationStatus.DRAFT);
        p.setPublicTitle(project.getProjectName());
        p.setPublicSummary(project.getDescription());
        p.setPublicAuthority(project.getClientName());
        p.setCityLocality(project.getDistrict() != null ? project.getDistrict() : project.getRegion());
        p.setPublicCategory(formatCategory(project));
        p.setProgressDisclosureNote("Derived strictly from published project milestones and verified site inspections.");
        return p;
    }

    private String formatCategory(Project project) {
        return project.getProjectType() != null ? project.getProjectType().name() : "INFRASTRUCTURE";
    }

    private String nextPublicCode() {
        Long seq = profileRepository.getNextPublicProjectSequence();
        return String.format("INF-PUB-%d-%06d", Year.now().getValue(), seq != null ? seq : 1001L);
    }

    private String nextMediaCode() {
        Long seq = mediaRepository.getNextPublicMediaSequence();
        return String.format("INF-MED-%d-%06d", Year.now().getValue(), seq != null ? seq : 1001L);
    }

    private Project resolveProject(String idOrCode) {
        return projectRepository.findById(idOrCode)
            .orElseGet(() -> projectRepository.findByProjectCode(idOrCode)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found")));
    }

    private void requireAuthorizedPublisher(Project project, User actor) {
        if (actor == null || actor.getRole() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        if (actor.getRole() == UserRole.PLATFORM_ADMIN) {
            return;
        }
        if (actor.getRole() == UserRole.PROJECT_MANAGER) {
            boolean directPm = project.getProjectManager() != null
                && project.getProjectManager().getId().equals(actor.getId());
            boolean assignedPm = pmAssignmentRepository.findFirstByProjectIdAndActiveTrue(project.getId())
                .map(a -> a.getManager() != null && a.getManager().getId().equals(actor.getId()))
                .orElse(false);
            if (directPm || assignedPm) {
                return;
            }
            throw new AccessDeniedException("Project Managers may only curate Public Vision disclosures for projects assigned to them");
        }
        throw new AccessDeniedException("Only Administrators and assigned Project Managers may curate public project disclosures");
    }

    private PublicPublicationConfigResponse buildUninitializedConfig(Project project) {
        List<ProjectMilestone> milestones = projectMilestoneRepository.findByProjectIdOrderBySequenceNumberAsc(project.getId());
        List<PublicPublicationConfigResponse.MilestoneCurationItem> mItems = milestones.stream()
            .map(m -> new PublicPublicationConfigResponse.MilestoneCurationItem(
                m.getId(),
                m.getMilestoneCode(),
                m.getSequenceNumber(),
                m.getName(),
                m.getStatus(),
                m.getPlannedEndDate(),
                false,
                m.getName(),
                m.getDescription(),
                null,
                m.getSequenceNumber(),
                null
            ))
            .toList();

        List<PublicPublicationConfigResponse.EvidenceCandidateItem> candidates = loadEvidenceCandidates(project.getId());

        return new PublicPublicationConfigResponse(
            null,
            project.getId(),
            project.getProjectCode(),
            null,
            PublicPublicationStatus.DRAFT,
            project.getProjectName(),
            project.getDescription(),
            project.getClientName(),
            project.getDistrict() != null ? project.getDistrict() : project.getRegion(),
            formatCategory(project),
            null,
            null,
            false,
            null,
            false,
            false,
            "Derived strictly from published project milestones and verified site inspections.",
            null,
            null,
            null,
            null,
            null,
            null,
            mItems,
            List.of(),
            List.of(),
            candidates
        );
    }

    private PublicPublicationConfigResponse toConfigDto(PublicProjectProfile profile, Project project) {
        List<ProjectMilestone> milestones = projectMilestoneRepository.findByProjectIdOrderBySequenceNumberAsc(project.getId());
        Map<String, PublicMilestoneDisclosure> disclosureMap = new HashMap<>();
        for (PublicMilestoneDisclosure d : milestoneDisclosureRepository
            .findByPublicProfileIdOrderByDisplayOrderAscCreatedAtAsc(profile.getId())) {
            disclosureMap.put(d.getMilestone().getId(), d);
        }

        List<PublicPublicationConfigResponse.MilestoneCurationItem> mItems = milestones.stream()
            .map(m -> {
                PublicMilestoneDisclosure d = disclosureMap.get(m.getId());
                return new PublicPublicationConfigResponse.MilestoneCurationItem(
                    m.getId(),
                    m.getMilestoneCode(),
                    m.getSequenceNumber(),
                    m.getName(),
                    m.getStatus(),
                    m.getPlannedEndDate(),
                    d != null && d.isPublished(),
                    d != null && hasText(d.getPublicTitle()) ? d.getPublicTitle() : m.getName(),
                    d != null && hasText(d.getPublicDescription()) ? d.getPublicDescription() : m.getDescription(),
                    d != null ? d.getPublicStatusOverride() : null,
                    d != null ? d.getDisplayOrder() : m.getSequenceNumber(),
                    d != null ? d.getPublishedAt() : null
                );
            })
            .toList();

        List<PublicPublicationConfigResponse.TimelineCurationItem> timelineItems = timelineRepository
            .findByPublicProfileIdOrderByEventDateAscCreatedAtAsc(profile.getId())
            .stream()
            .map(e -> new PublicPublicationConfigResponse.TimelineCurationItem(
                e.getId(),
                e.getEventType(),
                e.getEventDate(),
                e.getTitle(),
                e.getDescription(),
                e.getSourceLabel(),
                e.isPublished()
            ))
            .toList();

        List<PublicPublicationConfigResponse.MediaCurationItem> mediaItems = mediaRepository
            .findByPublicProfileIdOrderByDisplayOrderAscCreatedAtDesc(profile.getId())
            .stream()
            .map(a -> new PublicPublicationConfigResponse.MediaCurationItem(
                a.getId(),
                a.getPublicMediaCode(),
                a.getMediaType(),
                a.getApprovalStatus(),
                a.getTitle(),
                a.getCaption(),
                a.getSourceLabel(),
                a.getDisclosureText(),
                a.isDemonstration(),
                a.getCapturedAt(),
                a.getPublishedAt(),
                a.getApprovalStatus() == PublicMediaApprovalStatus.PUBLISHED
                    ? "/api/public/v1/media/" + a.getPublicMediaCode() + "/content"
                    : null
            ))
            .toList();

        return new PublicPublicationConfigResponse(
            profile.getId(),
            project.getId(),
            project.getProjectCode(),
            profile.getPublicCode(),
            profile.getPublicationStatus(),
            profile.getPublicTitle(),
            profile.getPublicSummary(),
            profile.getPublicAuthority(),
            profile.getCityLocality(),
            profile.getPublicCategory(),
            profile.getPublicStatusOverride(),
            PublicVisionStatusMapper.resolveProjectStatus(profile),
            profile.isFeatured(),
            profile.getFeaturedRank(),
            profile.isDemonstration(),
            profile.isShowBudget(),
            profile.getProgressDisclosureNote(),
            profile.getHeroMediaCode(),
            profile.getSubmittedAt(),
            profile.getApprovedAt(),
            profile.getPublishedAt(),
            profile.getLastVerifiedAt(),
            profile.getRejectionReason(),
            mItems,
            timelineItems,
            mediaItems,
            loadEvidenceCandidates(project.getId())
        );
    }

    private List<PublicPublicationConfigResponse.EvidenceCandidateItem> loadEvidenceCandidates(String projectId) {
        return evidenceRepository
            .findByProjectIdAndIsDeletedFalseOrderByUploadedAtDesc(projectId, PageRequest.of(0, 20))
            .getContent()
            .stream()
            .map(e -> new PublicPublicationConfigResponse.EvidenceCandidateItem(
                e.getId(),
                e.getEvidenceCode(),
                e.getEvidenceCategory() != null ? e.getEvidenceCategory().name() : "SITE_PHOTO",
                e.getDescription(),
                e.getCaptureTimestamp(),
                e.getReviewStatus() != null ? e.getReviewStatus().name() : "PENDING"
            ))
            .toList();
    }

    private String defaultSourceLabel(PublicMediaType mediaType) {
        return switch (mediaType) {
            case ACTUAL_SITE_PHOTO -> "Actual site photograph";
            case AI_GENERATED_VISUALIZATION -> "AI-generated illustrative visualization — not actual construction evidence.";
            case APPROVED_ENGINEERING_RENDER -> "Approved engineering visualization.";
            case APPROVED_3D_MODEL -> "Approved 3D engineering model.";
            case ILLUSTRATIVE_DIAGRAM -> "Illustrative infrastructure concept diagram";
        };
    }

    private String defaultDisclosureText(PublicMediaType mediaType) {
        return switch (mediaType) {
            case ACTUAL_SITE_PHOTO -> "Actual site photograph reviewed by authorized project personnel.";
            case AI_GENERATED_VISUALIZATION -> "AI-generated illustrative visualization — not actual construction evidence.";
            case APPROVED_ENGINEERING_RENDER -> "Approved engineering visualization prepared for public communication.";
            case APPROVED_3D_MODEL -> "Approved 3D engineering asset.";
            case ILLUSTRATIVE_DIAGRAM -> "Illustrative infrastructure concept diagram — not a field progress photograph.";
        };
    }

    private boolean hasText(String s) {
        return s != null && !s.isBlank();
    }
}
