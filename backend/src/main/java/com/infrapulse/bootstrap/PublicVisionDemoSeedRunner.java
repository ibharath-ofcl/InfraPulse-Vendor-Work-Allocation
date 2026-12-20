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
@Profile("!prod & !staging & !test")
public class PublicVisionDemoSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(PublicVisionDemoSeedRunner.class);

    private final PublicProjectProfileRepository profileRepository;
    private final PublicMilestoneDisclosureRepository milestoneDisclosureRepository;
    private final PublicProjectTimelineEventRepository timelineRepository;
    private final ProjectMediaAssetRepository mediaRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMilestoneRepository projectMilestoneRepository;
    private final UserRepository userRepository;

    @Value("${app.seed-demo-data:false}")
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

        // 1. PRJ-CHE-101 — Chennai Fiber Network Expansion
        seedPublishedProject(
            "PRJ-CHE-101",
            "INF-PUB-2026-001001",
            "Chennai Fiber Network Expansion",
            "Modernizing Anna Nagar & George Town corridors with underground HDPE optical fiber ducts, protected splice chambers, and clean resurfaced walkways.",
            "Greater Chennai Corporation — Smart Infrastructure Division",
            "Chennai",
            "FIBER_OPTIC",
            true,
            1,
            admin,
            now.minus(2, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-001001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "che-101-corridor.jpg",
                    "Anna Nagar Modernized Boulevard Concept",
                    "Illustrative post-completion vision of Anna Nagar featuring smooth carriageway resurfacing, shaded pedestrian paths, and flush optical junction vaults.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-001002",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "che-101-cutaway.jpg",
                    "HDPE Multi-Duct & Splice Vault Cross-Section",
                    "Technical cutaway showing compacted aggregate sub-base, orange optical fiber HDPE conduits on cushion sand, warning mesh, and recessed sidewalk chamber.",
                    "Illustrative engineering cutaway",
                    "Illustrative diagram for Chennai optical fiber duct depth and barricade spacing."
                ),
                new MediaSpec(
                    "INF-MED-2026-001003",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "che-101-trench-spec.jpg",
                    "Safety Barricading & Buried Warning Tape Spec",
                    "Approved civil corridor reinstatement standard illustrating demarcated trench safety cones, warning tape, and parallel optical HDPE conduit spacing.",
                    "Approved engineering visualization.",
                    "Approved engineering visualization showing standard corridor safety alignment."
                )
            )
        );

        // 2. PRJ-BLR-202 — Bengaluru Smart Utility Corridor
        seedPublishedProject(
            "PRJ-BLR-202",
            "INF-PUB-2026-001002",
            "Bengaluru Smart Utility Corridor",
            "Underground utility ducting, 11kV power conduit encasement, and uninterrupted pedestrian promenades across MG Road & Brigade Junction.",
            "Karnataka Urban Infrastructure Corp",
            "Bengaluru",
            "UTILITY",
            true,
            2,
            admin,
            now.minus(3, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-002001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "blr-202-corridor.jpg",
                    "MG Road Smart Utility Promenade Vision",
                    "Illustrative completed view of Bengaluru MG Road with barrier-free granite sidewalks, recessed feeder pillars, and overhead wire removal alongside metro viaducts.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-002002",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "blr-202-cutaway.jpg",
                    "Three-Chamber Power, Telecom & Water Gallery",
                    "Isometric cutaway separating 11kV encased red electrical conduits, telecom cable trough, and municipal water lines beneath upgraded footpaths.",
                    "Illustrative engineering cutaway",
                    "Illustrative cross-section diagram of separated underground utility chambers."
                ),
                new MediaSpec(
                    "INF-MED-2026-002003",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "blr-202-sequence.jpg",
                    "Sequential Clearance & Carriageway Restoration Flow",
                    "Approved engineering stage sequence showing barriaded trench excavation, color-coded conduit encasement, and QA-cleared asphalt reinstatement.",
                    "Approved engineering visualization.",
                    "Approved engineering sequence model illustrating zero-rework dependency gates."
                )
            )
        );

        // 3. PRJ-BLR-101 — Smart Grid Optical Fiber & Underground Ducting
        seedPublishedProject(
            "PRJ-BLR-101",
            "INF-PUB-2026-001003",
            "Smart Grid Optical Fiber & Underground Ducting",
            "High-density municipal optical conduit network, cycle-track surface continuity, and sub-surface IoT telemetry chambers across Indiranagar & CMH Road.",
            "Bengaluru Smart City Development Ltd",
            "Bengaluru",
            "FIBER_OPTIC",
            true,
            3,
            admin,
            now.minus(1, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-003001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "blr-101-corridor.jpg",
                    "Indiranagar 100ft Road Cycle & Optical Smart Grid Vision",
                    "Illustrative avenue concept pairing continuous cycle lanes and shaded walkways with compact smart-grid optical distribution kiosks.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-003002",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "blr-101-cutaway.jpg",
                    "IoT Telemetry Curb Chamber & Multi-Tube Optical Ducts",
                    "Cutaway engineering schematic displaying color-coded micro-tube fiber bundles routed into ventilated sub-surface curb sensor enclosures.",
                    "Illustrative engineering cutaway",
                    "Illustrative diagram showing optical fiber bundle and telemetry sensor layout."
                ),
                new MediaSpec(
                    "INF-MED-2026-003003",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "blr-101-reinstatement.jpg",
                    "Flush Pavement Joint Sealing & Surface Reinstatement",
                    "Approved street restoration benchmark depicting clean saw-cut edge sealing, compacted asphalt patch matching adjacent camber, and fresh thermoplastic markings.",
                    "Approved engineering visualization.",
                    "Approved engineering specification for flush carriage surface reinstatement."
                )
            )
        );

        // 4. PRJ-HYD-404 — Cyberabad Telecom Conduit & 5G Micro-Cell Spine
        seedPublishedProject(
            "PRJ-HYD-404",
            "INF-PUB-2026-001004",
            "Cyberabad Telecom Conduit & 5G Micro-Cell Spine",
            "Dedicated carrier-neutral telecom trunk ducting and integrated smart-pole 5G micro-cell street furniture along HITEC City & Madhapur corridors.",
            "Hyderabad Metropolitan Development Authority",
            "Hyderabad",
            "TELECOM",
            false,
            4,
            admin,
            now.minus(2, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-004001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "hyd-404-corridor.jpg",
                    "HITEC City Twilight 5G Smart-Pole Corridor Concept",
                    "Illustrative concept of Cyberabad tech boulevard featuring wire-free asphalt carriageways and integrated 5G small-cell LED streetlamp masts.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-004002",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "hyd-404-subsurface-grid.jpg",
                    "Carrier-Neutral Sub-Surface Telecom Corridor Section",
                    "Multi-level utility cutaway depicting carrier-neutral telecom sub-ducts suspended cleanly above lower encasement structures.",
                    "Illustrative engineering cutaway",
                    "Illustrative sub-surface infrastructure stratification diagram."
                ),
                new MediaSpec(
                    "INF-MED-2026-004003",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "hyd-404-mast-cad.jpg",
                    "5G Micro-Cell Smart Pole & Optical Trunk CAD Schematic",
                    "Indicative sectional blueprint detailing 1.35m trunk optical sub-duct cover depth connected via an RCC splice vault to the vertical 5G mast.",
                    "Approved engineering CAD diagram",
                    "Indicative CAD cross-section schematic — not a site survey drawing."
                )
            )
        );

        // 5. PRJ-PUN-505 — Pune Ring Road High-Tension Electrical Undergrounding
        seedPublishedProject(
            "PRJ-PUN-505",
            "INF-PUB-2026-001005",
            "Pune Ring Road High-Tension Electrical Undergrounding",
            "Undergrounding overhead 33kV high-tension distribution lines with shielded trefoil trenches, copper earthing grids, and compact substation kiosks.",
            "Maharashtra State Electricity Distribution Co",
            "Pune",
            "ELECTRICAL",
            false,
            5,
            admin,
            now.minus(4, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-005001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "pun-505-corridor.jpg",
                    "Pune East Ring Road Undergrounded Corridor Concept",
                    "Golden-hour visualization of the divided Pune East Ring Road cleared of lattice pylons, with landscaped medians, W-beam crash barriers, and compact RMU enclosure.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-005002",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "pun-505-substation-zone.jpg",
                    "RMU Switchgear Kiosk & Shoulder Buffer Layout",
                    "Approved architectural layout render depicting bollard-protected Ring Main Unit switchgear plinth beside service lanes.",
                    "Approved engineering visualization.",
                    "Approved engineering visualization of roadside 33kV RMU safety clearance."
                ),
                new MediaSpec(
                    "INF-MED-2026-005003",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "pun-505-33kv-cad.jpg",
                    "33kV XLPE Trefoil Duct & Earthing Cross-Section",
                    "Technical cross-section detailing twin 33kV XLPE armored circuits in trefoil formation beneath thermal sand cushion, 50mm RCC warning slabs, and copper earth strips.",
                    "Illustrative CAD cross-section",
                    "Indicative engineering cross-section diagram — for public structural explanation."
                )
            )
        );

        // 6. PRJ-DEL-606 — National Capital Central Utility Vault Modernization
        seedPublishedProject(
            "PRJ-DEL-606",
            "INF-PUB-2026-001006",
            "National Capital Central Utility Vault Modernization",
            "Modular pre-cast concrete walk-through utility vaults and multi-operator shared conduits beneath Central New Delhi heritage avenues.",
            "Delhi Transco & Municipal Coordination Cell",
            "New Delhi",
            "UTILITY",
            false,
            6,
            admin,
            now.minus(6, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-006001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "del-606-corridor.jpg",
                    "Central New Delhi Sandstone Boulevard Concept",
                    "Illustrative daylight visualization of upgraded Central Delhi avenues showcasing flush bronze utility hatches cleanly integrated into Dholpur sandstone footpaths.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-006002",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "del-606-vault-cutaway.jpg",
                    "Pre-Cast U-Vault Internal Utility Gallery Cutaway",
                    "Architectural BIM cutaway revealing rack-mounted optical fiber trays, district chilled water mains, and armored power feeders inside a walk-through concrete box.",
                    "Illustrative engineering cutaway",
                    "Illustrative BIM cutaway diagram — for conceptual public reference."
                ),
                new MediaSpec(
                    "INF-MED-2026-006003",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "del-606-vault-cad.jpg",
                    "3.2m Walk-Through Vault Rack Clearance Schematic",
                    "Approved schematic cross-section annotating multi-tier telecom racks, chilled water pipe offset, and central sump drainage channel.",
                    "Approved CAD specification diagram",
                    "Indicative engineering schematic illustrating vault clearance dimensions."
                )
            )
        );

        // 7. PRJ-MUM-707 — Mumbai Coastal Arterial Resurfacing & Drainage Package
        seedPublishedProject(
            "PRJ-MUM-707",
            "INF-PUB-2026-001007",
            "Mumbai Coastal Arterial Resurfacing & Drainage Package",
            "Stone-mastic asphalt corridor resurfacing, marine seawall curb realignment, and twin RCC monsoon stormwater box culverts across South Mumbai.",
            "Brihanmumbai Municipal Corporation",
            "Mumbai",
            "ROAD_INFRASTRUCTURE",
            false,
            7,
            admin,
            now.minus(2, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-007001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "mum-707-corridor.jpg",
                    "Mumbai South Coastal Arterial & Storm Grating Vision",
                    "Illustrative daylight coastal view highlighting resurfaced maritime lanes, flush storm grating inlets, and protective tetrapod promenade seafront.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-007002",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "mum-707-coastal-link.jpg",
                    "Marine Arterial Connectivity & Approach Illumination",
                    "Architectural visualization of coastal bridge link approaches and synchronized corridor structural lighting.",
                    "Approved engineering visualization.",
                    "Approved conceptual marine corridor visualization."
                ),
                new MediaSpec(
                    "INF-MED-2026-007003",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "mum-707-culvert-cad.jpg",
                    "Coastal SMA Pavement & Twin Monsoon Box Culvert Section",
                    "Engineering cross-section detailing 40mm Stone-Mastic Asphalt, 250mm Cement-Treated Base, and twin 2.0m x 1.8m RCC stormwater discharge culverts.",
                    "Illustrative CAD cross-section",
                    "Indicative structural & drainage cross-section specification for PRJ-MUM-707."
                )
            )
        );

        // 8. PRJ-KOL-808 — Kolkata Port Feeder Road & Utility Ducting Grid
        seedPublishedProject(
            "PRJ-KOL-808",
            "INF-PUB-2026-001008",
            "Kolkata Port Feeder Road & Utility Ducting Grid",
            "Completed structural reconstruction, heavy container-axle pavement stabilization, and side stormwater drainage serving Kolkata West Port freight corridors.",
            "Syama Prasad Mookerjee Port Authority",
            "Kolkata",
            "ROAD_INFRASTRUCTURE",
            true,
            8,
            admin,
            now.minus(5, ChronoUnit.DAYS),
            List.of(
                new MediaSpec(
                    "INF-MED-2026-008001",
                    PublicMediaType.AI_GENERATED_VISUALIZATION,
                    "kol-808-corridor.jpg",
                    "Completed Kolkata Port Heavy-Freight Feeder Corridor",
                    "Completed port logistics feeder artery featuring reflective thermoplastic markings, New Jersey safety barriers, high-mast lighting, and edge stormwater drains.",
                    "AI-generated illustrative visualization — not actual construction evidence.",
                    "AI-generated illustrative visualization — not actual construction evidence."
                ),
                new MediaSpec(
                    "INF-MED-2026-008002",
                    PublicMediaType.APPROVED_ENGINEERING_RENDER,
                    "kol-808-freight-viaduct.jpg",
                    "Port Approach Viaduct & Heavy Deck Lighting Envelope",
                    "Approved architectural twilight render showcasing illuminated port feeder ramps and heavy deck span continuity.",
                    "Approved engineering visualization.",
                    "Approved engineering visualization of port transit approach structure."
                ),
                new MediaSpec(
                    "INF-MED-2026-008003",
                    PublicMediaType.ILLUSTRATIVE_DIAGRAM,
                    "kol-808-pavement-cad.jpg",
                    "Heavy-Freight Pavement & Geotextile Stabilization Spec",
                    "Completed corridor structural cross-section showing PMB-40 wearing surface, DBM binder, WMM/GSB granular bases, woven geotextile membrane, and edge port drain.",
                    "Illustrative CAD cross-section",
                    "Indicative completed pavement design schematic for PRJ-KOL-808."
                )
            )
        );

        log.info("Seeded InfraPulse Public Vision showcase profiles for all 8 infrastructure projects (24 domain-matched visuals)");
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
        List<MediaSpec> mediaSpecs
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
        profile.setHeroMediaCode(mediaSpecs.isEmpty() ? null : mediaSpecs.get(0).mediaCode());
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

        int order = 1;
        for (MediaSpec spec : mediaSpecs) {
            ProjectMediaAsset asset = new ProjectMediaAsset();
            asset.setPublicMediaCode(spec.mediaCode());
            asset.setPublicProfile(savedProfile);
            asset.setStorageKey("classpath:demo-media/public-vision/" + spec.file());
            asset.setMediaType(spec.mediaType());
            asset.setApprovalStatus(PublicMediaApprovalStatus.PUBLISHED);
            asset.setTitle(spec.title());
            asset.setCaption(spec.caption());
            asset.setSourceLabel(spec.sourceLabel());
            asset.setDisclosureText(spec.disclosureText());
            asset.setDemonstration(true);
            asset.setDisplayOrder(order++);
            asset.setMimeType("image/jpeg");
            asset.setCreatedBy(admin);
            asset.setApprovedBy(admin);
            asset.setApprovedAt(verifiedAt);
            asset.setPublishedAt(verifiedAt);
            mediaRepository.save(asset);
        }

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
            "Published project status, zone map outlines, and multi-angle project visual documentation for citizen review.",
            "InfraPulse Public Publication",
            admin
        );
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

    private record MediaSpec(
        String mediaCode,
        PublicMediaType mediaType,
        String file,
        String title,
        String caption,
        String sourceLabel,
        String disclosureText
    ) {}
}
