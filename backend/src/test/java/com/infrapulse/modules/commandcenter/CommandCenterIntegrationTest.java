package com.infrapulse.modules.commandcenter;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.audit.AuditEventRepository;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.commandcenter.repository.AlertAcknowledgementRepository;
import com.infrapulse.modules.commandcenter.repository.DashboardPreferenceRepository;
import com.infrapulse.modules.commandcenter.repository.OperationalAlertRepository;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.finance.enums.AgreementStatus;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentPolicy;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.humanreview.entity.CorrectiveAction;
import com.infrapulse.modules.humanreview.model.CorrectiveActionStatus;
import com.infrapulse.modules.humanreview.model.CorrectiveActionType;
import com.infrapulse.modules.humanreview.model.ReviewPriority;
import com.infrapulse.modules.humanreview.repository.CorrectiveActionRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.entity.ProjectVendor;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.enums.ProjectType;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.quality.entity.QualityAssessment;
import com.infrapulse.modules.quality.entity.QualityInspectionTemplate;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.quality.model.FindingSeverity;
import com.infrapulse.modules.quality.repository.QualityAssessmentRepository;
import com.infrapulse.modules.quality.repository.QualityInspectionTemplateRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.ServiceCategory;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentPriority;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.enums.ReleaseStatus;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workdependency.entity.WorkTypeDependency;
import com.infrapulse.modules.workdependency.repository.WorkTypeDependencyRepository;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CommandCenterIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;

    @Autowired private UserRepository userRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectVendorRepository projectVendorRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private WorkAssignmentRepository workAssignmentRepository;
    @Autowired private WorkTypeDependencyRepository dependencyRepository;
    @Autowired private QualityInspectionTemplateRepository templateRepository;
    @Autowired private QualityAssessmentRepository qualityAssessmentRepository;
    @Autowired private CorrectiveActionRepository correctiveActionRepository;
    @Autowired private VendorAgreementRepository agreementRepository;
    @Autowired private ProjectMilestoneRepository milestoneRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerVendorAssociationRepository workerVendorRepository;
    @Autowired private WorkerCertificationRepository certificationRepository;
    @Autowired private WorkerSiteAccessRepository siteAccessRepository;
    @Autowired private WorkerIncidentRepository incidentRepository;
    @Autowired private OperationalAlertRepository alertRepository;
    @Autowired private AlertAcknowledgementRepository alertAckRepository;
    @Autowired private DashboardPreferenceRepository preferenceRepository;
    @Autowired private AuditEventRepository auditEventRepository;

    private User adminUser, pm1User, pm2User, vendor1User, vendor2User, fieldUser, financeUser;
    private String adminToken, pm1Token, pm2Token, vendor1Token, vendor2Token, fieldToken, financeToken;
    private Project project1, project2, project3Completed;
    private Vendor vendor1, vendor2;
    private WorkZone zone1, zone2;

    @BeforeEach
    void setUp() {
        cleanAll();

        adminUser = saveUser("Cmd Admin", "cmd.admin@test.com", UserRole.PLATFORM_ADMIN);
        pm1User = saveUser("Cmd PM One", "cmd.pm1@test.com", UserRole.PROJECT_MANAGER);
        pm2User = saveUser("Cmd PM Two", "cmd.pm2@test.com", UserRole.PROJECT_MANAGER);
        vendor1User = saveUser("Cmd Vendor One", "cmd.v1@test.com", UserRole.VENDOR);
        vendor2User = saveUser("Cmd Vendor Two", "cmd.v2@test.com", UserRole.VENDOR);
        fieldUser = saveUser("Cmd Field QA", "cmd.fe@test.com", UserRole.FIELD_ENGINEER);
        financeUser = saveUser("Cmd Finance", "cmd.fin@test.com", UserRole.FINANCE_OFFICER);

        adminToken = "Bearer " + jwtTokenProvider.generateAccessToken(adminUser);
        pm1Token = "Bearer " + jwtTokenProvider.generateAccessToken(pm1User);
        pm2Token = "Bearer " + jwtTokenProvider.generateAccessToken(pm2User);
        vendor1Token = "Bearer " + jwtTokenProvider.generateAccessToken(vendor1User);
        vendor2Token = "Bearer " + jwtTokenProvider.generateAccessToken(vendor2User);
        fieldToken = "Bearer " + jwtTokenProvider.generateAccessToken(fieldUser);
        financeToken = "Bearer " + jwtTokenProvider.generateAccessToken(financeUser);

        // Delayed active project 1 (managed by PM1)
        project1 = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "PRJ-CMD-101", "Chennai Metro Optical Corridor",
            "Main optical corridor", ProjectType.FIBER_OPTIC, "Chennai Metro",
            "South", "Tamil Nadu", "Chennai", "600040",
            LocalDate.now().minusMonths(4), LocalDate.now().minusDays(10),
            new BigDecimal("12000000.00"), ProjectStatus.ACTIVE, pm1User, adminUser
        ));

        // On-track active project 2 (managed by PM2)
        project2 = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "PRJ-CMD-202", "Bengaluru Smart Duct",
            "Smart city corridor", ProjectType.UTILITY, "BBMP",
            "South", "Karnataka", "Bengaluru Urban", "560001",
            LocalDate.now().minusMonths(1), LocalDate.now().plusMonths(5),
            new BigDecimal("8500000.00"), ProjectStatus.ACTIVE, pm2User, adminUser
        ));

        // Completed project 3 (managed by PM1)
        project3Completed = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "PRJ-CMD-303", "Kolkata Port Link",
            "Completed feeder duct", ProjectType.ROAD_INFRASTRUCTURE, "Port Trust",
            "East", "West Bengal", "Kolkata", "700043",
            LocalDate.now().minusMonths(6), LocalDate.now().minusMonths(1),
            new BigDecimal("4200000.00"), ProjectStatus.COMPLETED, pm1User, adminUser
        ));

        vendor1 = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "VND-CMD1", "Apex Civil Infra", "Rajesh",
            "apex@cmd.test", "+91 98001 11111", null, "Plot 1", "Chennai", "Chennai",
            "Tamil Nadu", "600040", "33AAACA1111A1Z1", "REG-C1", VendorStatus.ACTIVE,
            Set.of(ServiceCategory.TRENCHING, ServiceCategory.ROAD_RESURFACING), vendor1User, adminUser
        ));

        vendor2 = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "VND-CMD2", "Deccan Utility Grid", "Suresh",
            "deccan@cmd.test", "+91 98002 22222", null, "Plot 2", "Bengaluru", "Bengaluru",
            "Karnataka", "560001", "29AAACB2222B1Z2", "REG-C2", VendorStatus.ACTIVE,
            Set.of(ServiceCategory.UNDERGROUND_CABLE_INSTALLATION), vendor2User, adminUser
        ));

        projectVendorRepository.save(new ProjectVendor(project1, vendor1, adminUser, "Primary"));
        projectVendorRepository.save(new ProjectVendor(project2, vendor2, adminUser, "Primary"));
        projectVendorRepository.save(new ProjectVendor(project3Completed, vendor1, adminUser, "Completed"));

        zone1 = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), "WZ-CMD-01", project1, "Anna Nagar West Trench", "Zone 1",
            "600040", "Anna Nagar", "Chennai", "Tamil Nadu", new BigDecimal("13.0850"), new BigDecimal("80.2100"),
            ZoneStatus.ACTIVE, adminUser
        ));
        zone2 = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), "WZ-CMD-02", project2, "MG Road Spine", "Zone 2",
            "560001", "MG Road", "Bengaluru", "Karnataka", new BigDecimal("12.9756"), new BigDecimal("77.6066"),
            ZoneStatus.ACTIVE, adminUser
        ));

        // Dependency: TRENCHING -> ROAD_RESURFACING
        WorkTypeDependency dep = new WorkTypeDependency(
            UUID.randomUUID().toString(), project1, WorkType.TRENCHING, WorkType.ROAD_RESURFACING,
            AssignmentStatus.COMPLETED, true, true, 1, "Trenching required before resurfacing"
        );
        dependencyRepository.save(dep);

        // Assignment 1 (Awaiting inspection review in project1 / zone1 / vendor1)
        WorkAssignment a1 = new WorkAssignment(
            UUID.randomUUID().toString(), "INF-WA-CMD-1", project1, zone1, vendor1,
            WorkType.TRENCHING, "Primary Fiber Trench", "Excavation",
            LocalDate.now().minusDays(20), LocalDate.now().plusDays(10), AssignmentPriority.HIGH,
            AssignmentStatus.SUBMITTED_FOR_REVIEW, "Standard trench instructions", adminUser
        );
        a1.setActualStartDate(LocalDate.now().minusDays(18));
        workAssignmentRepository.save(a1);

        // Assignment 2 (Blocked resurfacing in project1 / zone1 / vendor1 because a1 not completed/released)
        WorkAssignment a2 = new WorkAssignment(
            UUID.randomUUID().toString(), "INF-WA-CMD-2", project1, zone1, vendor1,
            WorkType.ROAD_RESURFACING, "Road Asphalt Restoration", "Resurfacing",
            LocalDate.now().minusDays(5), LocalDate.now().plusDays(15), AssignmentPriority.MEDIUM,
            AssignmentStatus.ASSIGNED, "Resurface after release", adminUser
        );
        workAssignmentRepository.save(a2);

        // Assignment 3 (Completed in project2 / zone2 / vendor2)
        WorkAssignment a3 = new WorkAssignment(
            UUID.randomUUID().toString(), "INF-WA-CMD-3", project2, zone2, vendor2,
            WorkType.UNDERGROUND_CABLE_INSTALLATION, "Duct Pull Corridor", "Fiber pull",
            LocalDate.now().minusDays(15), LocalDate.now().plusDays(5), AssignmentPriority.LOW,
            AssignmentStatus.COMPLETED, "Completed pull", adminUser
        );
        a3.setActualEndDate(LocalDate.now().minusDays(2));
        workAssignmentRepository.save(a3);

        // Quality template + Failed Quality Assessment (2 fails for vendor1 to trigger REPEATED_QUALITY_FAILURE alert)
        QualityInspectionTemplate tpl = new QualityInspectionTemplate();
        tpl.setId(UUID.randomUUID().toString());
        tpl.setTemplateCode("TPL-CMD-01");
        tpl.setWorkType(WorkType.TRENCHING);
        tpl.setName("Trenching Inspection Spec");
        tpl.setVersion("1.0");
        templateRepository.save(tpl);

        QualityAssessment qa1 = new QualityAssessment();
        qa1.setId(UUID.randomUUID().toString());
        qa1.setAssessmentCode("QA-CMD-001");
        qa1.setAssignment(a1);
        qa1.setTemplate(tpl);
        qa1.setStatus(AssessmentStatus.FAIL);
        qa1.setCreatedBy(fieldUser);
        qualityAssessmentRepository.save(qa1);

        QualityAssessment qa2 = new QualityAssessment();
        qa2.setId(UUID.randomUUID().toString());
        qa2.setAssessmentCode("QA-CMD-002");
        qa2.setAssignment(a1);
        qa2.setTemplate(tpl);
        qa2.setRevisionNumber(2);
        qa2.setStatus(AssessmentStatus.FAIL);
        qa2.setCreatedBy(fieldUser);
        qualityAssessmentRepository.save(qa2);

        // Corrective Action (OPEN)
        CorrectiveAction ca = new CorrectiveAction();
        ca.setId(UUID.randomUUID().toString());
        ca.setActionCode("CA-CMD-001");
        ca.setAssessment(qa1);
        ca.setAssignment(a1);
        ca.setVendor(vendor1);
        ca.setAssignedInspector(fieldUser);
        ca.setActionType(CorrectiveActionType.REPAIR_OR_REWORK);
        ca.setDescription("Restore bedding sand cushion depth.");
        ca.setPriority(ReviewPriority.HIGH);
        ca.setSeverity(FindingSeverity.HIGH);
        ca.setStatus(CorrectiveActionStatus.OPEN);
        ca.setCreatedBy(fieldUser);
        correctiveActionRepository.save(ca);

        // Agreement + Pending Milestone in project1
        VendorAgreement ag = new VendorAgreement();
        ag.setId(UUID.randomUUID().toString());
        ag.setAgreementCode("AGR-CMD-01");
        ag.setProject(project1);
        ag.setVendor(vendor1);
        ag.setContractReference("CNT-2026-CMD1");
        ag.setContractValue(new BigDecimal("5000000.00"));
        ag.setStartDate(LocalDate.now().minusMonths(2));
        ag.setEndDate(LocalDate.now().plusMonths(4));
        ag.setStatus(AgreementStatus.ACTIVE);
        ag.setCreatedBy(adminUser);
        agreementRepository.save(ag);

        ProjectMilestone ms = new ProjectMilestone();
        ms.setId(UUID.randomUUID().toString());
        ms.setMilestoneCode("MLS-CMD-01");
        ms.setProject(project1);
        ms.setAgreement(ag);
        ms.setVendor(vendor1);
        ms.setName("Trenching Phase 1 Verification");
        ms.setMilestoneValue(new BigDecimal("1500000.00"));
        ms.setPlannedEndDate(LocalDate.now().minusDays(3));
        ms.setStatus(MilestoneStatus.PENDING_VERIFICATION);
        ms.setPaymentPolicy(PaymentPolicy.SINGLE_PAYMENT);
        ms.setCreatedBy(adminUser);
        milestoneRepository.save(ms);

        // WorkerTrust records: 1 approved on-site worker (vendor1), expired cert, 1 open incident
        Worker worker = new Worker();
        worker.setId(UUID.randomUUID().toString());
        worker.setWorkerCode("INF-WRK-CMD-001");
        worker.setFullName("Ramesh Kumar");
        worker.setMobileNumber("+91 97000 11111");
        worker.setCurrentStatus(WorkerStatus.ACTIVE_ON_SITE);
        worker.setJobRole("FIBER_TECH");
        worker.setCreatedBy(vendor1User);
        workerRepository.save(worker);

        WorkerVendorAssociation wva = new WorkerVendorAssociation();
        wva.setId(UUID.randomUUID().toString());
        wva.setWorker(worker);
        wva.setVendor(vendor1);
        wva.setAssociationStatus("ACTIVE");
        wva.setStartDate(LocalDate.now().minusDays(30));
        workerVendorRepository.save(wva);

        WorkerCertification cert = new WorkerCertification(worker, CertificationType.GENERAL_CONSTRUCTION_SAFETY, "NDMA", LocalDate.now().minusYears(1), LocalDate.now().minusDays(5));
        cert.setVerificationStatus(CertificationStatus.VERIFIED);
        certificationRepository.save(cert);

        WorkerSiteAccess siteEntry = new WorkerSiteAccess(worker, project1, zone1, Instant.now().minusSeconds(600), SiteAccessStatus.ALLOW_ENTRY, fieldUser, null);
        siteAccessRepository.save(siteEntry);

        WorkerIncident incident = new WorkerIncident("INC-CMD-001", project1, zone1, worker, IncidentType.SAFETY_VIOLATION, IncidentSeverity.HIGH, "Missing safety barricade near trench corner.", fieldUser);
        incidentRepository.save(incident);
    }

    @AfterEach
    void tearDown() {
        cleanAll();
    }

    private void cleanAll() {
        alertAckRepository.deleteAll();
        alertRepository.deleteAll();
        preferenceRepository.deleteAll();
        siteAccessRepository.deleteAll();
        incidentRepository.deleteAll();
        certificationRepository.deleteAll();
        workerVendorRepository.deleteAll();
        workerRepository.deleteAll();
        milestoneRepository.deleteAll();
        agreementRepository.deleteAll();
        correctiveActionRepository.deleteAll();
        qualityAssessmentRepository.deleteAll();
        templateRepository.deleteAll();
        workAssignmentRepository.deleteAll();
        dependencyRepository.deleteAll();
        projectVendorRepository.deleteAll();
        workZoneRepository.deleteAll();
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
    @DisplayName("Admin Command Center aggregates all 14 real DB KPIs, project/vendor metrics, and alerts")
    void adminSeesFull14KpisAndSyncedAlerts() throws Exception {
        mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.success").value(true))
            .andExpect(jsonPath("$.data.kpis.totalProjects").value(3))
            .andExpect(jsonPath("$.data.kpis.activeProjects").value(2))
            .andExpect(jsonPath("$.data.kpis.completedProjects").value(1))
            .andExpect(jsonPath("$.data.kpis.delayedProjects").value(1))
            .andExpect(jsonPath("$.data.kpis.totalWorkZones").value(2))
            .andExpect(jsonPath("$.data.kpis.activeVendors").value(2))
            .andExpect(jsonPath("$.data.kpis.approvedWorkers").value(1))
            .andExpect(jsonPath("$.data.kpis.workersOnSite").value(1))
            .andExpect(jsonPath("$.data.kpis.pendingInspections").value(1))
            .andExpect(jsonPath("$.data.kpis.failedInspections").value(2))
            .andExpect(jsonPath("$.data.kpis.blockedAssignments").value(1))
            .andExpect(jsonPath("$.data.kpis.pendingMilestoneApprovals").value(1))
            .andExpect(jsonPath("$.data.kpis.openSafetyIncidents").value(1))
            .andExpect(jsonPath("$.data.kpis.outstandingCorrectiveActions").value(1))
            .andExpect(jsonPath("$.data.projectPerformance", hasSize(3)))
            .andExpect(jsonPath("$.data.mapZones", hasSize(2)))
            .andExpect(jsonPath("$.data.vendorPerformance", hasSize(2)))
            .andExpect(jsonPath("$.data.alerts[*].category", hasItems(
                "PROJECT_DELAY", "DEPENDENCY_CONFLICT", "REPEATED_QUALITY_FAILURE", "DELAYED_MILESTONE", "SAFETY_INCIDENT", "EXPIRED_CERTIFICATION"
            )))
            .andExpect(jsonPath("$.data.syncMetadata.updateMode").value("CONTROLLED_POLLING"));
    }

    @Test
    @DisplayName("Filters narrow KPIs, map zones, project performance, and alerts accurately")
    void multiDimensionalFiltersWorkAcrossWidgets() throws Exception {
        mockMvc.perform(get("/api/v1/command-center/overview")
                .param("projectId", project2.getId())
                .param("pincode", "560001")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kpis.totalProjects").value(1))
            .andExpect(jsonPath("$.data.kpis.totalWorkZones").value(1))
            .andExpect(jsonPath("$.data.kpis.failedInspections").value(0))
            .andExpect(jsonPath("$.data.projectPerformance", hasSize(1)))
            .andExpect(jsonPath("$.data.projectPerformance[0].projectCode").value("PRJ-CMD-202"));
    }

    @Test
    @DisplayName("RBAC isolates Project Manager, Vendor, Field Engineer, and Finance metrics & alerts")
    void roleScopingAndPrivacyIsolationAreEnforced() throws Exception {
        // PM1 sees projects 1 and 3 (2 projects), not project 2
        mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", pm1Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kpis.totalProjects").value(2));

        // PM2 sees only project 2 (1 project) and zero open safety incidents from project 1
        mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", pm2Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kpis.totalProjects").value(1))
            .andExpect(jsonPath("$.data.kpis.openSafetyIncidents").value(0));

        // Vendor 2 sees only vendor 2 metrics/projects, not vendor 1's blocked trench or worker on site
        mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", vendor2Token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kpis.approvedWorkers").value(0))
            .andExpect(jsonPath("$.data.kpis.blockedAssignments").value(0))
            .andExpect(jsonPath("$.data.vendorPerformance", hasSize(1)))
            .andExpect(jsonPath("$.data.vendorPerformance[0].vendorCode").value("VND-CMD2"));

        // Finance Officer sees milestone approvals, ZERO worker incidents/on-site headcounts, and NO safety/access alerts
        mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", financeToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kpis.pendingMilestoneApprovals").value(1))
            .andExpect(jsonPath("$.data.kpis.workersOnSite").value(0))
            .andExpect(jsonPath("$.data.kpis.openSafetyIncidents").value(0))
            .andExpect(jsonPath("$.data.alerts[*].category", not(hasItem("SAFETY_INCIDENT"))))
            .andExpect(jsonPath("$.data.alerts[*].category", not(hasItem("WORKER_ACCESS_VIOLATION"))))
            .andExpect(jsonPath("$.data.roleSection.role").value("FINANCE_OFFICER"));

        // Field Engineer gets site operations & safety data cleanly
        mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kpis.workersOnSite").value(1))
            .andExpect(jsonPath("$.data.kpis.openSafetyIncidents").value(1));
    }

    @Test
    @DisplayName("Alert acknowledge/resolve persists audit trail and blocks unauthorized cross-PM or Vendor IDOR")
    void alertWorkflowEnforcesAuthorizationAndPersistsHistory() throws Exception {
        MvcResult overviewRes = mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andReturn();

        JsonNode alerts = objectMapper.readTree(overviewRes.getResponse().getContentAsString())
            .path("data").path("alerts");

        String project1DelayAlertId = null;
        for (JsonNode n : alerts) {
            if ("PROJECT_DELAY".equals(n.path("category").asText())
                && project1.getId().equals(n.path("projectId").asText())) {
                project1DelayAlertId = n.path("id").asText();
                break;
            }
        }
        assertNotNull(project1DelayAlertId);

        // Cross-PM IDOR: PM2 cannot acknowledge/resolve PM1's alert
        mockMvc.perform(post("/api/v1/command-center/alerts/{id}/acknowledge", project1DelayAlertId)
                .header("Authorization", pm2Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"comment\":\"Unauthorized cross-PM check\"}"))
            .andExpect(status().isForbidden());

        // Vendor cannot resolve alerts
        mockMvc.perform(post("/api/v1/command-center/alerts/{id}/resolve", project1DelayAlertId)
                .header("Authorization", vendor1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"comment\":\"Unauthorized vendor resolve\"}"))
            .andExpect(status().isForbidden());

        // Blank resolution comment rejected with 400
        mockMvc.perform(post("/api/v1/command-center/alerts/{id}/resolve", project1DelayAlertId)
                .header("Authorization", pm1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"comment\":\"   \"}"))
            .andExpect(status().isBadRequest());

        // Authorized PM1 acknowledges & then resolves alert
        mockMvc.perform(post("/api/v1/command-center/alerts/{id}/acknowledge", project1DelayAlertId)
                .header("Authorization", pm1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"comment\":\"Reviewed corridor variance with contractor.\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("ACKNOWLEDGED"))
            .andExpect(jsonPath("$.data.resolutionHistory", hasSize(2)));

        mockMvc.perform(post("/api/v1/command-center/alerts/{id}/resolve", project1DelayAlertId)
                .header("Authorization", pm1Token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"comment\":\"Schedule recovery directive issued and logged.\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("RESOLVED"))
            .andExpect(jsonPath("$.data.resolutionNotes").value("Schedule recovery directive issued and logged."))
            .andExpect(jsonPath("$.data.resolutionHistory", hasSize(3)));

        assertFalse(auditEventRepository.findAll().isEmpty());
    }

    @Test
    @DisplayName("Dashboard preferences persist across GET and PUT per user")
    void dashboardPreferencesPersistInDatabase() throws Exception {
        String updateJson = """
            {
              "defaultProjectId": "%s",
              "autoRefreshEnabled": false,
              "refreshIntervalSeconds": 120,
              "compactKpis": true,
              "preferredMapLayer": "INCIDENTS"
            }
            """.formatted(project1.getId());

        mockMvc.perform(put("/api/v1/command-center/preferences")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(updateJson))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.defaultProjectId").value(project1.getId()))
            .andExpect(jsonPath("$.data.autoRefreshEnabled").value(false))
            .andExpect(jsonPath("$.data.refreshIntervalSeconds").value(120))
            .andExpect(jsonPath("$.data.compactKpis").value(true))
            .andExpect(jsonPath("$.data.preferredMapLayer").value("INCIDENTS"));

        mockMvc.perform(get("/api/v1/command-center/preferences")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.refreshIntervalSeconds").value(120))
            .andExpect(jsonPath("$.data.preferredMapLayer").value("INCIDENTS"));
    }

    @Test
    @DisplayName("Unauthenticated requests to Command Center endpoints are rejected with 401")
    void unauthenticatedRequestsBlocked() throws Exception {
        mockMvc.perform(get("/api/v1/command-center/overview"))
            .andExpect(status().isUnauthorized());
    }
}
