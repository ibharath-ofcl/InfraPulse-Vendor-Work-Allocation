package com.infrapulse.modules.e2e;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.evidence.model.EvidenceCategory;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.humanreview.model.MeasurementUnit;
import com.infrapulse.modules.humanreview.model.PhysicalMeasurementType;
import com.infrapulse.modules.quality.entity.QualityInspectionCriterion;
import com.infrapulse.modules.quality.entity.QualityInspectionTemplate;
import com.infrapulse.modules.quality.model.CriterionCategory;
import com.infrapulse.modules.quality.model.FindingSeverity;
import com.infrapulse.modules.quality.repository.QualityInspectionCriterionRepository;
import com.infrapulse.modules.quality.repository.QualityInspectionTemplateRepository;
import com.infrapulse.modules.smartbid.entity.VendorEquipmentAsset;
import com.infrapulse.modules.smartbid.enums.EquipmentAvailabilityStatus;
import com.infrapulse.modules.smartbid.enums.EquipmentOwnershipType;
import com.infrapulse.modules.smartbid.repository.VendorEquipmentAssetRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.ServiceCategory;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Module 19 + Module 14.4 Workflow D:
 * Executes the complete 15-step five-portal lifecycle against a file-backed database and disk upload directories,
 * forces full Spring ApplicationContext shutdown (@DirtiesContext), boots a fresh second ApplicationContext
 * against the exact same persisted files, and verifies zero relational/binary/audit/notification loss.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class MasterLifecycleRestartPersistenceIntegrationTest {

    private static final Path PERSIST_ROOT;
    static {
        try {
            PERSIST_ROOT = Files.createTempDirectory("infrapulse_stage8_restart_");
        } catch (IOException e) {
            throw new IllegalStateException("Failed to create Stage 8 persistence temp dir", e);
        }
    }

    private static int contextOneIdentityHash = 0;
    private static String persistedProjectId;
    private static String persistedProjectCode;
    private static String persistedTenderId;
    private static String persistedAwardId;
    private static String persistedWorkerId;
    private static String persistedWorkZoneId;
    private static String persistedAssignmentId;
    private static String persistedEvidence1Id;
    private static byte[] persistedEvidence1Bytes;
    private static String persistedEvidence1Sha256;
    private static String persistedAssessmentId;
    private static String persistedReviewId;
    private static String persistedMilestoneId;
    private static String persistedPaymentAuthId;
    private static String persistedPublicCode;
    private static String persistedAdminEmail;
    private static String persistedVendorAEmail;
    private static String persistedPmEmail;

    @DynamicPropertySource
    static void configurePersistentStorage(DynamicPropertyRegistry registry) {
        String dbFile = PERSIST_ROOT.resolve("stage8_master_db").toAbsolutePath().toString();
        String seqInit = String.join("\\;",
            "CREATE SEQUENCE IF NOT EXISTS work_assignment_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS work_evidence_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS ai_inference_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS quality_assessment_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS human_review_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS corrective_action_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS measurement_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS agreement_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS milestone_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS payment_request_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS payment_auth_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS financial_txn_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS audit_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS report_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS worker_code_seq START WITH 100001",
            "CREATE SEQUENCE IF NOT EXISTS worker_incident_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS public_project_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS public_media_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS worker_kyc_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS worker_shift_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS worker_auth_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS smartbid_tender_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS smartbid_bid_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS smartbid_award_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS smartbid_validation_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS smartbid_anomaly_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS smartbid_deviation_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS citizen_report_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS file_object_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS ai_async_job_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS facility_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS facility_issue_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS scheme_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS checklist_seq START WITH 1001",
            "CREATE SEQUENCE IF NOT EXISTS welfare_notif_seq START WITH 1001"
        );
        registry.add("spring.datasource.url", () -> "jdbc:h2:file:" + dbFile + ";MODE=PostgreSQL;INIT=" + seqInit + ";");
        registry.add("spring.datasource.driver-class-name", () -> "org.h2.Driver");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "update");
        registry.add("evidence.storage.provider", () -> "LOCAL");
        registry.add("evidence.storage.local-dir", () -> PERSIST_ROOT.resolve("uploads/evidence").toString());
        registry.add("workertrust.storage.local-dir", () -> PERSIST_ROOT.resolve("uploads/workertrust").toString());
        registry.add("workertrust.storage.encryption-key", () -> "stage8-dedicated-worker-vault-key-32b!");
        registry.add("smartbid.storage.local-dir", () -> PERSIST_ROOT.resolve("uploads/smartbid").toString());
        registry.add("contract.storage.local-dir", () -> PERSIST_ROOT.resolve("uploads/contracts").toString());
    }

    @AfterAll
    static void cleanupPersistenceTempDir() throws IOException {
        if (Files.exists(PERSIST_ROOT)) {
            try (var walk = Files.walk(PERSIST_ROOT)) {
                walk.sorted(Comparator.reverseOrder()).forEach(path -> {
                    try {
                        Files.deleteIfExists(path);
                    } catch (IOException ignored) {
                    }
                });
            }
        }
    }

    @Autowired private ApplicationContext applicationContext;
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private VendorEquipmentAssetRepository equipmentAssetRepository;
    @Autowired private QualityInspectionTemplateRepository templateRepository;
    @Autowired private QualityInspectionCriterionRepository criterionRepository;
    @Autowired private ProjectMilestoneRepository milestoneRepository;

    @Test
    @Order(1)
    @DirtiesContext(methodMode = DirtiesContext.MethodMode.AFTER_METHOD)
    void steps01To14_executeCompleteFivePortalLifecycleAndPersistToDisk() throws Exception {
        contextOneIdentityHash = System.identityHashCode(applicationContext);
        String suffix = UUID.randomUUID().toString().substring(0, 6);

        // Prepare five-portal users & two registered contractors
        persistedAdminEmail = "m19.admin." + suffix + "@infrapulse.gov.in";
        persistedPmEmail = "m19.pm." + suffix + "@infrapulse.gov.in";
        persistedVendorAEmail = "m19.vendora." + suffix + "@example.com";

        User admin = saveUser(persistedAdminEmail, "M19 Platform Admin", UserRole.PLATFORM_ADMIN);
        User pm = saveUser(persistedPmEmail, "M19 Project Manager", UserRole.PROJECT_MANAGER);
        User finance = saveUser("m19.fin." + suffix + "@infrapulse.gov.in", "M19 Finance Officer", UserRole.FINANCE_OFFICER);
        User field = saveUser("m19.field." + suffix + "@infrapulse.gov.in", "M19 Field Engineer", UserRole.FIELD_ENGINEER);
        User vendorUserA = saveUser(persistedVendorAEmail, "M19 Winning Contractor", UserRole.VENDOR);
        User vendorUserB = saveUser("m19.vendorb." + suffix + "@example.com", "M19 RunnerUp Contractor", UserRole.VENDOR);

        String adminToken = "Bearer " + jwtTokenProvider.generateAccessToken(admin);
        String pmToken = "Bearer " + jwtTokenProvider.generateAccessToken(pm);
        String financeToken = "Bearer " + jwtTokenProvider.generateAccessToken(finance);
        String fieldToken = "Bearer " + jwtTokenProvider.generateAccessToken(field);
        String vendorAToken = "Bearer " + jwtTokenProvider.generateAccessToken(vendorUserA);
        String vendorBToken = "Bearer " + jwtTokenProvider.generateAccessToken(vendorUserB);

        Vendor vendorA = vendorRepository.save(new Vendor(
            null, "VND-M19A-" + suffix, "Apex Civil Works", "Arjun Rao",
            "apex." + suffix + "@example.com", "+919900011001", null,
            "Anna Salai", "Chennai", "Chennai", "Tamil Nadu", "600002",
            "33AAAAA1111A1Z1", "CIN-M19A-" + suffix, VendorStatus.ACTIVE,
            Set.of(ServiceCategory.TRENCHING, ServiceCategory.ROAD_RESURFACING), vendorUserA, admin
        ));
        Vendor vendorB = vendorRepository.save(new Vendor(
            null, "VND-M19B-" + suffix, "RapidInfra Builders", "Vikram Sethi",
            "rapid." + suffix + "@example.com", "+919900022002", null,
            "Guindy", "Chennai", "Chennai", "Tamil Nadu", "600032",
            "33BBBBB2222B1Z2", "CIN-M19B-" + suffix, VendorStatus.ACTIVE,
            Set.of(ServiceCategory.TRENCHING, ServiceCategory.ROAD_RESURFACING), vendorUserB, admin
        ));

        VendorEquipmentAsset eqA = new VendorEquipmentAsset();
        eqA.setVendor(vendorA);
        eqA.setEquipmentCode("EQ-M19A-" + suffix);
        eqA.setEquipmentName("Hydraulic Trencher M19");
        eqA.setEquipmentCategory("EXCAVATOR");
        eqA.setOwnershipType(EquipmentOwnershipType.OWNED);
        eqA.setOwnershipVerified(true);
        eqA.setAvailabilityStatus(EquipmentAvailabilityStatus.AVAILABLE);
        eqA = equipmentAssetRepository.save(eqA);

        // STEP 1 — Admin creates Infrastructure Project + DAG rule (TRENCHING -> ROAD_RESURFACING)
        Map<String, Object> createProjectBody = Map.ofEntries(
            Map.entry("projectName", "Chennai Smart Corridor Renewal " + suffix),
            Map.entry("description", "Full lifecycle verification corridor with underground conduits and resurfacing"),
            Map.entry("projectType", "ROAD_INFRASTRUCTURE"),
            Map.entry("clientName", "Greater Chennai Municipal Authority"),
            Map.entry("region", "South"),
            Map.entry("state", "Tamil Nadu"),
            Map.entry("district", "Chennai"),
            Map.entry("primaryPincode", "600002"),
            Map.entry("startDate", LocalDate.now().minusDays(2).toString()),
            Map.entry("targetEndDate", LocalDate.now().plusDays(120).toString()),
            Map.entry("budget", new BigDecimal("5000000.00")),
            Map.entry("projectManagerId", pm.getId())
        );
        MvcResult projRes = mockMvc.perform(post("/api/v1/projects")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createProjectBody)))
            .andExpect(status().isCreated())
            .andReturn();
        JsonNode projData = objectMapper.readTree(projRes.getResponse().getContentAsString()).path("data");
        persistedProjectId = projData.path("id").asText();
        persistedProjectCode = projData.path("projectCode").asText();

        mockMvc.perform(post("/api/v1/work-dependencies")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", persistedProjectId,
                    "predecessorWorkType", "TRENCHING",
                    "successorWorkType", "ROAD_RESURFACING",
                    "requiredPredecessorStatus", "COMPLETED",
                    "requiresReleaseApproval", true,
                    "isActive", true,
                    "priority", 1,
                    "description", "Excavation and conduits must be cleared before resurfacing"
                ))))
            .andExpect(status().isCreated());

        // STEP 2 — Admin creates & publishes SmartBid Tender
        String deadlineIso = Instant.now().plus(14, ChronoUnit.DAYS).toString();
        Map<String, Object> tenderReq = new LinkedHashMap<>();
        tenderReq.put("title", "Smart Corridor Execution Tender " + suffix);
        tenderReq.put("projectName", "Chennai Smart Corridor Renewal " + suffix);
        tenderReq.put("projectId", persistedProjectId);
        tenderReq.put("departmentName", "Municipal Roads Dept");
        tenderReq.put("category", "ROAD_RESURFACING");
        tenderReq.put("location", "Mount Road Sector 2");
        tenderReq.put("state", "Tamil Nadu");
        tenderReq.put("district", "Chennai");
        tenderReq.put("pinCode", "600002");
        tenderReq.put("estimatedBudget", new BigDecimal("5000000.00"));
        tenderReq.put("expectedDurationDays", 90);
        tenderReq.put("submissionDeadline", deadlineIso);
        tenderReq.put("evaluationPolicyType", "QCBS");
        tenderReq.put("boqItems", List.of(Map.of(
            "itemNumber", "1",
            "description", "Utility Trenching & Bituminous Surface",
            "category", "CIVIL",
            "unit", "Metres",
            "requiredQuantity", 200,
            "estimatedUnitPrice", 15000,
            "mandatory", true
        )));
        tenderReq.put("resourceRequirements", List.of(
            Map.of("resourceCategory", "WORKFORCE", "resourceType", "Workers", "minimumQuantity", 1, "unit", "workers", "mandatory", true),
            Map.of("resourceCategory", "EQUIPMENT", "resourceType", "Excavator", "minimumQuantity", 1, "unit", "units", "mandatory", true)
        ));
        tenderReq.put("evaluationCriteria", List.of(
            Map.of("criterionName", "Financial", "criterionCategory", "FINANCIAL_COMPETITIVENESS", "weight", new BigDecimal("50.00"), "scoringMethod", "LOWEST_RATIO"),
            Map.of("criterionName", "Technical", "criterionCategory", "TECHNICAL_COMPLIANCE", "weight", new BigDecimal("50.00"), "scoringMethod", "METHODOLOGY")
        ));

        MvcResult createTenderRes = mockMvc.perform(post("/api/smartbid/tenders")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(tenderReq)))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode tenderData = objectMapper.readTree(createTenderRes.getResponse().getContentAsString()).path("data");
        persistedTenderId = tenderData.path("id").asText();
        String boqItemId = tenderData.path("boqItems").get(0).path("id").asText();

        mockMvc.perform(post("/api/smartbid/tenders/" + persistedTenderId + "/publish")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("OPEN_FOR_BIDDING"));

        // STEP 3 — Two Contractors submit competitive bids (and bidder isolation holds)
        String bidAId = submitBid(vendorAToken, persistedTenderId, boqItemId, eqA, new BigDecimal("14000.00"), 85);
        String bidBId = submitBid(vendorBToken, persistedTenderId, boqItemId, null, new BigDecimal("16500.00"), 95);
        mockMvc.perform(get("/api/smartbid/bids/" + bidBId).header("Authorization", vendorAToken))
            .andExpect(status().isForbidden());

        // STEP 4 — PM technical evaluation, Finance opening & evaluation, Field QA resource check
        mockMvc.perform(post("/api/smartbid/tenders/" + persistedTenderId + "/committee/coi")
                .header("Authorization", pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"conflictOfInterestDeclared\":false,\"coiDeclarationNotes\":\"Clean COI check\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/smartbid/bids/" + bidAId + "/technical-evaluation")
                .header("Authorization", pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"QUALIFIED\",\"remarks\":\"Verified equipment and safety methodology\",\"overrideApplied\":false}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/smartbid/tenders/" + persistedTenderId + "/financial-opening")
                .header("Authorization", financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"remarks\":\"Scheduled envelope opening\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/smartbid/bids/" + bidAId + "/financial-evaluation")
                .header("Authorization", financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"SHORTLISTED\",\"remarks\":\"Competitive L1/QCBS cost aligned with budget\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/smartbid/bids/" + bidAId + "/resource-analysis")
                .header("Authorization", fieldToken))
            .andExpect(status().isOk());

        // STEP 5 — PM recommends & Admin awards contract to Vendor A
        mockMvc.perform(post("/api/smartbid/tenders/" + persistedTenderId + "/award-recommendation")
                .header("Authorization", pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"recommendedBidId\":\"" + bidAId + "\",\"justification\":\"Best combined technical & cost score\"}"))
            .andExpect(status().isOk());

        MvcResult awardRes = mockMvc.perform(post("/api/smartbid/tenders/" + persistedTenderId + "/award")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "selectedBidId", bidAId,
                    "decision", "APPROVED",
                    "justification", "Final award approved by Procuring Authority",
                    "linkExistingProjectId", persistedProjectId
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("APPROVED"))
            .andReturn();
        persistedAwardId = objectMapper.readTree(awardRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // STEP 8a — PM creates PIN-code WorkZone for Corridor
        MvcResult zoneRes = mockMvc.perform(post("/api/v1/work-zones")
                .header("Authorization", pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", persistedProjectId,
                    "zoneName", "Corridor Sector A " + suffix,
                    "description", "Primary trenching segment",
                    "pincode", "600002",
                    "locality", "Anna Salai",
                    "district", "Chennai",
                    "state", "Tamil Nadu",
                    "centerLatitude", 13.0674,
                    "centerLongitude", 80.2640
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        persistedWorkZoneId = objectMapper.readTree(zoneRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // STEP 6 — WorkerTrust: Vendor registers worker, PM approves, assigns to project/zone, generates QR badge
        MvcResult wrkRes = mockMvc.perform(post("/api/v1/workertrust/workers")
                .header("Authorization", vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "fullName", "Karthik Subramanian",
                    "mobileNumber", "+9198400" + String.format("%05d", Math.abs(suffix.hashCode()) % 100000),
                    "jobRole", "SENIOR_TECHNICIAN",
                    "vendorId", vendorA.getId(),
                    "consentGranted", true,
                    "verificationMethod", "MANUAL_REVIEW",
                    "verificationReference", "KYC-REF-" + suffix
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        JsonNode workerNode = objectMapper.readTree(wrkRes.getResponse().getContentAsString()).path("data");
        persistedWorkerId = workerNode.path("id").asText();
        String workerCode = workerNode.path("workerCode").asText();

        mockMvc.perform(post("/api/v1/workertrust/workers/" + persistedWorkerId + "/approval")
                .header("Authorization", pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVED\",\"reason\":\"Verified safety & ID clearance\"}"))
            .andExpect(status().isOk());

        MvcResult certRes = mockMvc.perform(post("/api/v1/workertrust/workers/" + persistedWorkerId + "/certifications")
                .header("Authorization", vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "certificationType", "EXCAVATION_SAFETY",
                    "issuingAuthority", "National Construction Safety Council",
                    "certificateNumber", "EXC-" + suffix,
                    "issueDate", LocalDate.now().minusDays(30).toString(),
                    "expiryDate", LocalDate.now().plusYears(1).toString(),
                    "documentReference", "CERT-REF-" + suffix
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String certId = objectMapper.readTree(certRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(patch("/api/v1/workertrust/certifications/" + certId + "/verify")
                .param("status", "VERIFIED")
                .header("Authorization", pmToken))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/workers/" + persistedWorkerId + "/assignments")
                .header("Authorization", vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", persistedProjectId,
                    "workZoneId", persistedWorkZoneId,
                    "startDate", LocalDate.now().toString(),
                    "endDate", LocalDate.now().plusDays(30).toString(),
                    "requiredRole", "TRENCH_TECH"
                ))))
            .andExpect(status().isCreated());

        // STEP 7 — Field Engineer performs pre-shift QR badge check & site entry check-in
        mockMvc.perform(get("/api/v1/workertrust/workers/" + persistedWorkerId + "/qr-badge")
                .header("Authorization", fieldToken))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "tokenOrWorkerCode", workerCode,
                    "projectId", persistedProjectId,
                    "workZoneId", persistedWorkZoneId,
                    "deviceReference", "GATE-SCANNER-M19",
                    "gpsLatitude", 13.0674,
                    "gpsLongitude", 80.2640,
                    "locationSource", "MOBILE_GPS"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(true));

        // STEP 8b — PM enforces DAG (blocks ROAD_RESURFACING) and allocates TRENCHING
        mockMvc.perform(post("/api/v1/work-assignments")
                .header("Authorization", pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", persistedProjectId,
                    "workZoneId", persistedWorkZoneId,
                    "vendorId", vendorA.getId(),
                    "workType", "ROAD_RESURFACING",
                    "title", "Blocked Premature Resurfacing",
                    "plannedStartDate", LocalDate.now().toString(),
                    "targetEndDate", LocalDate.now().plusDays(10).toString()
                ))))
            .andExpect(status().isBadRequest());

        MvcResult waRes = mockMvc.perform(post("/api/v1/work-assignments")
                .header("Authorization", pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", persistedProjectId,
                    "workZoneId", persistedWorkZoneId,
                    "vendorId", vendorA.getId(),
                    "workType", "TRENCHING",
                    "title", "Corridor Utility Trenching Section 1",
                    "plannedStartDate", LocalDate.now().toString(),
                    "targetEndDate", LocalDate.now().plusDays(15).toString()
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        persistedAssignmentId = objectMapper.readTree(waRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // STEP 9 — Vendor accepts, starts, uploads 3 visually distinct JPEGs across all phases, and submits for review
        for (String nextStatus : List.of("ACCEPTED", "IN_PROGRESS")) {
            mockMvc.perform(patch("/api/v1/work-assignments/" + persistedAssignmentId + "/status")
                    .header("Authorization", vendorAToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"status\":\"" + nextStatus + "\",\"reason\":\"Lifecycle execution\"}"))
                .andExpect(status().isOk());
        }

        persistedEvidence1Bytes = generateTestJpeg(120, 90, Color.ORANGE, 0);
        persistedEvidence1Sha256 = sha256Hex(persistedEvidence1Bytes);
        byte[] img2Bytes = generateTestJpeg(120, 90, Color.BLUE, 1);
        byte[] img3Bytes = generateTestJpeg(120, 90, Color.GREEN, 2);

        MockMultipartFile jpg1 = new MockMultipartFile("files", "trench_before.jpg", "image/jpeg", persistedEvidence1Bytes);
        MvcResult ev1Res = mockMvc.perform(multipart("/api/v1/work-assignments/" + persistedAssignmentId + "/evidence")
                .file(jpg1)
                .param("category", EvidenceCategory.BEFORE_WORK.name())
                .param("description", "Initial trench excavation verification")
                .param("latitude", "13.0674")
                .param("longitude", "80.2640")
                .header("Authorization", vendorAToken))
            .andExpect(status().isCreated())
            .andReturn();
        persistedEvidence1Id = objectMapper.readTree(ev1Res.getResponse().getContentAsString()).path("data").get(0).path("id").asText();

        MockMultipartFile jpg2 = new MockMultipartFile("files", "trench_wip.jpg", "image/jpeg", img2Bytes);
        mockMvc.perform(multipart("/api/v1/work-assignments/" + persistedAssignmentId + "/evidence")
                .file(jpg2)
                .param("category", EvidenceCategory.WORK_IN_PROGRESS.name())
                .param("description", "Conduit bedding layer in place")
                .param("latitude", "13.0674")
                .param("longitude", "80.2640")
                .header("Authorization", vendorAToken))
            .andExpect(status().isCreated());

        MockMultipartFile jpg3 = new MockMultipartFile("files", "trench_after.jpg", "image/jpeg", img3Bytes);
        mockMvc.perform(multipart("/api/v1/work-assignments/" + persistedAssignmentId + "/evidence")
                .file(jpg3)
                .param("category", EvidenceCategory.AFTER_WORK.name())
                .param("description", "Completed backfill and safety surface check")
                .param("latitude", "13.0674")
                .param("longitude", "80.2640")
                .header("Authorization", vendorAToken))
            .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/v1/work-assignments/" + persistedAssignmentId + "/status")
                .header("Authorization", vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"SUBMITTED_FOR_REVIEW\",\"reason\":\"Ready for QA inspection\"}"))
            .andExpect(status().isOk());

        // STEP 10 — Seed inspection template & trigger AI Quality Assessment
        ensureTrenchTemplate(suffix);
        MvcResult qaRes = mockMvc.perform(post("/api/v1/work-assignments/" + persistedAssignmentId + "/quality-assessments")
                .header("Authorization", fieldToken))
            .andExpect(status().isOk())
            .andReturn();
        persistedAssessmentId = objectMapper.readTree(qaRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // STEP 11 — Field QA creates/fetches Human Review, records Physical Measurement, and Approves
        MvcResult revRes = mockMvc.perform(post("/api/v1/quality/assessments/" + persistedAssessmentId + "/human-review")
                .header("Authorization", fieldToken))
            .andExpect(status().isOk())
            .andReturn();
        persistedReviewId = objectMapper.readTree(revRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/quality/assessments/" + persistedAssessmentId + "/measurements")
                .header("Authorization", fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "measurementType", PhysicalMeasurementType.TRENCH_DEPTH.name(),
                    "measuredValue", 1.30,
                    "unit", MeasurementUnit.METERS.name(),
                    "specificationReference", "IRC-SPEC-TRENCH",
                    "minAcceptableValue", 1.20,
                    "maxAcceptableValue", 1.50,
                    "remarks", "Calibrated laser rod measurement passed"
                ))))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/human-reviews/" + persistedReviewId + "/decisions")
                .header("Authorization", fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decisionType\":\"APPROVED\",\"reason\":\"Physical depth and 2-stage photos verified\",\"comments\":\"Released for milestone settlement\"}"))
            .andExpect(status().isCreated());

        // STEP 12 — Finance Milestone association, eligibility, invoice submission & Payment Authorization
        List<ProjectMilestone> projectMilestones = milestoneRepository.findByProjectIdOrderBySequenceNumberAsc(persistedProjectId);
        assertThat(projectMilestones).isNotEmpty();
        ProjectMilestone milestone = projectMilestones.get(0);
        persistedMilestoneId = milestone.getId();

        MvcResult msDetailRes = mockMvc.perform(get("/api/v1/milestones/" + persistedMilestoneId)
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode msAssignments = objectMapper.readTree(msDetailRes.getResponse().getContentAsString())
            .path("data").path("assignments");
        for (JsonNode existingAsg : msAssignments) {
            mockMvc.perform(delete("/api/v1/milestones/" + persistedMilestoneId + "/assignments/" + existingAsg.path("id").asText())
                    .header("Authorization", adminToken))
                .andExpect(status().isOk());
        }

        mockMvc.perform(post("/api/v1/milestones/" + persistedMilestoneId + "/assignments")
                .header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("assignmentIds", List.of(persistedAssignmentId)))))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/milestones/" + persistedMilestoneId + "/eligibility")
                .header("Authorization", financeToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eligible").value(true));

        MvcResult prRes = mockMvc.perform(post("/api/v1/payment-requests/milestone/" + persistedMilestoneId)
                .header("Authorization", vendorAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "invoiceNumber", "INV-M19-" + suffix,
                    "invoiceDate", LocalDate.now().toString(),
                    "requestedAmount", milestone.getMilestoneValue(),
                    "currency", milestone.getCurrency(),
                    "description", "Corridor trenching milestone invoice"
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String prId = objectMapper.readTree(prRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/finance/payment-requests/" + prId + "/verify-invoice")
                .header("Authorization", financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"verificationStatus\":\"VERIFIED\",\"verificationReason\":\"Invoice matched to approved milestone\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/finance/payment-requests/" + prId + "/decisions")
                .header("Authorization", financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "decisionType", "APPROVE",
                    "approvedAmount", milestone.getMilestoneValue(),
                    "reason", "Verified deliverables",
                    "comments", "Approved for escrow release"
                ))))
            .andExpect(status().isOk());

        MvcResult authRes = mockMvc.perform(post("/api/v1/finance/payment-requests/" + prId + "/authorize")
                .header("Authorization", financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "idempotencyKey", "M19-IDEMP-" + suffix,
                    "authorizedAmount", milestone.getMilestoneValue()
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("AUTHORIZED"))
            .andReturn();
        persistedPaymentAuthId = objectMapper.readTree(authRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // STEP 13 — Admin publishes project progress to Public Vision & anonymous visitor queries it
        MvcResult pubInitRes = mockMvc.perform(post("/api/v1/public-publications/project/" + persistedProjectId + "/initialize-demo")
                .param("publish", "true")
                .header("Authorization", adminToken))
            .andExpect(status().isCreated())
            .andReturn();
        persistedPublicCode = objectMapper.readTree(pubInitRes.getResponse().getContentAsString()).path("data").path("publicCode").asText();

        mockMvc.perform(get("/api/public/v1/projects/" + persistedPublicCode))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicId").value(persistedPublicCode));

        // STEP 14 — Command Center overview, Analytics & Audit Integrity Verification
        mockMvc.perform(get("/api/v1/command-center/overview").header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kpis.totalProjects").isNumber());

        mockMvc.perform(get("/api/v1/analytics/dashboard/summary").header("Authorization", adminToken))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/audit-events/integrity/verify")
                .param("chainScope", "GLOBAL")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("VALID"))
            .andExpect(jsonPath("$.data.invalidEventsCount").value(0));
    }

    @Test
    @Order(2)
    void step15_afterFullContextRestartAllEntitiesFilesAuditAndNotificationsSurviveIntact() throws Exception {
        // Prove a completely fresh Spring ApplicationContext booted after @DirtiesContext teardown
        int contextTwoHash = System.identityHashCode(applicationContext);
        assertThat(contextTwoHash).isNotEqualTo(contextOneIdentityHash);

        User persistedAdmin = userRepository.findByEmail(persistedAdminEmail).orElseThrow();
        User persistedVendorA = userRepository.findByEmail(persistedVendorAEmail).orElseThrow();
        User persistedPm = userRepository.findByEmail(persistedPmEmail).orElseThrow();

        String adminToken = "Bearer " + jwtTokenProvider.generateAccessToken(persistedAdmin);
        String vendorToken = "Bearer " + jwtTokenProvider.generateAccessToken(persistedVendorA);
        String pmToken = "Bearer " + jwtTokenProvider.generateAccessToken(persistedPm);

        // Verify relational entities survived cold restart across all modules
        mockMvc.perform(get("/api/v1/projects/" + persistedProjectId).header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.projectCode").value(persistedProjectCode));

        mockMvc.perform(get("/api/smartbid/tenders/" + persistedTenderId).header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("AWARDED"));

        mockMvc.perform(get("/api/smartbid/awards/" + persistedAwardId + "/execution-baseline").header("Authorization", pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.promisedWorkers").value(1));

        mockMvc.perform(get("/api/v1/work-assignments/" + persistedAssignmentId).header("Authorization", vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("COMPLETED"))
            .andExpect(jsonPath("$.data.releaseStatus").value("RELEASED"));

        mockMvc.perform(get("/api/v1/quality/assessments/" + persistedAssessmentId).header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("PASS"));

        mockMvc.perform(get("/api/v1/human-reviews/" + persistedReviewId).header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.reviewStatus").value("COMPLETED"));

        mockMvc.perform(get("/api/v1/payments/" + persistedPaymentAuthId).header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("AUTHORIZED"));

        // Verify Public Vision published state survives restart without authentication
        mockMvc.perform(get("/api/public/v1/projects/" + persistedPublicCode))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicId").value(persistedPublicCode));

        // Verify uploaded binary photo evidence on disk survives restart bit-for-bit + passes SHA-256 integrity
        MvcResult fileRes = mockMvc.perform(get("/api/v1/evidence/" + persistedEvidence1Id + "/file")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andReturn();
        byte[] downloadedBytes = fileRes.getResponse().getContentAsByteArray();
        assertThat(downloadedBytes).isEqualTo(persistedEvidence1Bytes);
        assertThat(sha256Hex(downloadedBytes)).isEqualTo(persistedEvidence1Sha256);

        mockMvc.perform(get("/api/v1/evidence/" + persistedEvidence1Id + "/integrity")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.integrityValid").value(true));

        // Verify Stage 7 persistent notifications survived restart for Vendor A
        mockMvc.perform(get("/api/v1/notifications").header("Authorization", vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.totalElements").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));

        // Verify global audit SHA-256 hash chain & SmartBid audit chain remain valid after restart
        mockMvc.perform(post("/api/v1/audit-events/integrity/verify")
                .param("chainScope", "GLOBAL")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("VALID"))
            .andExpect(jsonPath("$.data.invalidEventsCount").value(0));

        mockMvc.perform(get("/api/smartbid/tenders/" + persistedTenderId + "/audit/verify")
                .header("Authorization", adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.chainValid").value(true));
    }

    private User saveUser(String email, String fullName, UserRole role) {
        User u = new User(
            null,
            fullName,
            email,
            passwordEncoder.encode("Password123!"),
            "+919900000000",
            role,
            UserStatus.ACTIVE
        );
        u.setEmailVerified(true);
        return userRepository.save(u);
    }

    private String submitBid(
        String token,
        String tenderId,
        String boqItemId,
        VendorEquipmentAsset eq,
        BigDecimal unitPrice,
        int durationDays
    ) throws Exception {
        List<Map<String, Object>> resources = new ArrayList<>();
        resources.add(Map.of(
            "resourceCategory", "WORKFORCE",
            "resourceType", "Workers",
            "proposedQuantity", 1,
            "unit", "workers",
            "deploymentStart", LocalDate.now().plusDays(1).toString(),
            "deploymentEnd", LocalDate.now().plusDays(durationDays).toString()
        ));
        if (eq != null) {
            resources.add(Map.of(
                "resourceCategory", "EQUIPMENT",
                "resourceType", "Excavator",
                "resourceReference", eq.getEquipmentCode(),
                "equipmentAssetId", eq.getId(),
                "proposedQuantity", 1,
                "unit", "units",
                "deploymentStart", LocalDate.now().plusDays(1).toString(),
                "deploymentEnd", LocalDate.now().plusDays(durationDays).toString()
            ));
        }

        Map<String, Object> draft = Map.of(
            "technicalProposal", Map.of(
                "representativeName", "Site Director",
                "representativeContact", "+91 9840000001",
                "methodology", "Mechanized corridor trenching and IRC-grade asphalt compaction.",
                "executionPlan", "Phased urban traffic management.",
                "qualityPlan", "Two-stage photo + calibrated depth rod checks.",
                "safetyPlan", "Mandatory WorkerTrust QR gate clearance.",
                "relevantExperienceYears", 10,
                "similarProjectsCount", 6,
                "proposedDurationDays", durationDays
            ),
            "resourceCommitments", resources,
            "financialProposal", Map.of(
                "labourCost", 500000,
                "materialCost", 1500000,
                "equipmentCost", 400000,
                "transportationCost", 100000,
                "taxPercentage", 18,
                "currency", "INR",
                "boqItems", List.of(Map.of(
                    "tenderBoqItemId", boqItemId,
                    "quotedUnitPrice", unitPrice,
                    "quotedQuantity", 200
                ))
            ),
            "declarationAccepted", true
        );

        MvcResult draftRes = mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/bids/draft")
                .header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(draft)))
            .andExpect(status().isOk())
            .andReturn();
        String bidId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(post("/api/smartbid/bids/" + bidId + "/submit")
                .header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"declarationAccepted\":true,\"acknowledgedTenderVersion\":1}"))
            .andExpect(status().isOk());

        return bidId;
    }

    private void ensureTrenchTemplate(String suffix) {
        if (templateRepository.findFirstByWorkTypeAndIsActiveTrueOrderByVersionDesc(WorkType.TRENCHING).isPresent()) {
            return;
        }
        QualityInspectionTemplate tmpl = new QualityInspectionTemplate();
        tmpl.setTemplateCode("TMPL-M19-" + suffix);
        tmpl.setName("Module 19 Trenching QA Template");
        tmpl.setWorkType(WorkType.TRENCHING);
        tmpl.setVersion("1.0.0");
        tmpl.setActive(true);
        tmpl = templateRepository.save(tmpl);

        QualityInspectionCriterion c1 = new QualityInspectionCriterion();
        c1.setTemplate(tmpl);
        c1.setCriterionCode("M19-EVD-01");
        c1.setName("Multi-Stage Photographic Completeness");
        c1.setDescription("Requires at least two distinct phase photographs");
        c1.setCategory(CriterionCategory.EVIDENCE_COMPLETENESS);
        c1.setSeverity(FindingSeverity.HIGH);
        c1.setMandatory(true);
        c1.setOrderIndex(1);
        criterionRepository.save(c1);

        QualityInspectionCriterion c2 = new QualityInspectionCriterion();
        c2.setTemplate(tmpl);
        c2.setCriterionCode("M19-PHY-02");
        c2.setName("Verified Trench Depth");
        c2.setDescription("Physical rod measurement within 1.20m-1.50m tolerance");
        c2.setCategory(CriterionCategory.PHYSICAL_MEASUREMENT);
        c2.setSeverity(FindingSeverity.CRITICAL);
        c2.setMandatory(true);
        c2.setOrderIndex(2);
        criterionRepository.save(c2);
    }

    private static byte[] generateTestJpeg(int width, int height, Color bg, int patternVariant) throws IOException {
        BufferedImage img = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(bg);
        g.fillRect(0, 0, width, height);
        g.setColor(Color.WHITE);
        if (patternVariant == 1) {
            for (int x = 0; x < width; x += 12) {
                g.fillRect(x, 0, 5, height);
            }
            g.setColor(Color.BLACK);
            g.fillPolygon(new int[]{10, width - 10, width / 2}, new int[]{height - 10, height - 10, 12}, 3);
        } else if (patternVariant == 2) {
            for (int y = 0; y < height; y += 14) {
                for (int x = ((y / 14) % 2) * 14; x < width; x += 28) {
                    g.setColor(Color.DARK_GRAY);
                    g.fillRect(x, y, 14, 14);
                }
            }
            g.setColor(Color.YELLOW);
            g.drawLine(0, 0, width, height);
            g.drawLine(width, 0, 0, height);
        } else {
            g.drawRect(10, 10, width - 20, height - 20);
            g.fillOval(25, 25, width / 3, height / 3);
        }
        g.dispose();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(img, "jpg", baos);
        return baos.toByteArray();
    }

    private static String sha256Hex(byte[] bytes) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] hash = digest.digest(bytes);
        StringBuilder sb = new StringBuilder(hash.length * 2);
        for (byte b : hash) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
