package com.infrapulse.modules.publicvision.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.evidence.storage.EvidenceStorageService;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.humanreview.entity.HumanInspectionReview;
import com.infrapulse.modules.humanreview.model.ReviewStatus;
import com.infrapulse.modules.humanreview.repository.HumanInspectionReviewRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.publicvision.dto.*;
import com.infrapulse.modules.publicvision.entity.ProjectMediaAsset;
import com.infrapulse.modules.publicvision.entity.PublicMilestoneDisclosure;
import com.infrapulse.modules.publicvision.entity.PublicProjectProfile;
import com.infrapulse.modules.publicvision.entity.PublicProjectTimelineEvent;
import com.infrapulse.modules.publicvision.enums.PublicMediaApprovalStatus;
import com.infrapulse.modules.publicvision.enums.PublicMediaType;
import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;
import com.infrapulse.modules.publicvision.enums.PublicPublicationStatus;
import com.infrapulse.modules.publicvision.repository.ProjectMediaAssetRepository;
import com.infrapulse.modules.publicvision.repository.PublicMilestoneDisclosureRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectProfileRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectTimelineEventRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class PublicVisionPortalService {

    private static final Pattern SAFE_CODE_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{3,64}$");
    private static final String CLASSPATH_DEMO_PREFIX = "classpath:demo-media/public-vision/";
    private static final Pattern SAFE_DEMO_FILENAME = Pattern.compile("^[a-zA-Z0-9._-]+$");

    private final PublicProjectProfileRepository profileRepository;
    private final PublicMilestoneDisclosureRepository milestoneDisclosureRepository;
    private final PublicProjectTimelineEventRepository timelineRepository;
    private final ProjectMediaAssetRepository mediaRepository;
    private final WorkZoneRepository workZoneRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final HumanInspectionReviewRepository inspectionReviewRepository;
    private final EvidenceStorageService evidenceStorageService;

    public PublicVisionPortalService(
        PublicProjectProfileRepository profileRepository,
        PublicMilestoneDisclosureRepository milestoneDisclosureRepository,
        PublicProjectTimelineEventRepository timelineRepository,
        ProjectMediaAssetRepository mediaRepository,
        WorkZoneRepository workZoneRepository,
        WorkAssignmentRepository workAssignmentRepository,
        HumanInspectionReviewRepository inspectionReviewRepository,
        EvidenceStorageService evidenceStorageService
    ) {
        this.profileRepository = profileRepository;
        this.milestoneDisclosureRepository = milestoneDisclosureRepository;
        this.timelineRepository = timelineRepository;
        this.mediaRepository = mediaRepository;
        this.workZoneRepository = workZoneRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.inspectionReviewRepository = inspectionReviewRepository;
        this.evidenceStorageService = evidenceStorageService;
    }

    @Transactional(readOnly = true)
    public PublicOverviewResponse getOverview() {
        List<PublicProjectProfile> published = profileRepository
            .findByPublicationStatusOrderByFeaturedRankAscUpdatedAtDesc(PublicPublicationStatus.PUBLISHED);

        List<PublicProjectCardResponse> allCards = published.stream()
            .map(this::toCardDto)
            .toList();

        long ongoingCount = allCards.stream()
            .filter(c -> c.status() != PublicProjectStatus.COMPLETED)
            .count();
        long completedCount = allCards.stream()
            .filter(c -> c.status() == PublicProjectStatus.COMPLETED)
            .count();

        long publishedZonesCount = 0L;
        List<PublicMapZoneResponse> previewZones = new ArrayList<>();
        Set<String> categories = new TreeSet<>();
        Set<String> cities = new TreeSet<>();
        Instant maxVerified = null;

        for (PublicProjectProfile profile : published) {
            if (profile.getPublicCategory() != null && !profile.getPublicCategory().isBlank()) {
                categories.add(profile.getPublicCategory());
            }
            if (profile.getCityLocality() != null && !profile.getCityLocality().isBlank()) {
                cities.add(profile.getCityLocality());
            }
            Instant candidateTime = profile.getLastVerifiedAt() != null
                ? profile.getLastVerifiedAt()
                : profile.getPublishedAt();
            if (candidateTime != null && (maxVerified == null || candidateTime.isAfter(maxVerified))) {
                maxVerified = candidateTime;
            }
            List<WorkZone> zones = workZoneRepository.findByProjectId(profile.getProject().getId());
            publishedZonesCount += zones.size();
            for (WorkZone z : zones) {
                if (z.getCenterLatitude() != null && z.getCenterLongitude() != null && previewZones.size() < 40) {
                    previewZones.add(toMapZoneDto(z, profile));
                }
            }
        }

        long verifiedMilestones = computeTotalVerifiedMilestones(published);

        List<PublicProjectCardResponse> featuredCards = allCards.stream()
            .filter(PublicProjectCardResponse::featured)
            .limit(3)
            .toList();
        if (featuredCards.isEmpty()) {
            featuredCards = allCards.stream().limit(3).toList();
        }

        List<PublicProjectCardResponse> ongoingCards = allCards.stream()
            .filter(c -> c.status() != PublicProjectStatus.COMPLETED)
            .limit(24)
            .toList();

        List<PublicProjectCardResponse> completedCards = allCards.stream()
            .filter(c -> c.status() == PublicProjectStatus.COMPLETED)
            .limit(12)
            .toList();

        // Pick one lead approved non-3D visual per published project (up to 16) so every corridor is represented
        List<PublicMediaItemResponse> previewMedia = new ArrayList<>();
        for (PublicProjectProfile profile : published) {
            mediaRepository
                .findByPublicProfileIdAndApprovalStatusOrderByDisplayOrderAscCreatedAtDesc(
                    profile.getId(),
                    PublicMediaApprovalStatus.PUBLISHED
                )
                .stream()
                .filter(m -> m.getMediaType() != PublicMediaType.APPROVED_3D_MODEL)
                .findFirst()
                .map(this::toMediaDto)
                .ifPresent(previewMedia::add);
            if (previewMedia.size() >= 16) {
                break;
            }
        }

        boolean has3d = allCards.stream().anyMatch(PublicProjectCardResponse::hasApproved3dModel);

        PublicStatsResponse stats = new PublicStatsResponse(
            published.size(),
            ongoingCount,
            completedCount,
            publishedZonesCount,
            verifiedMilestones,
            maxVerified
        );

        return new PublicOverviewResponse(
            stats,
            featuredCards,
            ongoingCards,
            completedCards,
            previewZones,
            previewMedia,
            new ArrayList<>(categories),
            new ArrayList<>(cities),
            has3d
        );
    }

    private long computeTotalVerifiedMilestones(List<PublicProjectProfile> publishedProfiles) {
        long count = 0L;
        for (PublicProjectProfile profile : publishedProfiles) {
            List<PublicMilestoneDisclosure> disclosures = milestoneDisclosureRepository
                .findByPublicProfileIdAndPublishedTrueOrderByDisplayOrderAscCreatedAtAsc(profile.getId());
            for (PublicMilestoneDisclosure d : disclosures) {
                PublicProjectStatus resolved = PublicVisionStatusMapper.resolveMilestoneStatus(d);
                if (resolved == PublicProjectStatus.COMPLETED || resolved == PublicProjectStatus.APPROVED) {
                    count++;
                }
            }
        }
        return count;
    }

    @Transactional(readOnly = true)
    public Page<PublicProjectCardResponse> listProjects(
        String search,
        String city,
        String pincode,
        String category,
        PublicProjectStatus status,
        String phase,
        String sortKey,
        int page,
        int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));

        Specification<PublicProjectProfile> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("publicationStatus"), PublicPublicationStatus.PUBLISHED));

            Join<PublicProjectProfile, Project> projectJoin = root.join("project");

            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                    cb.like(cb.lower(root.get("publicCode")), pattern),
                    cb.like(cb.lower(root.get("publicTitle")), pattern),
                    cb.like(cb.lower(root.get("publicSummary")), pattern),
                    cb.like(cb.lower(root.get("cityLocality")), pattern),
                    cb.like(cb.lower(projectJoin.get("primaryPincode")), pattern)
                ));
            }
            if (city != null && !city.isBlank()) {
                String cityPat = "%" + city.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                    cb.like(cb.lower(root.get("cityLocality")), cityPat),
                    cb.like(cb.lower(projectJoin.get("district")), cityPat),
                    cb.like(cb.lower(projectJoin.get("region")), cityPat)
                ));
            }
            if (pincode != null && !pincode.isBlank()) {
                predicates.add(cb.equal(projectJoin.get("primaryPincode"), pincode.trim()));
            }
            if (category != null && !category.isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("publicCategory")), category.trim().toLowerCase()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Sort sort = resolveSort(sortKey);
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);
        if (status == null && (phase == null || phase.isBlank())) {
            return profileRepository.findAll(spec, pageable).map(this::toCardDto);
        }

        List<PublicProjectProfile> matched = profileRepository.findAll(spec, sort);

        // Apply deterministic status / phase filtering using mapped public statuses
        List<PublicProjectCardResponse> cards = matched.stream()
            .map(this::toCardDto)
            .filter(card -> status == null || card.status() == status)
            .filter(card -> {
                if (phase == null || phase.isBlank()) return true;
                String upper = phase.trim().toUpperCase();
                if ("COMPLETED".equals(upper)) {
                    return card.status() == PublicProjectStatus.COMPLETED;
                }
                if ("ONGOING".equals(upper)) {
                    return card.status() != PublicProjectStatus.COMPLETED;
                }
                return true;
            })
            .toList();

        int fromIndex = Math.min(safePage * safeSize, cards.size());
        int toIndex = Math.min(fromIndex + safeSize, cards.size());
        List<PublicProjectCardResponse> slice = cards.subList(fromIndex, toIndex);
        return new PageImpl<>(slice, pageable, cards.size());
    }

    @Transactional(readOnly = true)
    public PublicProjectDetailResponse getProjectDetail(String publicId) {
        PublicProjectProfile profile = requirePublishedProfile(publicId);
        Project project = profile.getProject();
        PublicProgressResponse progress = computeProgress(profile);
        long workZonesCount = workZoneRepository.countByProjectId(project.getId());
        long publishedMediaCount = mediaRepository
            .findByPublicProfileIdAndApprovalStatusOrderByDisplayOrderAscCreatedAtDesc(
                profile.getId(),
                PublicMediaApprovalStatus.PUBLISHED
            )
            .stream()
            .filter(m -> m.getMediaType() != PublicMediaType.APPROVED_3D_MODEL)
            .count();

        boolean has3dModel = mediaRepository.existsByPublicProfileIdAndApprovalStatusAndMediaType(
            profile.getId(),
            PublicMediaApprovalStatus.PUBLISHED,
            PublicMediaType.APPROVED_3D_MODEL
        );

        BigDecimal publicBudget = profile.isShowBudget() ? project.getBudget() : null;
        Instant lastVerified = profile.getLastVerifiedAt() != null
            ? profile.getLastVerifiedAt()
            : profile.getPublishedAt();

        return new PublicProjectDetailResponse(
            profile.getPublicCode(),
            profile.getPublicTitle(),
            profile.getPublicSummary(),
            profile.getPublicCategory(),
            profile.getPublicAuthority(),
            profile.getCityLocality(),
            project.getDistrict(),
            project.getState(),
            project.getRegion(),
            project.getPrimaryPincode(),
            PublicVisionStatusMapper.resolveProjectStatus(profile),
            project.getStartDate(),
            project.getTargetEndDate(),
            project.getActualEndDate(),
            profile.getPublishedAt(),
            lastVerified,
            profile.isShowBudget() && publicBudget != null,
            publicBudget,
            profile.getProgressDisclosureNote(),
            profile.isFeatured(),
            profile.isDemonstration(),
            has3dModel,
            progress,
            workZonesCount,
            publishedMediaCount
        );
    }

    @Transactional(readOnly = true)
    public PublicProgressResponse getProjectProgress(String publicId) {
        PublicProjectProfile profile = requirePublishedProfile(publicId);
        return computeProgress(profile);
    }

    @Transactional(readOnly = true)
    public List<PublicMilestoneResponse> getProjectMilestones(String publicId) {
        PublicProjectProfile profile = requirePublishedProfile(publicId);
        return milestoneDisclosureRepository
            .findByPublicProfileIdAndPublishedTrueOrderByDisplayOrderAscCreatedAtAsc(profile.getId())
            .stream()
            .map(d -> {
                ProjectMilestone m = d.getMilestone();
                PublicProjectStatus resolved = PublicVisionStatusMapper.resolveMilestoneStatus(d);
                return new PublicMilestoneResponse(
                    m.getMilestoneCode(),
                    m.getSequenceNumber(),
                    hasText(d.getPublicTitle()) ? d.getPublicTitle() : m.getName(),
                    hasText(d.getPublicDescription()) ? d.getPublicDescription() : m.getDescription(),
                    m.getMilestoneType() != null ? m.getMilestoneType() : "GENERAL",
                    resolved,
                    m.getPlannedStartDate(),
                    m.getPlannedEndDate(),
                    m.getActualCompletionDate(),
                    PublicVisionStatusMapper.isMilestoneDelayed(m, resolved),
                    d.getPublishedAt()
                );
            })
            .toList();
    }

    @Transactional(readOnly = true)
    public List<PublicTimelineEventResponse> getProjectTimeline(String publicId) {
        PublicProjectProfile profile = requirePublishedProfile(publicId);
        return timelineRepository
            .findByPublicProfileIdAndPublishedTrueOrderByEventDateAscCreatedAtAsc(profile.getId())
            .stream()
            .map(e -> new PublicTimelineEventResponse(
                e.getId(),
                e.getEventType(),
                e.getEventDate(),
                e.getTitle(),
                e.getDescription(),
                e.getSourceLabel()
            ))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<PublicMediaItemResponse> getProjectMedia(String publicId, PublicMediaType mediaType) {
        PublicProjectProfile profile = requirePublishedProfile(publicId);
        List<ProjectMediaAsset> assets = mediaType == null
            ? mediaRepository.findByPublicProfileIdAndApprovalStatusOrderByDisplayOrderAscCreatedAtDesc(
                profile.getId(), PublicMediaApprovalStatus.PUBLISHED)
            : mediaRepository.findByPublicProfileIdAndApprovalStatusAndMediaTypeOrderByDisplayOrderAscCreatedAtDesc(
                profile.getId(), PublicMediaApprovalStatus.PUBLISHED, mediaType);

        return assets.stream()
            .filter(a -> a.getMediaType() != PublicMediaType.APPROVED_3D_MODEL)
            .map(this::toMediaDto)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<PublicModelSummaryResponse> getProjectModels(String publicId) {
        PublicProjectProfile profile = requirePublishedProfile(publicId);
        return mediaRepository
            .findByPublicProfileIdAndApprovalStatusAndMediaTypeOrderByDisplayOrderAscCreatedAtDesc(
                profile.getId(),
                PublicMediaApprovalStatus.PUBLISHED,
                PublicMediaType.APPROVED_3D_MODEL
            )
            .stream()
            .map(a -> new PublicModelSummaryResponse(
                a.getPublicMediaCode(),
                a.getTitle(),
                a.getCaption(),
                "APPROVED_ENGINEERING_MODEL",
                a.getSourceLabel(),
                a.getDisclosureText(),
                a.getMimeType(),
                a.getPublishedAt(),
                "/api/public/v1/media/" + a.getPublicMediaCode() + "/content"
            ))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<PublicMapZoneResponse> getProjectMapZones(String publicId) {
        PublicProjectProfile profile = requirePublishedProfile(publicId);
        return workZoneRepository.findByProjectId(profile.getProject().getId())
            .stream()
            .filter(z -> z.getCenterLatitude() != null && z.getCenterLongitude() != null)
            .map(z -> toMapZoneDto(z, profile))
            .toList();
    }

    @Transactional(readOnly = true)
    public MediaBinaryPayload loadPublishedMediaBinary(String publicMediaCode) throws IOException {
        validateSafeCode(publicMediaCode);
        ProjectMediaAsset asset = mediaRepository
            .findByPublicMediaCodeAndApprovalStatusAndPublicProfilePublicationStatus(
                publicMediaCode,
                PublicMediaApprovalStatus.PUBLISHED,
                PublicPublicationStatus.PUBLISHED
            )
            .orElseThrow(() -> new ResourceNotFoundException("Public media asset not found"));

        String storageKey = asset.getStorageKey();
        if (storageKey == null || storageKey.contains("..")) {
            throw new ResourceNotFoundException("Public media asset unavailable");
        }

        Resource resource;
        if (storageKey.startsWith(CLASSPATH_DEMO_PREFIX)) {
            String filename = storageKey.substring(CLASSPATH_DEMO_PREFIX.length());
            if (!SAFE_DEMO_FILENAME.matcher(filename).matches()) {
                throw new ResourceNotFoundException("Invalid demonstration media path");
            }
            ClassPathResource cp = new ClassPathResource("demo-media/public-vision/" + filename);
            if (!cp.exists()) {
                throw new ResourceNotFoundException("Demonstration media resource missing");
            }
            resource = cp;
        } else {
            resource = evidenceStorageService.retrieve(storageKey);
        }

        String mimeType = hasText(asset.getMimeType()) ? asset.getMimeType() : "image/jpeg";
        return new MediaBinaryPayload(resource, mimeType, asset.getPublicMediaCode());
    }

    public record MediaBinaryPayload(Resource resource, String mimeType, String publicMediaCode) {}

    private PublicProjectProfile requirePublishedProfile(String publicId) {
        validateSafeCode(publicId);
        return profileRepository
            .findByPublicCodeAndPublicationStatus(publicId.trim(), PublicPublicationStatus.PUBLISHED)
            .orElseThrow(() -> new ResourceNotFoundException("Published infrastructure project not found"));
    }

    private void validateSafeCode(String code) {
        if (code == null || !SAFE_CODE_PATTERN.matcher(code.trim()).matches()) {
            throw new BadRequestException("Invalid public identifier format");
        }
    }

    private Sort resolveSort(String sortKey) {
        if (sortKey == null || sortKey.isBlank()) {
            return Sort.by(Sort.Order.desc("publishedAt"), Sort.Order.desc("updatedAt"));
        }
        return switch (sortKey.trim().toLowerCase()) {
            case "started_desc" -> Sort.by(Sort.Order.desc("project.startDate"));
            case "completion_asc" -> Sort.by(Sort.Order.asc("project.targetEndDate"));
            case "name_asc" -> Sort.by(Sort.Order.asc("publicTitle"));
            case "updated_desc" -> Sort.by(Sort.Order.desc("lastVerifiedAt"), Sort.Order.desc("updatedAt"));
            default -> Sort.by(Sort.Order.desc("publishedAt"), Sort.Order.desc("updatedAt"));
        };
    }

    private PublicProgressResponse computeProgress(PublicProjectProfile profile) {
        Project project = profile.getProject();
        List<PublicMilestoneDisclosure> disclosures = milestoneDisclosureRepository
            .findByPublicProfileIdAndPublishedTrueOrderByDisplayOrderAscCreatedAtAsc(profile.getId());

        long total = disclosures.size();
        long completed = 0L;
        long inProgress = 0L;
        long upcoming = 0L;
        long delayed = 0L;

        for (PublicMilestoneDisclosure d : disclosures) {
            PublicProjectStatus st = PublicVisionStatusMapper.resolveMilestoneStatus(d);
            if (PublicVisionStatusMapper.isMilestoneDelayed(d.getMilestone(), st)) {
                delayed++;
            }
            switch (st) {
                case COMPLETED, APPROVED -> completed++;
                case IN_PROGRESS, AWAITING_INSPECTION, DELAYED -> inProgress++;
                default -> upcoming++;
            }
        }

        long totalZones = workZoneRepository.countByProjectId(project.getId());
        long completedZones = workZoneRepository.countByProjectIdAndStatus(project.getId(), ZoneStatus.COMPLETED);

        Double progressPct = null;
        boolean progressAvailable = false;
        String measurementBasis;

        if (total > 0) {
            progressPct = Math.round(((completed * 100.0) / total) * 10.0) / 10.0;
            progressAvailable = true;
            measurementBasis = completed + " of " + total + " published milestones verified";
        } else {
            List<WorkAssignment> activePackages = workAssignmentRepository.findByProjectId(project.getId())
                .stream()
                .filter(a -> a.getStatus() != AssignmentStatus.CANCELLED)
                .toList();

            if (!activePackages.isEmpty()) {
                long donePkgs = activePackages.stream()
                    .filter(a -> a.getStatus() == AssignmentStatus.COMPLETED)
                    .count();
                String currentActivity = activePackages.stream()
                    .filter(a -> a.getStatus() == AssignmentStatus.IN_PROGRESS
                        || a.getStatus() == AssignmentStatus.SUBMITTED_FOR_REVIEW)
                    .findFirst()
                    .map(a -> formatWorkTypeStage(a.getWorkType() != null ? a.getWorkType().name() : null))
                    .orElse(null);

                progressPct = Math.round(((donePkgs * 100.0) / activePackages.size()) * 10.0) / 10.0;
                progressAvailable = true;
                measurementBasis = donePkgs + " of " + activePackages.size() + " verified work packages completed"
                    + (currentActivity != null ? " — " + currentActivity : "");
            } else if (totalZones > 0 && PublicVisionStatusMapper.resolveProjectStatus(profile) == PublicProjectStatus.COMPLETED) {
                progressPct = 100.0;
                progressAvailable = true;
                measurementBasis = "Completed project verified across " + totalZones + " project work zones";
            } else {
                measurementBasis = "Awaiting work package execution";
            }
        }

        Instant lastInspectionAt = findLatestInspectionUpdate(project.getId());
        Instant lastPublishedAt = profile.getLastVerifiedAt() != null
            ? profile.getLastVerifiedAt()
            : profile.getPublishedAt();

        return new PublicProgressResponse(
            profile.getPublicCode(),
            PublicVisionStatusMapper.resolveProjectStatus(profile),
            progressPct,
            progressAvailable,
            measurementBasis,
            total,
            completed,
            inProgress,
            upcoming,
            delayed,
            totalZones,
            completedZones,
            lastInspectionAt,
            lastPublishedAt
        );
    }

    private Instant findLatestInspectionUpdate(String projectId) {
        List<WorkAssignment> assignments = workAssignmentRepository.findByProjectId(projectId);
        Instant latest = null;
        for (WorkAssignment assignment : assignments) {
            List<HumanInspectionReview> reviews = inspectionReviewRepository
                .findByAssignmentIdOrderByCreatedAtDesc(assignment.getId());
            for (HumanInspectionReview review : reviews) {
                if (review.getReviewStatus() != ReviewStatus.PENDING) {
                    Instant ts = review.getCompletedAt() != null ? review.getCompletedAt() : review.getUpdatedAt();
                    if (ts != null && (latest == null || ts.isAfter(latest))) {
                        latest = ts;
                    }
                }
            }
        }
        return latest;
    }

    private PublicProjectCardResponse toCardDto(PublicProjectProfile profile) {
        Project project = profile.getProject();
        PublicProgressResponse progress = computeProgress(profile);

        List<ProjectMediaAsset> publishedMedia = mediaRepository
            .findByPublicProfileIdAndApprovalStatusOrderByDisplayOrderAscCreatedAtDesc(
                profile.getId(),
                PublicMediaApprovalStatus.PUBLISHED
            );

        ProjectMediaAsset heroAsset = null;
        if (hasText(profile.getHeroMediaCode())) {
            heroAsset = publishedMedia.stream()
                .filter(m -> profile.getHeroMediaCode().equals(m.getPublicMediaCode()))
                .findFirst()
                .orElse(null);
        }
        if (heroAsset == null) {
            heroAsset = publishedMedia.stream()
                .filter(m -> m.getMediaType() != PublicMediaType.APPROVED_3D_MODEL)
                .findFirst()
                .orElse(null);
        }

        boolean has3d = publishedMedia.stream()
            .anyMatch(m -> m.getMediaType() == PublicMediaType.APPROVED_3D_MODEL);

        Instant lastVerified = profile.getLastVerifiedAt() != null
            ? profile.getLastVerifiedAt()
            : profile.getPublishedAt();

        return new PublicProjectCardResponse(
            profile.getPublicCode(),
            profile.getPublicTitle(),
            profile.getPublicSummary(),
            profile.getPublicCategory(),
            profile.getPublicAuthority(),
            profile.getCityLocality(),
            project.getState(),
            project.getPrimaryPincode(),
            PublicVisionStatusMapper.resolveProjectStatus(profile),
            project.getStartDate(),
            project.getTargetEndDate(),
            lastVerified,
            progress.overallProgressPercent(),
            progress.measurementBasis(),
            heroAsset != null ? "/api/public/v1/media/" + heroAsset.getPublicMediaCode() + "/content" : null,
            heroAsset != null ? heroAsset.getMediaType() : null,
            heroAsset != null ? heroAsset.getSourceLabel() : null,
            heroAsset != null ? heroAsset.getDisclosureText() : null,
            profile.isFeatured(),
            profile.isDemonstration(),
            has3d,
            progress.totalWorkZones(),
            progress.totalPublishedMilestones()
        );
    }

    private PublicMediaItemResponse toMediaDto(ProjectMediaAsset asset) {
        return new PublicMediaItemResponse(
            asset.getPublicMediaCode(),
            asset.getPublicProfile().getPublicCode(),
            asset.getPublicProfile().getPublicTitle(),
            asset.getMediaType(),
            asset.getTitle(),
            asset.getCaption(),
            asset.getSourceLabel(),
            asset.getDisclosureText(),
            asset.isDemonstration(),
            asset.getCapturedAt(),
            asset.getPublishedAt(),
            asset.getMimeType(),
            "/api/public/v1/media/" + asset.getPublicMediaCode() + "/content"
        );
    }

    private PublicMapZoneResponse toMapZoneDto(WorkZone z, PublicProjectProfile profile) {
        return new PublicMapZoneResponse(
            z.getZoneCode(),
            z.getZoneName(),
            profile.getPublicCode(),
            profile.getPublicTitle(),
            z.getPincode(),
            z.getLocality(),
            z.getDistrict(),
            z.getState(),
            PublicVisionStatusMapper.resolveZoneStatus(z.getStatus()),
            z.getCenterLatitude(),
            z.getCenterLongitude(),
            z.getGeofenceRadiusMeters(),
            z.getBoundaryPolygonJson()
        );
    }

    private boolean hasText(String val) {
        return val != null && !val.isBlank();
    }

    private String formatWorkTypeStage(String workType) {
        if (workType == null || workType.isBlank()) {
            return null;
        }
        return switch (workType) {
            case "TRENCHING" -> "Excavation & trenching underway";
            case "UNDERGROUND_CABLE_INSTALLATION" -> "Conduit & cable laying underway";
            case "BACKFILLING" -> "Compaction & backfill underway";
            case "ROAD_RESURFACING" -> "Carriageway resurfacing underway";
            case "FINAL_INSPECTION" -> "Final QA inspection stage";
            default -> workType.replace('_', ' ').toLowerCase() + " underway";
        };
    }
}
