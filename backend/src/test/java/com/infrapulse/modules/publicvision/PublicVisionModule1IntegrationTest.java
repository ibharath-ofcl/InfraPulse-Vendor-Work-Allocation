package com.infrapulse.modules.publicvision;

import com.infrapulse.common.audit.AuditEvent;
import com.infrapulse.common.audit.AuditEventRepository;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.finance.enums.AgreementStatus;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentPolicy;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.enums.ProjectType;
import com.infrapulse.modules.project.repository.ProjectManagerAssignmentRepository;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.publicvision.entity.ProjectMediaAsset;
import com.infrapulse.modules.publicvision.entity.PublicMilestoneDisclosure;
import com.infrapulse.modules.publicvision.entity.PublicProjectProfile;
import com.infrapulse.modules.publicvision.entity.PublicProjectTimelineEvent;
import com.infrapulse.modules.publicvision.enums.*;
import com.infrapulse.modules.publicvision.filter.PublicRateLimitFilter;
import com.infrapulse.modules.publicvision.repository.ProjectMediaAssetRepository;
import com.infrapulse.modules.publicvision.repository.PublicMilestoneDisclosureRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectProfileRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectTimelineEventRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.ServiceCategory;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PublicVisionModule1IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PublicRateLimitFilter rateLimitFilter;

    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectManagerAssignmentRepository pmAssignmentRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private VendorAgreementRepository agreementRepository;
    @Autowired private ProjectMilestoneRepository milestoneRepository;
    @Autowired private PublicProjectProfileRepository profileRepository;
    @Autowired private PublicMilestoneDisclosureRepository milestoneDisclosureRepository;
    @Autowired private PublicProjectTimelineEventRepository timelineRepository;
    @Autowired private ProjectMediaAssetRepository mediaRepository;
    @Autowired private AuditEventRepository auditEventRepository;

    private User adminUser, pm1User, pm2User, vendorUser, fieldUser, financeUser;
    private String adminToken, pm1Token, pm2Token, vendorToken, fieldToken, financeToken;
    private Project publishedProject, draftProject, uninitializedProject;
    private PublicProjectProfile publishedProfile, draftProfile;
    private ProjectMediaAsset publishedMedia, unapprovedMedia;

    @BeforeEach
    void setUp() {
        rateLimitFilter.resetBuckets();
        cleanAll();

        adminUser = saveUser("PV Admin", "pv.admin@test.com", UserRole.PLATFORM_ADMIN);
        pm1User = saveUser("PV PM One", "pv.pm1@test.com", UserRole.PROJECT_MANAGER);
        pm2User = saveUser("PV PM Two", "pv.pm2@test.com", UserRole.PROJECT_MANAGER);
        vendorUser = saveUser("PV Vendor", "pv.vendor@test.com", UserRole.VENDOR);
        fieldUser = saveUser("PV Field", "pv.field@test.com", UserRole.FIELD_ENGINEER);
        financeUser = saveUser("PV Finance", "pv.finance@test.com", UserRole.FINANCE_OFFICER);

        adminToken = "Bearer " + jwtTokenProvider.generateAccessToken(adminUser);
        pm1Token = "Bearer " + jwtTokenProvider.generateAccessToken(pm1User);
        pm2Token = "Bearer " + jwtTokenProvider.generateAccessToken(pm2User);
        vendorToken = "Bearer " + jwtTokenProvider.generateAccessToken(vendorUser);
        fieldToken = "Bearer " + jwtTokenProvider.generateAccessToken(fieldUser);
        financeToken = "Bearer " + jwtTokenProvider.generateAccessToken(financeUser);

        Vendor vendor = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "VND-PV-01", "Confidential Vendor Corp", "Private Owner",
            "secret.vendor@test.com", "+91 99999 00001", null, "Confidential Depot", "Chennai", "Chennai",
            "Tamil Nadu", "600001", "33AABCV0000A1Z1", "REG-PV1", VendorStatus.ACTIVE,
            Set.of(ServiceCategory.TRENCHING), vendorUser, adminUser
        ));

        publishedProject = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "PRJ-PV-101", "Chennai Smart Corridor Upgrade",
            "Optical ducting and road reinstatement corridor", ProjectType.FIBER_OPTIC, "Chennai Smart City Ltd",
            "South", "Tamil Nadu", "Chennai", "600040",
            LocalDate.now().minusMonths(2), LocalDate.now().plusMonths(6),
            new BigDecimal("45000000.00"), ProjectStatus.ACTIVE, pm1User, adminUser
        ));

        draftProject = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "PRJ-PV-202", "Confidential Draft Utility Vault",
            "Internal draft project not ready for citizens", ProjectType.UTILITY, "Internal Dept",
            "North", "Delhi", "New Delhi", "110001",
            LocalDate.now().minusMonths(1), LocalDate.now().plusMonths(4),
            new BigDecimal("18000000.00"), ProjectStatus.PLANNED, pm2User, adminUser
        ));

        uninitializedProject = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "PRJ-PV-303", "Bengaluru New Feeder Corridor",
            "Project owned by PM1 ready for Public Vision curation", ProjectType.ROAD_INFRASTRUCTURE, "BBMP",
            "South", "Karnataka", "Bengaluru Urban", "560038",
            LocalDate.now().minusDays(20), LocalDate.now().plusMonths(8),
            new BigDecimal("25000000.00"), ProjectStatus.ACTIVE, pm1User, adminUser
        ));

        workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), "WZ-PV-01", publishedProject, "Anna Nagar Public Segment", "Zone A",
            "600040", "Anna Nagar", "Chennai", "Tamil Nadu", new BigDecimal("13.0850"), new BigDecimal("80.2100"),
            ZoneStatus.ACTIVE, adminUser
        ));

        VendorAgreement agreement = new VendorAgreement();
        agreement.setId(UUID.randomUUID().toString());
        agreement.setAgreementCode("AGR-PV-01");
        agreement.setProject(publishedProject);
        agreement.setVendor(vendor);
        agreement.setContractReference("SECRET-CONTRACT-01");
        agreement.setContractValue(new BigDecimal("9500000.00"));
        agreement.setStartDate(LocalDate.now().minusMonths(2));
        agreement.setEndDate(LocalDate.now().plusMonths(4));
        agreement.setStatus(AgreementStatus.ACTIVE);
        agreement.setCreatedBy(adminUser);
        agreementRepository.save(agreement);

        ProjectMilestone msPublished = new ProjectMilestone();
        msPublished.setId(UUID.randomUUID().toString());
        msPublished.setMilestoneCode("MLS-PV-01");
        msPublished.setProject(publishedProject);
        msPublished.setAgreement(agreement);
        msPublished.setVendor(vendor);
        msPublished.setName("Sub-surface Duct Clearance Complete");
        msPublished.setDescription("Corridor utility mapping and safety clear");
        msPublished.setSequenceNumber(1);
        msPublished.setMilestoneValue(new BigDecimal("2500000.00"));
        msPublished.setPlannedEndDate(LocalDate.now().minusDays(1));
        msPublished.setActualCompletionDate(LocalDate.now().minusDays(1));
        msPublished.setStatus(MilestoneStatus.PAID);
        msPublished.setPaymentPolicy(PaymentPolicy.SINGLE_PAYMENT);
        msPublished.setCreatedBy(adminUser);
        milestoneRepository.save(msPublished);

        ProjectMilestone msHidden = new ProjectMilestone();
        msHidden.setId(UUID.randomUUID().toString());
        msHidden.setMilestoneCode("MLS-PV-SECRET");
        msHidden.setProject(publishedProject);
        msHidden.setAgreement(agreement);
        msHidden.setVendor(vendor);
        msHidden.setName("Internal Vendor Holdback Tranche");
        msHidden.setSequenceNumber(2);
        msHidden.setMilestoneValue(new BigDecimal("1000000.00"));
        msHidden.setStatus(MilestoneStatus.ON_HOLD);
        msHidden.setPaymentPolicy(PaymentPolicy.SINGLE_PAYMENT);
        msHidden.setCreatedBy(adminUser);
        milestoneRepository.save(msHidden);

        publishedProfile = new PublicProjectProfile();
        publishedProfile.setProject(publishedProject);
        publishedProfile.setPublicCode("INF-PUB-TEST-001");
        publishedProfile.setPublicationStatus(PublicPublicationStatus.PUBLISHED);
        publishedProfile.setPublicTitle("Chennai Smart Corridor Public Initiative");
        publishedProfile.setPublicSummary("Modernizing arterial optical conduits across Anna Nagar.");
        publishedProfile.setPublicAuthority("Chennai Smart City Ltd");
        publishedProfile.setCityLocality("Chennai");
        publishedProfile.setPublicCategory("FIBER_OPTIC");
        publishedProfile.setFeatured(true);
        publishedProfile.setFeaturedRank(1);
        publishedProfile.setDemonstration(true);
        publishedProfile.setShowBudget(false);
        publishedProfile.setHeroMediaCode("INF-MED-TEST-001");
        publishedProfile.setPublishedAt(Instant.now());
        publishedProfile.setLastVerifiedAt(Instant.now());
        publishedProfile = profileRepository.save(publishedProfile);

        PublicMilestoneDisclosure pubDisclosure = new PublicMilestoneDisclosure();
        pubDisclosure.setPublicProfile(publishedProfile);
        pubDisclosure.setMilestone(msPublished);
        pubDisclosure.setPublicTitle("Sub-surface Corridor Prepared");
        pubDisclosure.setPublicDescription("Utility scan and trench readiness completed.");
        pubDisclosure.setDisplayOrder(1);
        pubDisclosure.setPublished(true);
        pubDisclosure.setPublishedAt(Instant.now());
        milestoneDisclosureRepository.save(pubDisclosure);

        PublicMilestoneDisclosure hiddenDisclosure = new PublicMilestoneDisclosure();
        hiddenDisclosure.setPublicProfile(publishedProfile);
        hiddenDisclosure.setMilestone(msHidden);
        hiddenDisclosure.setDisplayOrder(2);
        hiddenDisclosure.setPublished(false);
        milestoneDisclosureRepository.save(hiddenDisclosure);

        PublicProjectTimelineEvent pubEvent = new PublicProjectTimelineEvent();
        pubEvent.setPublicProfile(publishedProfile);
        pubEvent.setEventType(PublicTimelineEventType.COMMENCEMENT);
        pubEvent.setEventDate(Instant.now().minusSeconds(3600));
        pubEvent.setTitle("Corridor Works Initiated");
        pubEvent.setDescription("Approved traffic signage and barricade zones active.");
        pubEvent.setSourceLabel("Public Works Office");
        pubEvent.setPublished(true);
        timelineRepository.save(pubEvent);

        PublicProjectTimelineEvent hiddenEvent = new PublicProjectTimelineEvent();
        hiddenEvent.setPublicProfile(publishedProfile);
        hiddenEvent.setEventType(PublicTimelineEventType.PUBLIC_UPDATE);
        hiddenEvent.setEventDate(Instant.now());
        hiddenEvent.setTitle("Internal Draft Note");
        hiddenEvent.setPublished(false);
        timelineRepository.save(hiddenEvent);

        publishedMedia = new ProjectMediaAsset();
        publishedMedia.setPublicMediaCode("INF-MED-TEST-001");
        publishedMedia.setPublicProfile(publishedProfile);
        publishedMedia.setStorageKey("classpath:demo-media/public-vision/corridor-blueprint.jpg");
        publishedMedia.setMediaType(PublicMediaType.ILLUSTRATIVE_DIAGRAM);
        publishedMedia.setApprovalStatus(PublicMediaApprovalStatus.PUBLISHED);
        publishedMedia.setTitle("Corridor Blueprint Concept");
        publishedMedia.setCaption("Illustrative corridor overview");
        publishedMedia.setSourceLabel("Illustrative demonstration concept");
        publishedMedia.setDisclosureText("Illustrative infrastructure concept diagram — not a field progress photograph.");
        publishedMedia.setDemonstration(true);
        publishedMedia.setPublishedAt(Instant.now());
        publishedMedia = mediaRepository.save(publishedMedia);

        unapprovedMedia = new ProjectMediaAsset();
        unapprovedMedia.setPublicMediaCode("INF-MED-TEST-SECRET");
        unapprovedMedia.setPublicProfile(publishedProfile);
        unapprovedMedia.setStorageKey("classpath:demo-media/public-vision/trench-before.jpg");
        unapprovedMedia.setMediaType(PublicMediaType.ACTUAL_SITE_PHOTO);
        unapprovedMedia.setApprovalStatus(PublicMediaApprovalStatus.PENDING_REVIEW);
        unapprovedMedia.setTitle("Unapproved Raw Photo");
        unapprovedMedia.setSourceLabel("Actual site photograph");
        unapprovedMedia.setDisclosureText("Pending human review");
        unapprovedMedia = mediaRepository.save(unapprovedMedia);

        draftProfile = new PublicProjectProfile();
        draftProfile.setProject(draftProject);
        draftProfile.setPublicCode("INF-PUB-DRAFT-002");
        draftProfile.setPublicationStatus(PublicPublicationStatus.DRAFT);
        draftProfile.setPublicTitle("Hidden Draft Infrastructure");
        draftProfile.setPublicSummary("Not yet released");
        draftProfile.setCityLocality("New Delhi");
        draftProfile.setPublicCategory("UTILITY");
        draftProfile = profileRepository.save(draftProfile);
    }

    @AfterEach
    void tearDown() {
        rateLimitFilter.resetBuckets();
        cleanAll();
    }

    private void cleanAll() {
        mediaRepository.deleteAll();
        timelineRepository.deleteAll();
        milestoneDisclosureRepository.deleteAll();
        profileRepository.deleteAll();
        milestoneRepository.deleteAll();
        agreementRepository.deleteAll();
        workZoneRepository.deleteAll();
        pmAssignmentRepository.deleteAll();
        projectRepository.deleteAll();
        vendorRepository.deleteAll();
        auditEventRepository.deleteAll();
        userRepository.deleteAll();
    }

    private User saveUser(String name, String email, UserRole role) {
        return userRepository.save(new User(
            UUID.randomUUID().toString(), name, email,
            passwordEncoder.encode("Pass@123"), "+91 90000 00000", role, UserStatus.ACTIVE
        ));
    }

    @Test
    @DisplayName("Anonymous citizen accesses published overview, directory, details, milestones, timeline, labeled media & safe map")
    void anonymousCitizenAccessesPublishedOnlyAndStripsSensitiveData() throws Exception {
        mockMvc.perform(get("/api/public/v1/overview"))
            .andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", containsString("max-age=60")))
            .andExpect(jsonPath("$.data.stats.totalPublishedProjects").value(1))
            .andExpect(jsonPath("$.data.stats.publishedWorkZones").value(1))
            .andExpect(jsonPath("$.data.stats.verifiedMilestones").value(1))
            .andExpect(jsonPath("$.data.featuredProjects", hasSize(1)))
            .andExpect(jsonPath("$.data.featuredProjects[0].publicId").value("INF-PUB-TEST-001"))
            .andExpect(jsonPath("$.data.featuredProjects[0].hasApproved3dModel").value(false));

        MvcResult dirRes = mockMvc.perform(get("/api/public/v1/projects")
                .param("city", "Chennai")
                .param("pincode", "600040")
                .param("phase", "ONGOING"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.content", hasSize(1)))
            .andExpect(jsonPath("$.data.content[0].publicId").value("INF-PUB-TEST-001"))
            .andReturn();

        String dirBody = dirRes.getResponse().getContentAsString();
        assertFalse(dirBody.contains("Confidential Vendor Corp"));
        assertFalse(dirBody.contains("secret.vendor@test.com"));
        assertFalse(dirBody.contains(publishedProject.getId()), "Internal DB UUID must never leak in public response");

        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-TEST-001"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.budgetDisclosed").value(false))
            .andExpect(jsonPath("$.data.approvedPublicBudget").value(nullValue()))
            .andExpect(jsonPath("$.data.progress.overallProgressPercent").value(100.0));

        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-TEST-001/milestones"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)))
            .andExpect(jsonPath("$.data[0].milestoneReference").value("MLS-PV-01"));

        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-TEST-001/timeline"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)))
            .andExpect(jsonPath("$.data[0].title").value("Corridor Works Initiated"));

        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-TEST-001/media"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)))
            .andExpect(jsonPath("$.data[0].mediaCode").value("INF-MED-TEST-001"))
            .andExpect(jsonPath("$.data[0].disclosureText", containsString("not a field progress photograph")));

        mockMvc.perform(get("/api/public/v1/media/INF-MED-TEST-001/content"))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.IMAGE_JPEG));

        mockMvc.perform(get("/api/public/v1/media/INF-MED-TEST-SECRET/content"))
            .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-TEST-001/models"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(0)));

        MvcResult mapRes = mockMvc.perform(get("/api/public/v1/projects/INF-PUB-TEST-001/map"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)))
            .andExpect(jsonPath("$.data[0].zoneCode").value("WZ-PV-01"))
            .andReturn();
        assertFalse(mapRes.getResponse().getContentAsString().contains("Confidential Vendor Corp"));
    }

    @Test
    @DisplayName("Draft, unpublished, and invalid public identifiers return 404 or 400 safely")
    void unpublishedAndMalformedIdsBlocked() throws Exception {
        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-DRAFT-002"))
            .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-DRAFT-002/milestones"))
            .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/v1/projects/INF-PUB-DRAFT-002/map"))
            .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/public/v1/projects/bad$id!"))
            .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Role authorization, PM IDOR protection, and full Draft->Review->Approve->Publish workflow with audit log")
    void internalPublicationAuthorizationAndWorkflow() throws Exception {
        // Unauthenticated blocked
        mockMvc.perform(get("/api/v1/public-publications/project/" + uninitializedProject.getId()))
            .andExpect(status().isUnauthorized());

        // Vendor, Field Engineer, Finance blocked with 403
        mockMvc.perform(get("/api/v1/public-publications/project/" + uninitializedProject.getId())
                .header("Authorization", vendorToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/public-publications/project/" + uninitializedProject.getId())
                .header("Authorization", fieldToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/public-publications/project/" + uninitializedProject.getId())
                .header("Authorization", financeToken))
            .andExpect(status().isForbidden());

        // Unassigned PM2 blocked from PM1's project (IDOR prevention)
        mockMvc.perform(get("/api/v1/public-publications/project/" + uninitializedProject.getId())
                .header("Authorization", pm2Token))
            .andExpect(status().isForbidden());

        // Assigned PM1 saves Public Vision metadata draft
        String upsertBody = """
            {
              "publicTitle": "Bengaluru New Feeder Corridor Transparency",
              "publicSummary": "Public corridor enhancement and footpath continuity works in Indiranagar.",
              "publicAuthority": "BBMP",
              "cityLocality": "Bengaluru",
              "publicCategory": "ROAD_INFRASTRUCTURE",
              "featured": true,
              "featuredRank": 2,
              "showBudget": false,
              "progressDisclosureNote": "Milestones published upon physical QA signoff."
            }
            """;

        MvcResult savedDraft = mockMvc.perform(put("/api/v1/public-publications/project/" + uninitializedProject.getId())
                .header("Authorization", pm1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(upsertBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicationStatus").value("DRAFT"))
            .andReturn();

        String generatedPublicCode = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
            .readTree(savedDraft.getResponse().getContentAsString())
            .path("data").path("publicCode").asText();
        assertTrue(generatedPublicCode.startsWith("INF-PUB-"));

        // Submit for review -> Approve -> Publish -> Unpublish
        mockMvc.perform(patch("/api/v1/public-publications/project/" + uninitializedProject.getId() + "/transition")
                .header("Authorization", pm1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetStatus\":\"PENDING_REVIEW\",\"reason\":\"Ready for admin verification\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicationStatus").value("PENDING_REVIEW"));

        // Still hidden from public until PUBLISHED
        mockMvc.perform(get("/api/public/v1/projects/" + generatedPublicCode))
            .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/v1/public-publications/project/" + uninitializedProject.getId() + "/transition")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetStatus\":\"APPROVED\",\"reason\":\"Verified copy\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicationStatus").value("APPROVED"));

        mockMvc.perform(patch("/api/v1/public-publications/project/" + uninitializedProject.getId() + "/transition")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetStatus\":\"PUBLISHED\",\"reason\":\"Go live\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicationStatus").value("PUBLISHED"));

        // Now visible to public citizens
        mockMvc.perform(get("/api/public/v1/projects/" + generatedPublicCode))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.title").value("Bengaluru New Feeder Corridor Transparency"));

        // Audit events permanently recorded
        List<AuditEvent> events = auditEventRepository.findAll();
        assertTrue(events.stream().anyMatch(e -> "PUBLIC_VISION_STATUS_PUBLISHED".equals(e.getEventType())));

        // Unpublish removes public visibility cleanly
        mockMvc.perform(patch("/api/v1/public-publications/project/" + uninitializedProject.getId() + "/transition")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetStatus\":\"UNPUBLISHED\",\"reason\":\"Updating scope\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/public/v1/projects/" + generatedPublicCode))
            .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Invalid non-image uploads to Public Vision curation are rejected")
    void invalidMediaUploadRejected() throws Exception {
        MockMultipartFile scriptFile = new MockMultipartFile(
            "file",
            "payload.sh",
            "text/plain",
            "#!/bin/sh\necho bad".getBytes()
        );
        mockMvc.perform(multipart("/api/v1/public-publications/project/" + publishedProject.getId() + "/media/upload")
                .file(scriptFile)
                .param("mediaType", "APPROVED_ENGINEERING_RENDER")
                .param("title", "Disallowed script")
                .header("Authorization", adminToken))
            .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Authorized project registration can auto-initialize and publish interactive corridor demonstration media cleanly")
    void initializeProjectDemonstrationCreatesMediaTimelineAndPublishes() throws Exception {
        // Unauthorized roles cannot initialize demonstrations
        mockMvc.perform(post("/api/v1/public-publications/project/" + uninitializedProject.getId() + "/initialize-demo?publish=true")
                .header("Authorization", vendorToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/public-publications/project/" + uninitializedProject.getId() + "/initialize-demo?publish=true")
                .header("Authorization", financeToken))
            .andExpect(status().isForbidden());

        MvcResult initRes = mockMvc.perform(post("/api/v1/public-publications/project/" + uninitializedProject.getId() + "/initialize-demo?publish=true")
                .header("Authorization", adminToken))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.publicationStatus").value("PUBLISHED"))
            .andExpect(jsonPath("$.data.demonstration").value(true))
            .andExpect(jsonPath("$.data.mediaAssets", hasSize(3)))
            .andExpect(jsonPath("$.data.timelineEvents", hasSize(greaterThanOrEqualTo(2))))
            .andReturn();

        var rootNode = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
            .readTree(initRes.getResponse().getContentAsString())
            .path("data");
        String pubCode = rootNode.path("publicCode").asText();
        String firstMediaCode = rootNode.path("mediaAssets").get(0).path("publicMediaCode").asText();

        // Anonymous citizen can immediately open the published project demonstration & image stream
        mockMvc.perform(get("/api/public/v1/projects/" + pubCode))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.title").value("Bengaluru New Feeder Corridor"))
            .andExpect(jsonPath("$.data.demonstration").value(true));

        mockMvc.perform(get("/api/public/v1/media/" + firstMediaCode + "/content"))
            .andExpect(status().isOk())
            .andExpect(content().contentType("image/jpeg"));
    }

    @Test
    @DisplayName("Rate limiter enforces HTTP 429 on excessive bursts against /api/public/v1/**")
    void rateLimiterReturns429() throws Exception {
        rateLimitFilter.setLimitOverrideForTests(3);
        mockMvc.perform(get("/api/public/v1/overview")).andExpect(status().isOk());
        mockMvc.perform(get("/api/public/v1/overview")).andExpect(status().isOk());
        mockMvc.perform(get("/api/public/v1/overview")).andExpect(status().isOk());
        mockMvc.perform(get("/api/public/v1/overview"))
            .andExpect(status().isTooManyRequests())
            .andExpect(header().exists("Retry-After"));
    }
}
