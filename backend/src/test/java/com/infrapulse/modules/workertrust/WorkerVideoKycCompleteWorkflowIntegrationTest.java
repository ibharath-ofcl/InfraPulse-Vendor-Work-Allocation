package com.infrapulse.modules.workertrust;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.audit.AuditChainHeadRepository;
import com.infrapulse.common.audit.AuditEventRepository;
import com.infrapulse.common.audit.AuditIntegrityReport;
import com.infrapulse.common.audit.AuditIntegrityService;
import com.infrapulse.common.audit.AuditIntegrityStatus;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.evidence.model.EvidenceCategory;
import com.infrapulse.modules.evidence.repository.WorkEvidenceRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.entity.ProjectVendor;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.enums.ProjectType;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.ServiceCategory;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentPriority;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workertrust.client.WorkerKycClient;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Stage 7 full-platform integration test validating WorkerTrust Video KYC & Pre-Shift Gate
 * end to end across all five user roles (Admin, PM, Vendor, Field Engineer, Finance),
 * plus secondary Vendor IDOR isolation, Python fallback resilience, SHA-256 ledger chaining,
 * geofencing, gate enforcement, credential revocation, and PII non-leakage.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class WorkerVideoKycCompleteWorkflowIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private AuditIntegrityService auditIntegrityService;
    @Autowired private AuditChainHeadRepository auditChainHeadRepository;
    @Autowired private AuditEventRepository auditEventRepository;

    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectVendorRepository projectVendorRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private WorkAssignmentRepository workAssignmentRepository;
    @Autowired private WorkEvidenceRepository workEvidenceRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerVendorAssociationRepository associationRepository;
    @Autowired private WorkerIdentityVerificationRepository verificationRepository;
    @Autowired private WorkerCertificationRepository certificationRepository;
    @Autowired private WorkerProjectAssignmentRepository workerAssignmentRepository;
    @Autowired private WorkerQrCredentialRepository qrCredentialRepository;
    @Autowired private WorkerSiteAccessRepository siteAccessRepository;
    @Autowired private WorkerShiftRepository shiftRepository;
    @Autowired private WorkerVerificationConsentRepository consentRepository;
    @Autowired private WorkerConsentRepository workerConsentRepository;
    @Autowired private WorkerVerificationChallengeRepository challengeRepository;
    @Autowired private WorkerKycSessionRepository sessionRepository;
    @Autowired private WorkerKycAttemptRepository attemptRepository;
    @Autowired private WorkerKycResultRepository resultRepository;
    @Autowired private WorkerShiftAuthorizationRepository authorizationRepository;
    @Autowired private WorkerAuthorizationRevocationRepository revocationRepository;
    @Autowired private WorkerVerificationAuditEventRepository verificationAuditRepository;
    @Autowired private WorkerNotificationRepository notificationRepository;
    @Autowired private WorkerTrustPolicyRepository policyRepository;
    @Autowired private WorkerApprovalRepository approvalRepository;

    @MockBean
    private WorkerKycClient workerKycClient;

    private User adminUser, pmUser, vendorUser1, vendorUser2, fieldUser, financeUser;
    private String adminToken, pmToken, vendorToken1, vendorToken2, fieldToken, financeToken;
    private Vendor vendor1, vendor2;
    private Project project;
    private WorkZone zoneA, zoneB;
    private WorkAssignment workPackage;

    private static final String ZONE_A_POLY = """
        {
          "type": "Polygon",
          "coordinates": [[
            [77.5900, 12.9700],
            [77.6000, 12.9700],
            [77.6000, 12.9760],
            [77.5900, 12.9760],
            [77.5900, 12.9700]
          ]]
        }
        """;

    @BeforeEach
    void setUp() {
        Mockito.reset(workerKycClient);
        auditEventRepository.deleteAll();
        auditChainHeadRepository.deleteAll();

        String s = UUID.randomUUID().toString().substring(0, 6);
        adminUser = saveUser("s7-admin-" + s + "@infrapulse.gov.in", "Stage7 Admin", UserRole.PLATFORM_ADMIN);
        pmUser = saveUser("s7-pm-" + s + "@infrapulse.gov.in", "Stage7 PM", UserRole.PROJECT_MANAGER);
        vendorUser1 = saveUser("s7-vnd1-" + s + "@vendor.in", "Stage7 Vendor One", UserRole.VENDOR);
        vendorUser2 = saveUser("s7-vnd2-" + s + "@vendor.in", "Stage7 Vendor Two", UserRole.VENDOR);
        fieldUser = saveUser("s7-fe-" + s + "@infrapulse.gov.in", "Stage7 Field", UserRole.FIELD_ENGINEER);
        financeUser = saveUser("s7-fin-" + s + "@infrapulse.gov.in", "Stage7 Finance", UserRole.FINANCE_OFFICER);

        adminToken = jwtTokenProvider.generateAccessToken(adminUser);
        pmToken = jwtTokenProvider.generateAccessToken(pmUser);
        vendorToken1 = jwtTokenProvider.generateAccessToken(vendorUser1);
        vendorToken2 = jwtTokenProvider.generateAccessToken(vendorUser2);
        fieldToken = jwtTokenProvider.generateAccessToken(fieldUser);
        financeToken = jwtTokenProvider.generateAccessToken(financeUser);

        vendor1 = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "S7V1-" + s, "Primary Utility Builders " + s, "Owner1",
            "s7v1-" + s + "@vendor.in", "+91 9811" + Math.abs(s.hashCode() % 100000),
            null, "MG Road", "Bengaluru", "Bengaluru Urban", "Karnataka", "560001",
            null, null, VendorStatus.ACTIVE, Set.of(ServiceCategory.TRENCHING), vendorUser1, adminUser
        ));
        vendor2 = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "S7V2-" + s, "Separate Utility Builders " + s, "Owner2",
            "s7v2-" + s + "@vendor.in", "+91 9822" + Math.abs(s.hashCode() % 100000),
            null, "Indiranagar", "Bengaluru", "Bengaluru Urban", "Karnataka", "560038",
            null, null, VendorStatus.ACTIVE, Set.of(ServiceCategory.TRENCHING), vendorUser2, adminUser
        ));

        project = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "S7-PRJ-" + s, "Bengaluru Fiber Spine " + s, "Stage 7 Full E2E",
            ProjectType.FIBER_OPTIC, "Metro Telecom Dept", "South", "Karnataka", "Bengaluru", "560001",
            LocalDate.now().minusDays(5), LocalDate.now().plusDays(60),
            new BigDecimal("2500000"), ProjectStatus.ACTIVE, pmUser, adminUser
        ));
        projectVendorRepository.save(new ProjectVendor(project, vendor1, adminUser, "Primary authorized vendor"));

        zoneA = new WorkZone(
            UUID.randomUUID().toString(), "S7-WZA-" + s, project, "Corridor Zone A", "Primary trench corridor",
            "560001", "MG Road", "Bengaluru", "Karnataka",
            new BigDecimal("12.9730"), new BigDecimal("77.5950"), ZoneStatus.ACTIVE, adminUser
        );
        zoneA.setBoundaryPolygonJson(ZONE_A_POLY);
        zoneA = workZoneRepository.save(zoneA);

        zoneB = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), "S7-WZB-" + s, project, "Corridor Zone B", "Adjacent corridor",
            "560001", "Residency Road", "Bengaluru", "Karnataka",
            new BigDecimal("12.9680"), new BigDecimal("77.6080"), ZoneStatus.AVAILABLE, adminUser
        ));

        workPackage = workAssignmentRepository.save(new WorkAssignment(
            UUID.randomUUID().toString(), "INF-WA-S7-" + s.toUpperCase(),
            project, zoneA, vendor1, WorkType.TRENCHING,
            "S7 Optical Duct Excavation", "Requires verified Pre-Shift KYC",
            LocalDate.now().minusDays(1), LocalDate.now().plusDays(15),
            AssignmentPriority.HIGH, AssignmentStatus.ACCEPTED, "Verify PPE & depth", pmUser
        ));
    }

    @AfterEach
    void tearDown() {
        policyRepository.findByPolicyKey("DEFAULT").ifPresent(p -> {
            p.setRequirePreShiftKycForSiteEntry(false);
            p.setRequirePreShiftKycForEvidence(false);
            p.setRequirePreShiftKycForWorkExecution(false);
            p.setUpdatedBy(null);
            policyRepository.save(p);
        });
        workEvidenceRepository.deleteAll();
        workAssignmentRepository.deleteAll();
        siteAccessRepository.deleteAll();
        qrCredentialRepository.deleteAll();
        revocationRepository.deleteAll();
        verificationAuditRepository.deleteAll();
        authorizationRepository.deleteAll();
        resultRepository.deleteAll();
        attemptRepository.deleteAll();
        sessionRepository.deleteAll();
        challengeRepository.deleteAll();
        consentRepository.deleteAll();
        certificationRepository.deleteAll();
        verificationRepository.deleteAll();
        workerConsentRepository.deleteAll();
        shiftRepository.deleteAll();
        approvalRepository.deleteAll();
        notificationRepository.deleteAll();
        workerAssignmentRepository.deleteAll();
        associationRepository.deleteAll();
        workerRepository.deleteAll();
        if (zoneA != null) workZoneRepository.deleteById(zoneA.getId());
        if (zoneB != null) workZoneRepository.deleteById(zoneB.getId());
        projectVendorRepository.deleteAll();
        if (project != null) projectRepository.deleteById(project.getId());
        if (vendor1 != null) vendorRepository.deleteById(vendor1.getId());
        if (vendor2 != null) vendorRepository.deleteById(vendor2.getId());
        auditEventRepository.deleteAll();
        auditChainHeadRepository.deleteAll();
        for (User u : List.of(adminUser, pmUser, vendorUser1, vendorUser2, fieldUser, financeUser)) {
            if (u != null && u.getId() != null) userRepository.deleteById(u.getId());
        }
    }

    @Test
    void fullFiveRoleVideoKycLifecycleAuditChainRevocationAndIsolation() throws Exception {
        // 1. Vendor registers worker -> PM verifies cert + approves -> Vendor assigns zoneA -> QR issued
        String uniqueMobile = "+91 96" + (System.nanoTime() % 100000000L);
        RegisterWorkerRequest regReq = new RegisterWorkerRequest(
            "Karthik Verma", uniqueMobile, "karthik.v@vendor.in", LocalDate.of(1992, 6, 10),
            "EXCAVATION_SPECIALIST", "7 years optical trenching", "Lakshmi Verma", "+91 9811199988",
            null, true, VerificationMethod.MANUAL_REVIEW, "PAN-VERIF-9988",
            "Ashok Nagar, Bengaluru", 7, "ITI Civil", "NSC Excavation Course"
        );
        MvcResult regRes = mockMvc.perform(post("/api/v1/workertrust/workers")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(regReq)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.workerCode", startsWith("INF-WRK-")))
            .andReturn();
        String workerId = objectMapper.readTree(regRes.getResponse().getContentAsString()).path("data").get("id").asText();
        String workerCode = objectMapper.readTree(regRes.getResponse().getContentAsString()).path("data").get("workerCode").asText();

        // Add & verify safety certification + approve worker via PM
        AddCertificationRequest certReq = new AddCertificationRequest(
            CertificationType.EXCAVATION_SAFETY, "National Safety Council", "NSC-S7-001",
            LocalDate.now().minusMonths(2), LocalDate.now().plusMonths(10), null
        );
        MvcResult certRes = mockMvc.perform(post("/api/v1/workertrust/workers/{id}/certifications", workerId)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(certReq)))
            .andExpect(status().isCreated())
            .andReturn();
        String certId = objectMapper.readTree(certRes.getResponse().getContentAsString()).path("data").get("id").asText();

        mockMvc.perform(patch("/api/v1/workertrust/certifications/{certId}/verify", certId)
                .header("Authorization", "Bearer " + pmToken)
                .param("status", CertificationStatus.VERIFIED.name()))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/workers/{id}/approval", workerId)
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new WorkerApprovalRequest(ApprovalDecision.APPROVED, "Registered & safety certified"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.currentStatus").value("APPROVED"));

        mockMvc.perform(post("/api/v1/workertrust/workers/{id}/assignments", workerId)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AssignWorkerRequest(
                    project.getId(), zoneA.getId(), LocalDate.now().minusDays(1), LocalDate.now().plusDays(15), "EXCAVATION_SPECIALIST"
                ))))
            .andExpect(status().isCreated());

        MvcResult qrRes = mockMvc.perform(get("/api/v1/workertrust/workers/{id}/qr-badge", workerId)
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andReturn();
        String qrToken = objectMapper.readTree(qrRes.getResponse().getContentAsString()).path("data").path("opaqueToken").asText();

        // 2. Admin enables all three strict Stage 5 enforcement flags
        mockMvc.perform(put("/api/v1/workertrust/kyc/policy")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "requirePreShiftKycForSiteEntry", true,
                    "requirePreShiftKycForEvidence", true,
                    "requirePreShiftKycForWorkExecution", true
                ))))
            .andExpect(status().isOk());

        // 3. Vendor creates active shift & records DPDP biometric consent
        Instant now = Instant.now();
        MvcResult shiftRes = mockMvc.perform(post("/api/v1/workertrust/kyc/shifts")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreateWorkerShiftRequest(
                    project.getId(), zoneA.getId(), vendor1.getId(), null,
                    "Morning Shift A", LocalDate.now(), now.minus(1, ChronoUnit.HOURS), now.plus(8, ChronoUnit.HOURS)
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String shiftId = objectMapper.readTree(shiftRes.getResponse().getContentAsString()).path("data").get("id").asText();

        mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/consent", workerId)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new RecordKycConsentRequest(true, "WT-KYC-2026-V1"))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.consentStatus").value("GRANTED"));

        // 4. Secondary Vendor (IDOR) and Finance Officer strictly blocked (403)
        mockMvc.perform(get("/api/v1/workertrust/workers/{id}/kyc/eligibility", workerId)
                .header("Authorization", "Bearer " + vendorToken2)
                .param("projectId", project.getId())
                .param("workZoneId", zoneA.getId())
                .param("shiftId", shiftId))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/workertrust/kyc/sessions")
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/workertrust/kyc/policy")
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/workertrust/finance/workforce-records")
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isOk());

        // 5. Python service temporarily unavailable -> routes gracefully to MANUAL_REVIEW_REQUIRED (never falsely fails or approves!)
        MvcResult chFailRes = mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/challenge", workerId)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreateKycChallengeRequest(project.getId(), zoneA.getId(), shiftId))))
            .andExpect(status().isCreated())
            .andReturn();
        String outageChallengeId = objectMapper.readTree(chFailRes.getResponse().getContentAsString()).path("data").get("challengeId").asText();

        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(PythonKycVerifyResult.serviceUnavailable("Python KYC worker offline for maintenance", 503));

        mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "pan.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", workerId)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shiftId)
                .param("challenge_id", outageChallengeId)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("MANUAL_REVIEW_REQUIRED"))
            .andExpect(jsonPath("$.data.manualFallbackAvailable").value(true));

        // Reusing consumed challenge must be rejected!
        mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "pan.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", workerId)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shiftId)
                .param("challenge_id", outageChallengeId)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isBadRequest());

        // 6. Fresh challenge -> Happy path verification inside Zone A Polygon -> AUTHORIZED + Receipt + SHA-256 Chain Valid
        MvcResult chPassRes = mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/challenge", workerId)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreateKycChallengeRequest(project.getId(), zoneA.getId(), shiftId))))
            .andExpect(status().isCreated())
            .andReturn();
        String passChallengeId = objectMapper.readTree(chPassRes.getResponse().getContentAsString()).path("data").get("challengeId").asText();

        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(new PythonKycVerifyResult(
                true, 200, null, KycStageStatus.PASSED, "worker-kyc-cpu-v1", "WT-KYC-2026-V1", true, 92L,
                false, List.of(), "OPENCV_CLAHE",
                KycStageStatus.PASSED, "XXXXXX998P", 0.91,
                KycStageStatus.PASSED, "STRONG_MATCH", 0.87, false,
                KycStageStatus.PASSED, 0.82, "CHALLENGE_FRAME_SEQUENCE", false
            ));

        MvcResult verifyRes = mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "pan.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", workerId)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shiftId)
                .param("challenge_id", passChallengeId)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .param("gps_lat", "12.9730")
                .param("gps_lng", "77.5950")
                .param("gps_accuracy", "10.0")
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("AUTHORIZED"))
            .andExpect(jsonPath("$.data.geofenceStatus").value("VERIFIED"))
            .andExpect(jsonPath("$.data.publicAuthorizationReference", startsWith("WORKER-AUTH-")))
            .andReturn();

        String bodyStr = verifyRes.getResponse().getContentAsString();
        assertFalse(bodyStr.contains("eyJ"), "Raw signed JWT must never be returned to verification callers");
        String authRef = objectMapper.readTree(bodyStr).path("data").path("publicAuthorizationReference").asText();

        // Confirm global SHA-256 append-only audit chain integrity holds after verification + issuance!
        AuditIntegrityReport integrityReport = auditIntegrityService.verifyChain("GLOBAL");
        assertEquals(AuditIntegrityStatus.VALID, integrityReport.getStatus());
        assertEquals(0L, integrityReport.getInvalidEventsCount());

        // 7. Field Engineer validates wrong-zone fails, right-zone check-in succeeds, Vendor uploads evidence & starts work
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(
                    qrToken, project.getId(), zoneB.getId(), "GATE-B", null, null, null, authRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("WRONG_WORK_ZONE"));

        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(
                    qrToken, project.getId(), zoneA.getId(), "GATE-A", null, null, null, authRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(true))
            .andExpect(jsonPath("$.data.shiftAuthorizationRef").value(authRef));

        byte[] imgBytes = createTestPngBytes();
        mockMvc.perform(multipart("/api/v1/work-assignments/{id}/evidence", workPackage.getId())
                .file(new MockMultipartFile("files", "trench_s7.png", "image/png", imgBytes))
                .param("category", EvidenceCategory.WORK_IN_PROGRESS.name())
                .param("description", "Stage 7 verified trenching photo")
                .param("latitude", "12.9730")
                .param("longitude", "77.5950")
                .param("workerId", workerId)
                .param("shiftAuthorizationRef", authRef)
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data[0].shiftAuthorizationRef").value(authRef));

        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", workPackage.getId())
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"IN_PROGRESS\",\"shiftAuthorizationRef\":\"" + authRef + "\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"));

        // 8. Check-out -> PM/FE revokes credential -> subsequent gate entry & evidence blocked as PRE_SHIFT_KYC_REVOKED
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-out")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckOutRequest(workerCode))))
            .andExpect(status().isOk());

        // Vendor cannot revoke credentials
        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/{ref}/revoke", authRef)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"Unauthorized attempt\"}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/{ref}/revoke", authRef)
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"Stage 7 end-of-shift credential revocation\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("REVOKED"));

        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(
                    qrToken, project.getId(), zoneA.getId(), "GATE-A", null, null, null, authRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("PRE_SHIFT_KYC_REVOKED"));

        mockMvc.perform(multipart("/api/v1/work-assignments/{id}/evidence", workPackage.getId())
                .file(new MockMultipartFile("files", "trench_revoked.png", "image/png", imgBytes))
                .param("category", EvidenceCategory.WORK_IN_PROGRESS.name())
                .param("description", "Blocked upload after revocation")
                .param("latitude", "12.9730")
                .param("longitude", "77.5950")
                .param("shiftAuthorizationRef", authRef)
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("REVOKED")));
    }

    private User saveUser(String email, String name, UserRole role) {
        User u = new User();
        u.setId(UUID.randomUUID().toString());
        u.setEmail(email);
        u.setFullName(name);
        u.setPasswordHash(passwordEncoder.encode("InfraPulse@2026"));
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        return userRepository.save(u);
    }

    private MockMultipartFile validJpeg(String partName, String filename) {
        byte[] jpegBytes = new byte[]{
            (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0,
            0x00, 0x10, 'J', 'F', 'I', 'F', 0x00, 0x01,
            0x01, 0x00, 0x00, 0x01, (byte) 0xFF, (byte) 0xD9
        };
        return new MockMultipartFile(partName, filename, "image/jpeg", jpegBytes);
    }

    private byte[] createTestPngBytes() throws Exception {
        BufferedImage img = new BufferedImage(120, 120, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(Color.DARK_GRAY);
        g.fillRect(0, 0, 120, 120);
        g.setColor(Color.ORANGE);
        g.fillRect(20, 20, 80, 80);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }
}
