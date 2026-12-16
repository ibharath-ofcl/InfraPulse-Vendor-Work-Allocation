package com.infrapulse.modules.workertrust;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.audit.AuditChainHeadRepository;
import com.infrapulse.common.audit.AuditEventRepository;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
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
import com.infrapulse.modules.workassignment.dto.CreateWorkAssignmentRequest;
import com.infrapulse.modules.workassignment.dto.UpdateAssignmentStatusRequest;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentPriority;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.enums.ReleaseStatus;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workdependency.dto.PrerequisiteReleaseRequest;
import com.infrapulse.modules.workertrust.client.WorkerKycClient;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.entity.WorkerShiftAuthorization;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workertrust.service.WorkerAuthorizationService;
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

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Stage 8 verification suite covering:
 *  - Unauthenticated access blocking (401) across KYC endpoints
 *  - Spoofed client score rejection, pre-biometric file-type checks & token scope misuse (worker/zone/shift/expired/JWT)
 *  - Fairness recovery after transient failure (no automatic worker lock/blacklist on retry)
 *  - DAG dependency continuity (TRENCHING release -> UNDERGROUND_CABLE_INSTALLATION unlock under strict gate)
 *  - Warm API P50/P95 latency benchmark without hardcoding metrics
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class WorkerKycSecurityFairnessAndPerformanceTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private AuditChainHeadRepository auditChainHeadRepository;
    @Autowired private AuditEventRepository auditEventRepository;

    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectVendorRepository projectVendorRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private WorkAssignmentRepository workAssignmentRepository;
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
    @Autowired private WorkerAuthorizationService authorizationService;

    @MockBean
    private WorkerKycClient workerKycClient;

    private User adminUser, pmUser, vendorUser;
    private String adminToken, pmToken, vendorToken;
    private Vendor vendor;
    private Project project;
    private WorkZone zoneA, zoneB;
    private WorkAssignment trenchTask;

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
        adminUser = saveUser("s8-admin-" + s + "@infrapulse.gov.in", "Stage8 Admin", UserRole.PLATFORM_ADMIN);
        pmUser = saveUser("s8-pm-" + s + "@infrapulse.gov.in", "Stage8 PM", UserRole.PROJECT_MANAGER);
        vendorUser = saveUser("s8-vnd-" + s + "@vendor.in", "Stage8 Vendor", UserRole.VENDOR);

        adminToken = jwtTokenProvider.generateAccessToken(adminUser);
        pmToken = jwtTokenProvider.generateAccessToken(pmUser);
        vendorToken = jwtTokenProvider.generateAccessToken(vendorUser);

        vendor = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "S8V-" + s, "Stage8 Utility Works " + s, "Owner8",
            "s8v-" + s + "@vendor.in", "+91 9711" + Math.abs(s.hashCode() % 100000),
            null, "Brigade Road", "Bengaluru", "Bengaluru Urban", "Karnataka", "560001",
            null, null, VendorStatus.ACTIVE, Set.of(ServiceCategory.TRENCHING, ServiceCategory.UNDERGROUND_CABLE_INSTALLATION),
            vendorUser, adminUser
        ));

        project = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "S8-PRJ-" + s, "Stage8 Metro Corridor " + s, "Stage 8 Security & Perf",
            ProjectType.FIBER_OPTIC, "Metro Telecom Dept", "South", "Karnataka", "Bengaluru", "560001",
            LocalDate.now().minusDays(15), LocalDate.now().plusDays(45),
            new BigDecimal("1800000"), ProjectStatus.ACTIVE, pmUser, adminUser
        ));
        projectVendorRepository.save(new ProjectVendor(project, vendor, adminUser, "Authorized corridor contractor"));

        zoneA = new WorkZone(
            UUID.randomUUID().toString(), "S8-WZA-" + s, project, "Corridor Zone A", "Primary trench zone",
            "560001", "Brigade Road", "Bengaluru", "Karnataka",
            new BigDecimal("12.9730"), new BigDecimal("77.5950"), ZoneStatus.ACTIVE, adminUser
        );
        zoneA.setBoundaryPolygonJson(ZONE_A_POLY);
        zoneA = workZoneRepository.save(zoneA);

        zoneB = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), "S8-WZB-" + s, project, "Corridor Zone B", "Adjacent corridor",
            "560001", "Church Street", "Bengaluru", "Karnataka",
            new BigDecimal("12.9780"), new BigDecimal("77.6020"), ZoneStatus.ACTIVE, adminUser
        ));

        trenchTask = workAssignmentRepository.save(new WorkAssignment(
            UUID.randomUUID().toString(), "INF-WA-S8-" + s.toUpperCase(),
            project, zoneA, vendor, WorkType.TRENCHING,
            "S8 Trench Excavation", "Prerequisite before fiber duct laying",
            LocalDate.now().minusDays(10), LocalDate.now().minusDays(2),
            AssignmentPriority.HIGH, AssignmentStatus.ACCEPTED, "Verify trench depth", pmUser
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
        if (vendor != null) vendorRepository.deleteById(vendor.getId());
        auditEventRepository.deleteAll();
        auditChainHeadRepository.deleteAll();
        for (User u : List.of(adminUser, pmUser, vendorUser)) {
            if (u != null && u.getId() != null) userRepository.deleteById(u.getId());
        }
    }

    @Test
    void unauthenticatedRequestsAreBlockedAcrossAllKycEndpoints() throws Exception {
        mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "id.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", "wrk-unauth")
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", "shift-unauth")
                .param("challenge_id", "chl-unauth")
                .param("document_type", "PAN")
                .param("consent_confirmed", "true"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/workertrust/workers/{id}/kyc/eligibility", "wrk-unauth")
                .param("projectId", project.getId())
                .param("workZoneId", zoneA.getId())
                .param("shiftId", "shift-unauth"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/challenge", "wrk-unauth")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreateKycChallengeRequest(project.getId(), zoneA.getId(), "shift-unauth"))))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest("wrk-unauth", project.getId(), zoneA.getId(), null, "WORKER-AUTH-2026-000001", null))))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/workertrust/kyc/sessions"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/workertrust/kyc/policy"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void spoofedFlagsInvalidFilesTokenScopeMisuseAndFairnessRetryRecoveryAreEnforced() throws Exception {
        String worker1 = registerApproveAndAssignWorker("S8 Primary Worker", zoneA.getId());
        String worker2 = registerApproveAndAssignWorker("S8 Secondary Worker", zoneA.getId());

        String shift1 = createShift(zoneA.getId(), "S8 Morning Shift", Instant.now().minus(30, ChronoUnit.MINUTES), Instant.now().plus(6, ChronoUnit.HOURS));
        String shift2 = createShift(zoneA.getId(), "S8 Tomorrow Shift", Instant.now().plus(24, ChronoUnit.HOURS), Instant.now().plus(32, ChronoUnit.HOURS));
        recordConsent(worker1);

        // 1. Pre-biometric validation rejects executable masquerading upload BEFORE invoking Python service
        String challengePre = issueChallenge(worker1, shift1);
        MockMultipartFile maliciousExe = new MockMultipartFile("id_image", "malware.exe", "application/x-msdownload", new byte[]{'M', 'Z', 0, 1});
        mockMvc.perform(multipart("/api/workers/verify")
                .file(maliciousExe)
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", worker1)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shift1)
                .param("challenge_id", challengePre)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isBadRequest());
        verifyNoInteractions(workerKycClient);

        // 2. Spoofed client parameters (liveness_passed=true, face_match_score=0.99) cannot override backend/Python FAILED verdict
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(new PythonKycVerifyResult(
                true, 200, null, KycStageStatus.FAILED, "worker-kyc-cpu-v1", "WT-KYC-2026-V1", false, 48L,
                false, List.of("Lighting shadow caused face mismatch"), "OPENCV_CLAHE",
                KycStageStatus.PASSED, "XXXXXX111A", 0.89,
                KycStageStatus.FAILED, "NO_MATCH", 0.24, false,
                KycStageStatus.FAILED, 0.31, "CHALLENGE_FRAME_SEQUENCE", false
            ));

        MvcResult spoofAttempt = mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "pan.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", worker1)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shift1)
                .param("challenge_id", challengePre)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .param("liveness_passed", "true")
                .param("face_match_score", "0.99")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("FAILED"))
            .andReturn();
        assertTrue(objectMapper.readTree(spoofAttempt.getResponse().getContentAsString())
            .path("data").path("publicAuthorizationReference").isNull()
            || objectMapper.readTree(spoofAttempt.getResponse().getContentAsString())
            .path("data").path("publicAuthorizationReference").asText("").isBlank());

        // 3. Fairness guarantee: one failed KYC attempt MUST NOT suspend or lock worker — fresh challenge retry succeeds!
        mockMvc.perform(get("/api/v1/workertrust/workers/{id}", worker1)
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.currentStatus").value("ASSIGNED"))
            .andExpect(jsonPath("$.data.isSuspended").value(false));

        String challengeRetry = issueChallenge(worker1, shift1);
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(passingPythonResult());

        MvcResult retryRes = mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "pan.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", worker1)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shift1)
                .param("challenge_id", challengeRetry)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .param("gps_lat", "12.9730")
                .param("gps_lng", "77.5950")
                .param("gps_accuracy", "11.0")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("AUTHORIZED"))
            .andReturn();
        String authRef = objectMapper.readTree(retryRes.getResponse().getContentAsString())
            .path("data").path("publicAuthorizationReference").asText();

        // 4. Token scope misuse & JWT integrity validation
        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest(
                    worker2, project.getId(), zoneA.getId(), shift1, authRef, null
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("WORKER_MISMATCH"));

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest(
                    worker1, project.getId(), zoneB.getId(), shift1, authRef, null
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("NO_ACTIVE_ZONE_ASSIGNMENT"));

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest(
                    worker1, project.getId(), zoneA.getId(), shift2, authRef, null
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("SHIFT_MISMATCH"));

        // Asymmetric RS256 signed JWT positive check & tampered signature rejection
        WorkerShiftAuthorization authEntity = authorizationRepository.findByPublicReference(authRef).orElseThrow();
        String signedJwt = authorizationService.mintDiagnosticShiftJwtForSession(authEntity.getId());

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest(
                    worker1, project.getId(), zoneA.getId(), shift1, null, signedJwt
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(true))
            .andExpect(jsonPath("$.data.status").value("AUTHORIZED"));

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest(
                    worker1, project.getId(), zoneA.getId(), shift1, null, signedJwt + "tamper"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("INVALID_OR_EXPIRED_JWT"));

        // Expired authorization rejected
        authEntity.setExpiresAt(Instant.now().minus(5, ChronoUnit.MINUTES));
        authorizationRepository.save(authEntity);
        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest(
                    worker1, project.getId(), zoneA.getId(), shift1, authRef, null
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false))
            .andExpect(jsonPath("$.data.status").value("EXPIRED"))
            .andExpect(jsonPath("$.data.blockingReason").value("AUTHORIZATION_OR_SHIFT_EXPIRED"));
    }

    @Test
    void dagPrerequisiteReleaseAndDependentTaskUnlockWorkContinuouslyWithPreShiftKycGate() throws Exception {
        String workerId = registerApproveAndAssignWorker("DAG Trench Lead", zoneA.getId());
        String shiftId = createShift(zoneA.getId(), "DAG Shift", Instant.now().minus(20, ChronoUnit.MINUTES), Instant.now().plus(8, ChronoUnit.HOURS));
        recordConsent(workerId);

        mockMvc.perform(put("/api/v1/workertrust/kyc/policy")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"requirePreShiftKycForWorkExecution\":true}"))
            .andExpect(status().isOk());

        // Before KYC authorization, starting trenching OR releasing prerequisite must fail
        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", trenchTask.getId())
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateAssignmentStatusRequest(AssignmentStatus.IN_PROGRESS, "No KYC yet"))))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("Pre-shift Video KYC")));

        // Authorize worker via Pre-Shift Video KYC
        String chl = issueChallenge(workerId, shiftId);
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(passingPythonResult());
        MvcResult verifyRes = mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "pan.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", workerId)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shiftId)
                .param("challenge_id", chl)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .param("gps_lat", "12.9730")
                .param("gps_lng", "77.5950")
                .param("gps_accuracy", "10.0")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("AUTHORIZED"))
            .andReturn();
        String authRef = objectMapper.readTree(verifyRes.getResponse().getContentAsString())
            .path("data").path("publicAuthorizationReference").asText();

        // Execute TRENCHING with shiftAuthorizationRef -> submit -> PM release -> COMPLETED & RELEASED
        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", trenchTask.getId())
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateAssignmentStatusRequest(
                    AssignmentStatus.IN_PROGRESS, "Started with verified Pre-Shift KYC", authRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"));

        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", trenchTask.getId())
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateAssignmentStatusRequest(
                    AssignmentStatus.SUBMITTED_FOR_REVIEW, "Trenching finished", authRef
                ))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/work-assignments/{id}/release", trenchTask.getId())
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new PrerequisiteReleaseRequest(
                    ReleaseStatus.RELEASED, "Trench prerequisite verified & released"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.releaseStatus").value("RELEASED"))
            .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        // Downstream dependent DAG task (UNDERGROUND_CABLE_INSTALLATION) in Zone A now creates, accepts & starts seamlessly
        MvcResult cableCreateRes = mockMvc.perform(post("/api/v1/work-assignments")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreateWorkAssignmentRequest(
                    project.getId(), zoneA.getId(), vendor.getId(), WorkType.UNDERGROUND_CABLE_INSTALLATION,
                    "S8 Dependent Fiber Duct Install", "Unlocked after TRENCHING release",
                    LocalDate.now(), LocalDate.now().plusDays(10), AssignmentPriority.HIGH, "Pull fiber conduit"
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        String cableId = objectMapper.readTree(cableCreateRes.getResponse().getContentAsString()).path("data").get("id").asText();

        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", cableId)
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateAssignmentStatusRequest(
                    AssignmentStatus.ACCEPTED, "Vendor accepted dependent task", null
                ))))
            .andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", cableId)
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new UpdateAssignmentStatusRequest(
                    AssignmentStatus.IN_PROGRESS, "Started dependent cable task under KYC auth", authRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"));
    }

    @Test
    void warmKycEndpointLatenciesMeetOperationalSlas() throws Exception {
        String workerId = registerApproveAndAssignWorker("Perf Benchmark Worker", zoneA.getId());
        String shiftId = createShift(zoneA.getId(), "Perf Shift", Instant.now().minus(10, ChronoUnit.MINUTES), Instant.now().plus(6, ChronoUnit.HOURS));
        recordConsent(workerId);

        String initChallenge = issueChallenge(workerId, shiftId);
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(passingPythonResult());
        MvcResult verifyRes = mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "pan.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .file(validJpeg("selfie_frames", "f2.jpg"))
                .param("worker_id", workerId)
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shiftId)
                .param("challenge_id", initChallenge)
                .param("document_type", KycDocumentCategory.PAN.name())
                .param("consent_confirmed", "true")
                .param("gps_lat", "12.9730")
                .param("gps_lng", "77.5950")
                .param("gps_accuracy", "10.0")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("AUTHORIZED"))
            .andReturn();
        String authRef = objectMapper.readTree(verifyRes.getResponse().getContentAsString())
            .path("data").path("publicAuthorizationReference").asText();

        String challengePayload = objectMapper.writeValueAsString(new CreateKycChallengeRequest(project.getId(), zoneA.getId(), shiftId));
        String validatePayload = objectMapper.writeValueAsString(new ValidateShiftAuthorizationRequest(
            workerId, project.getId(), zoneA.getId(), shiftId, authRef, null
        ));

        // 3 warmup rounds
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(get("/api/v1/workertrust/workers/{id}/kyc/eligibility", workerId)
                    .param("projectId", project.getId()).param("workZoneId", zoneA.getId()).param("shiftId", shiftId)
                    .header("Authorization", "Bearer " + vendorToken)).andExpect(status().isOk());
            mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/challenge", workerId)
                    .contentType(MediaType.APPLICATION_JSON).content(challengePayload)
                    .header("Authorization", "Bearer " + vendorToken)).andExpect(status().isCreated());
            mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                    .contentType(MediaType.APPLICATION_JSON).content(validatePayload)
                    .header("Authorization", "Bearer " + pmToken)).andExpect(status().isOk());
        }

        int n = 20;
        List<Double> eligMs = new ArrayList<>(n);
        List<Double> chlMs = new ArrayList<>(n);
        List<Double> valMs = new ArrayList<>(n);

        for (int i = 0; i < n; i++) {
            long t0 = System.nanoTime();
            mockMvc.perform(get("/api/v1/workertrust/workers/{id}/kyc/eligibility", workerId)
                    .param("projectId", project.getId()).param("workZoneId", zoneA.getId()).param("shiftId", shiftId)
                    .header("Authorization", "Bearer " + vendorToken)).andExpect(status().isOk());
            eligMs.add((System.nanoTime() - t0) / 1_000_000.0);

            long t1 = System.nanoTime();
            mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/challenge", workerId)
                    .contentType(MediaType.APPLICATION_JSON).content(challengePayload)
                    .header("Authorization", "Bearer " + vendorToken)).andExpect(status().isCreated());
            chlMs.add((System.nanoTime() - t1) / 1_000_000.0);

            long t2 = System.nanoTime();
            mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                    .contentType(MediaType.APPLICATION_JSON).content(validatePayload)
                    .header("Authorization", "Bearer " + pmToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.valid").value(true));
            valMs.add((System.nanoTime() - t2) / 1_000_000.0);
        }

        Collections.sort(eligMs);
        Collections.sort(chlMs);
        Collections.sort(valMs);

        double eligP50 = percentile(eligMs, 50), eligP95 = percentile(eligMs, 95);
        double chlP50 = percentile(chlMs, 50), chlP95 = percentile(chlMs, 95);
        double valP50 = percentile(valMs, 50), valP95 = percentile(valMs, 95);

        System.out.printf(
            "STAGE8_PERF_METRIC n=%d eligibility_p50_ms=%.2f eligibility_p95_ms=%.2f challenge_p50_ms=%.2f challenge_p95_ms=%.2f validate_p50_ms=%.2f validate_p95_ms=%.2f%n",
            n, eligP50, eligP95, chlP50, chlP95, valP50, valP95
        );

        assertTrue(eligP95 < 1000.0, "Eligibility P95 too slow: " + eligP95);
        assertTrue(chlP95 < 1000.0, "Challenge P95 too slow: " + chlP95);
        assertTrue(valP95 < 1000.0, "Validate P95 too slow: " + valP95);
    }

    private static double percentile(List<Double> sorted, int pct) {
        int idx = Math.min(sorted.size() - 1, (int) Math.ceil((pct / 100.0) * sorted.size()) - 1);
        return sorted.get(Math.max(0, idx));
    }

    private String registerApproveAndAssignWorker(String name, String zoneId) throws Exception {
        String mobile = "+91 97" + (System.nanoTime() % 100000000L);
        RegisterWorkerRequest regReq = new RegisterWorkerRequest(
            name, mobile, name.toLowerCase().replace(" ", ".") + "@vendor.in", LocalDate.of(1993, 4, 15),
            "EXCAVATION_SPECIALIST", "6 years field trenching", "Emergency Contact", "+91 9811122334",
            null, true, VerificationMethod.MANUAL_REVIEW, "PAN-S8-9001",
            "Indiranagar, Bengaluru", 6, "ITI Civil", "NSC Safety Training"
        );
        MvcResult regRes = mockMvc.perform(post("/api/v1/workertrust/workers")
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(regReq)))
            .andExpect(status().isCreated())
            .andReturn();
        String workerId = objectMapper.readTree(regRes.getResponse().getContentAsString()).path("data").get("id").asText();

        MvcResult certRes = mockMvc.perform(post("/api/v1/workertrust/workers/{id}/certifications", workerId)
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AddCertificationRequest(
                    CertificationType.EXCAVATION_SAFETY, "National Safety Council", "NSC-S8-" + workerId.substring(0, 4),
                    LocalDate.now().minusMonths(1), LocalDate.now().plusMonths(11), null
                ))))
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
                .content(objectMapper.writeValueAsString(new WorkerApprovalRequest(ApprovalDecision.APPROVED, "Verified Stage 8"))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/workers/{id}/assignments", workerId)
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AssignWorkerRequest(
                    project.getId(), zoneId, LocalDate.now().minusDays(2), LocalDate.now().plusDays(20), "EXCAVATION_SPECIALIST"
                ))))
            .andExpect(status().isCreated());

        return workerId;
    }

    private String createShift(String zoneId, String name, Instant start, Instant end) throws Exception {
        MvcResult shiftRes = mockMvc.perform(post("/api/v1/workertrust/kyc/shifts")
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreateWorkerShiftRequest(
                    project.getId(), zoneId, vendor.getId(), null, name, LocalDate.now(), start, end
                ))))
            .andExpect(status().isCreated())
            .andReturn();
        return objectMapper.readTree(shiftRes.getResponse().getContentAsString()).path("data").get("id").asText();
    }

    private void recordConsent(String workerId) throws Exception {
        mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/consent", workerId)
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new RecordKycConsentRequest(true, "WT-KYC-2026-V1"))))
            .andExpect(status().isCreated());
    }

    private String issueChallenge(String workerId, String shiftId) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/workertrust/workers/{id}/kyc/challenge", workerId)
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new CreateKycChallengeRequest(project.getId(), zoneA.getId(), shiftId))))
            .andExpect(status().isCreated())
            .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).path("data").get("challengeId").asText();
    }

    private PythonKycVerifyResult passingPythonResult() {
        return new PythonKycVerifyResult(
            true, 200, null, KycStageStatus.PASSED, "worker-kyc-cpu-v1", "WT-KYC-2026-V1", true, 88L,
            false, List.of(), "OPENCV_CLAHE",
            KycStageStatus.PASSED, "XXXXXX9001", 0.91,
            KycStageStatus.PASSED, "STRONG_MATCH", 0.89, false,
            KycStageStatus.PASSED, 0.84, "CHALLENGE_FRAME_SEQUENCE", false
        );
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
}
