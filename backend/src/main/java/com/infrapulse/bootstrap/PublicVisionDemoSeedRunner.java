package com.infrapulse.bootstrap;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.publicvision.entity.ProjectMediaAsset;
import com.infrapulse.modules.publicvision.entity.PublicMilestoneDisclosure;
import com.infrapulse.modules.publicvision.entity.PublicProjectProfile;
import com.infrapulse.modules.publicvision.entity.PublicProjectTimelineEvent;
import com.infrapulse.modules.publicvision.enums.*;
import com.infrapulse.modules.publicvision.repository.ProjectMediaAssetRepository;
import com.infrapulse.modules.publicvision.repository.PublicMilestoneDisclosureRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectProfileRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectTimelineEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

@Component
@Order(5)
@Profile("!test")
public class PublicVisionDemoSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(PublicVisionDemoSeedRunner.class);

    private final PublicProjectProfileRepository profileRepository;
    private final PublicMilestoneDisclosureRepository milestoneDisclosureRepository;
    private final PublicProjectTimelineEventRepository timelineRepository;
    private final ProjectMediaAssetRepository mediaRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMilestoneRepository projectMilestoneRepository;
    private final UserRepository userRepository;

    @Value("${app.seed-demo-data:true}")
    private boolean seedDemoData;

    public PublicVisionDemoSeedRunner(
        PublicProjectProfileRepository profileRepository,
        PublicMilestoneDisclosureRepository milestoneDisclosureRepository,
        PublicProjectTimelineEventRepository timelineRepository,
        ProjectMediaAssetRepository mediaRepository,
        ProjectRepository projectRepository,
        ProjectMilestoneRepository projectMilestoneRepository,
        UserRepository userRepository
    ) {
        this.profileRepository = profileRepository;
        this.milestoneDisclosureRepository = milestoneDisclosureRepository;
        this.timelineRepository = timelineRepository;
        this.mediaRepository = mediaRepository;
        this.projectRepository = projectRepository;
        this.projectMilestoneRepository = projectMilestoneRepository;
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedDemoData || profileRepository.count() > 0) {
            return;
        }

        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElse(null);
        Instant now = Instant.now();

        seedPublishedProject(
            "PRJ-CHE-101",
            "INF-PUB-2026-001001",
            "Chennai Fiber Network Expansion",
            "Modernizing Chennai North & Central corridors with underground HDPE optical fiber ducts, protected road utility vaults, and resurfaced commuter corridors.",
            "Greater Chennai Corporation — Smart Infrastructure Division",
            "Chennai",
            "FIBER_OPTIC",
            true,
            1,
            admin,
            now.minus(2, ChronoUnit.DAYS),
            "INF-MED-2026-001001",
            PublicMediaType.ILLUSTRATIVE_DIAGRAM,
            "corridor-blueprint.jpg",
            "Illustrative Corridor Blueprint (Demo)",
            "Illustrative infrastructure corridor blueprint — demonstration schematic for public overview."
        );

        seedSecondaryMedia(
            "INF-PUB-2026-001001",
            "INF-MED-2026-001002",
            PublicMediaType.APPROVED_ENGINEERING_RENDER,
            "road-compliant.jpg",
            "Post-Reinstatement Arterial Finish Standard",
            "Approved engineering specification render illustrating flush carriageway restoration and utility box clearance.",
            "Approved engineering visualization.",
            "Approved engineering visualization.",
            admin,
            now.minus(3, ChronoUnit.DAYS),
            2
        );

        seedPublishedProject(
            "PRJ-BLR-101",
            "INF-PUB-2026-001002",
            "Smart Grid Optical Fiber & Underground Ducting",
            "Deploying sub-surface intelligent utility ducting and optical sensors along Indiranagar & CMH Road to eliminate repeated open-cut road excavation.",
            "Bengaluru Smart City Development Ltd",
            "Bengaluru",
            "FIBER_OPTIC",
            true,
            2,
            admin,
            now.minus(1, ChronoUnit.DAYS),
            "INF-MED-2026-001003",
            PublicMediaType.ILLUSTRATIVE_DIAGRAM,
            "trench-compliant.jpg",
            "Standardized Trench & Conduit Cross-Section (Demo)",
            "Illustrative infrastructure concept diagram — shows multi-layer conduit depth and barricade alignment."
        );

        seedPublishedProject(
            "PRJ-KOL-808",
            "INF-PUB-2026-001003",
            "Kolkata Port Feeder Road & Utility Ducting Grid",
            "Completed structural resurfacing and heavy-duty multi-utility ducting supporting port freight transit and stormwater resilience across Kolkata West.",
            "Kolkata Metropolitan Development Authority",
            "Kolkata",
            "ROAD_INFRASTRUCTURE",
            true,
            3,
            admin,
            now.minus(5, ChronoUnit.DAYS),
            "INF-MED-2026-001004",
            PublicMediaType.APPROVED_ENGINEERING_RENDER,
            "hero-command-milestones.jpg",
            "Completed Arterial Corridor Concept Overview",
            "Approved engineering visualization."
        );

        seedPublishedProject(
            "PRJ-DEL-606",
            "INF-PUB-2026-001004",
            "National Capital Central Utility Vault Modernization",
            "Modular pre-cast concrete utility vaults and shared power/telecom galleries designed to minimize surface congestion in Central Delhi.",
            "Delhi Transco & Municipal Coordination Cell",
            "New Delhi",
            "UTILITY",
            false,
            null,
            admin,
            now.minus(7, ChronoUnit.DAYS),
            "INF-MED-2026-001005",
            PublicMediaType.AI_GENERATED_VISUALIZATION,
            "hero-dependency-clearance.jpg",
            "Future Utility Chamber Concept Preview",
            "AI-generated illustrative visualization — not actual construction evidence."
        );

        // Seed one internal DRAFT (UNPUBLISHED) profile so Admin/PM can test curation & approval in UI
        projectRepository.findByProjectCode("PRJ-HYD-404").ifPresent(project -> {
            PublicProjectProfile draft = new PublicProjectProfile();
            draft.setProject(project);
            draft.setPublicCode("INF-PUB-2026-001005");
            draft.setPublicationStatus(PublicPublicationStatus.DRAFT);
            draft.setPublicTitle("Cyberabad Telecom Conduit & 5G Micro-Cell Spine");
            draft.setPublicSummary("Draft public transparency summary awaiting Project Manager verification prior to citizen release.");
            draft.setPublicAuthority(project.getClientName());
            draft.setCityLocality("Hyderabad");
            draft.setPublicCategory(project.getProjectType().name());
            draft.setDemonstration(true);
            draft.setProgressDisclosureNote("Draft profile — pending manager approval and milestone disclosure selection.");
            profileRepository.save(draft);
        });

        log.info("Seeded InfraPulse Public Vision demonstration profiles (4 PUBLISHED showcase, 1 internal DRAFT)");
    }

    private void seedPublishedProject(
        String projectCode,
        String publicCode,
        String publicTitle,
        String summary,
        String authority,
        String city,
        String category,
        boolean featured,
        Integer rank,
        User admin,
        Instant verifiedAt,
        String heroMediaCode,
        PublicMediaType mediaType,
        String assetFile,
        String mediaTitle,
        String disclosureText
    ) {
        Optional<Project> projectOpt = projectRepository.findByProjectCode(projectCode);
        if (projectOpt.isEmpty()) {
            return;
        }
        Project project = projectOpt.get();

        PublicProjectProfile profile = new PublicProjectProfile();
        profile.setProject(project);
        profile.setPublicCode(publicCode);
        profile.setPublicationStatus(PublicPublicationStatus.PUBLISHED);
        profile.setPublicTitle(publicTitle);
        profile.setPublicSummary(summary);
        profile.setPublicAuthority(authority);
        profile.setCityLocality(city);
        profile.setPublicCategory(category);
        profile.setFeatured(featured);
        profile.setFeaturedRank(rank);
        profile.setDemonstration(true);
        profile.setShowBudget(false);
        profile.setHeroMediaCode(heroMediaCode);
        profile.setSubmittedBy(admin);
        profile.setApprovedBy(admin);
        profile.setSubmittedAt(verifiedAt.minus(2, ChronoUnit.HOURS));
        profile.setApprovedAt(verifiedAt.minus(1, ChronoUnit.HOURS));
        profile.setPublishedAt(verifiedAt);
        profile.setLastVerifiedAt(verifiedAt);
        profile.setProgressDisclosureNote(
            "Progress figures are derived from verified project milestones and approved work-zone completions; illustrative visuals are explicitly labeled."
        );
        PublicProjectProfile savedProfile = profileRepository.save(profile);

        // Curate real milestones belonging to this project if present
        List<ProjectMilestone> milestones = projectMilestoneRepository.findByProjectIdOrderBySequenceNumberAsc(project.getId());
        for (ProjectMilestone m : milestones) {
            PublicMilestoneDisclosure disclosure = new PublicMilestoneDisclosure();
            disclosure.setPublicProfile(savedProfile);
            disclosure.setMilestone(m);
            disclosure.setPublicTitle(m.getName());
            disclosure.setPublicDescription(m.getDescription());
            disclosure.setDisplayOrder(m.getSequenceNumber());
            disclosure.setPublished(true);
            disclosure.setPublishedAt(verifiedAt);
            disclosure.setUpdatedBy(admin);
            milestoneDisclosureRepository.save(disclosure);
        }

        // Hero media asset
        ProjectMediaAsset media = new ProjectMediaAsset();
        media.setPublicMediaCode(heroMediaCode);
        media.setPublicProfile(savedProfile);
        media.setStorageKey("classpath:demo-media/public-vision/" + assetFile);
        media.setMediaType(mediaType);
        media.setApprovalStatus(PublicMediaApprovalStatus.PUBLISHED);
        media.setTitle(mediaTitle);
        media.setCaption("Demonstration corridor visual for public transparency layout testing.");
        media.setSourceLabel(mediaType == PublicMediaType.AI_GENERATED_VISUALIZATION
            ? "AI-generated illustrative visualization — not actual construction evidence."
            : mediaType == PublicMediaType.APPROVED_ENGINEERING_RENDER
                ? "Approved engineering visualization."
                : "Illustrative demonstration concept — not field photo");
        media.setDisclosureText(disclosureText);
        media.setDemonstration(true);
        media.setDisplayOrder(1);
        media.setMimeType("image/jpeg");
        media.setCreatedBy(admin);
        media.setApprovedBy(admin);
        media.setApprovedAt(verifiedAt);
        media.setPublishedAt(verifiedAt);
        mediaRepository.save(media);

        // Public timeline events derived strictly from real start dates + verified disclosure
        LocalDate start = project.getStartDate() != null ? project.getStartDate() : LocalDate.of(2026, 10, 1);
        saveTimelineEvent(
            savedProfile,
            PublicTimelineEventType.ANNOUNCEMENT,
            start.minusDays(20).atStartOfDay(ZoneOffset.UTC).toInstant(),
            "Project Scope & Public Transparency Corridor Approved",
            "Corridor boundaries in " + city + " (" + project.getPrimaryPincode() + ") registered for coordinated multi-utility sequencing.",
            "Public Works Registry",
            admin
        );
        saveTimelineEvent(
            savedProfile,
            PublicTimelineEventType.COMMENCEMENT,
            start.atStartOfDay(ZoneOffset.UTC).toInstant(),
            "Site Readiness & Work-Zone Sequencing Initiated",
            "Utility clearances, traffic safety barricades, and PIN-code work zone lock protocols activated.",
            "Project Coordination Desk",
            admin
        );
        saveTimelineEvent(
            savedProfile,
            PublicTimelineEventType.PUBLIC_UPDATE,
            verifiedAt,
            "Public Vision Disclosure Published",
            "Published project status, zone map outlines, and milestone summary for citizen review.",
            "InfraPulse Public Publication",
            admin
        );
    }

    private void seedSecondaryMedia(
        String publicCode,
        String mediaCode,
        PublicMediaType mediaType,
        String file,
        String title,
        String caption,
        String sourceLabel,
        String disclosure,
        User admin,
        Instant publishedAt,
        int order
    ) {
        profileRepository.findByPublicCode(publicCode).ifPresent(profile -> {
            ProjectMediaAsset asset = new ProjectMediaAsset();
            asset.setPublicMediaCode(mediaCode);
            asset.setPublicProfile(profile);
            asset.setStorageKey("classpath:demo-media/public-vision/" + file);
            asset.setMediaType(mediaType);
            asset.setApprovalStatus(PublicMediaApprovalStatus.PUBLISHED);
            asset.setTitle(title);
            asset.setCaption(caption);
            asset.setSourceLabel(sourceLabel);
            asset.setDisclosureText(disclosure);
            asset.setDemonstration(true);
            asset.setDisplayOrder(order);
            asset.setMimeType("image/jpeg");
            asset.setCreatedBy(admin);
            asset.setApprovedBy(admin);
            asset.setApprovedAt(publishedAt);
            asset.setPublishedAt(publishedAt);
            mediaRepository.save(asset);
        });
    }

    private void saveTimelineEvent(
        PublicProjectProfile profile,
        PublicTimelineEventType type,
        Instant date,
        String title,
        String desc,
        String sourceLabel,
        User actor
    ) {
        PublicProjectTimelineEvent event = new PublicProjectTimelineEvent();
        event.setPublicProfile(profile);
        event.setEventType(type);
        event.setEventDate(date);
        event.setTitle(title);
        event.setDescription(desc);
        event.setSourceLabel(sourceLabel);
        event.setPublished(true);
        event.setCreatedBy(actor);
        timelineRepository.save(event);
    }
}
