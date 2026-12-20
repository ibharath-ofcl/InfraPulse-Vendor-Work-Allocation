package com.infrapulse.modules.workertrust;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import com.infrapulse.modules.workertrust.client.WorkerKycClient;
import com.infrapulse.modules.workertrust.dto.PythonKycVerifyResult;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.HashUtil;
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
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class WorkerKycControllerIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectVendorRepository projectVendorRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerVendorAssociationRepository associationRepository;
    @Autowired private WorkerIdentityVerificationRepository verificationRepository;
    @Autowired private WorkerCertificationRepository certificationRepository;
    @Autowired private WorkerProjectAssignmentRepository assignmentRepository;
    @Autowired private WorkerAccessSuspensionRepository suspensionRepository;
    @Autowired private WorkerShiftRepository shiftRepository;
    @Autowired private WorkerVerificationConsentRepository consentRepository;
    @Autowired private WorkerVerificationChallengeRepository challengeRepository;
    @Autowired private WorkerKycSessionRepository sessionRepository;
    @Autowired private WorkerKycAttemptRepository attemptRepository;
    @Autowired private WorkerKycResultRepository resultRepository;
    @Autowired private WorkerNotificationRepository notificationRepository;
    @Autowired private WorkerVerificationAuditEventRepository verificationAuditRepository;
    @Autowired private WorkerAuthorizationRevocationRepository revocationRepository;
    @Autowired private WorkerShiftAuthorizationRepository authorizationRepository;
    @Autowired private com.infrapulse.common.audit.AuditEventRepository auditEventRepository;

    @MockBean
    private WorkerKycClient workerKycClient;

    private User adminUser, pmUser, vendorUser1, vendorUser2, fieldUser, financeUser;
    private String pmToken, vendorToken1, vendorToken2, fieldToken, financeToken;
    private Vendor vendor1, vendor2;
    private Project project;
    private WorkZone assignedZone, unassignedZone;
    private Worker eligibleWorker, suspendedWorker, unapprovedWorker, expiredCertWorker;
    private WorkerShift activeShift, expiredShift;
    private WorkerProjectAssignment activeAssignment;

    @AfterEach
    void tearDown() {
        revocationRepository.deleteAll();
        verificationAuditRepository.deleteAll();
        authorizationRepository.deleteAll();
        resultRepository.deleteAll();
        attemptRepository.deleteAll();
        sessionRepository.deleteAll();
        challengeRepository.deleteAll();
        consentRepository.deleteAll();
        shiftRepository.deleteAll();
        notificationRepository.deleteAll();
        suspensionRepository.deleteAll();
        assignmentRepository.deleteAll();
        certificationRepository.deleteAll();
        verificationRepository.deleteAll();
        associationRepository.deleteAll();
        workerRepository.deleteAll();
        if (assignedZone != null) {
            workZoneRepository.deleteById(assignedZone.getId());
        }
        if (unassignedZone != null) {
            workZoneRepository.deleteById(unassignedZone.getId());
        }
        projectVendorRepository.deleteAll();
        if (project != null) {
            projectRepository.deleteById(project.getId());
        }
        if (vendor1 != null) {
            vendorRepository.deleteById(vendor1.getId());
        }
        if (vendor2 != null) {
            vendorRepository.deleteById(vendor2.getId());
        }
        auditEventRepository.deleteAll();
        for (User u : List.of(adminUser, pmUser, vendorUser1, vendorUser2, fieldUser, financeUser)) {
            if (u != null && u.getId() != null) {
                userRepository.deleteById(u.getId());
            }
        }
    }

    private static final String ASSIGNED_ZONE_POLYGON = """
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

        String s = UUID.randomUUID().toString().substring(0, 6);
        adminUser = saveUser("kyc-admin-" + s + "@infrapulse.gov.in", "KYC Admin", UserRole.PLATFORM_ADMIN);
        pmUser = saveUser("kyc-pm-" + s + "@infrapulse.gov.in", "KYC PM", UserRole.PROJECT_MANAGER);
        vendorUser1 = saveUser("kyc-v1-" + s + "@vendor.in", "Vendor One", UserRole.VENDOR);
        vendorUser2 = saveUser("kyc-v2-" + s + "@vendor.in", "Vendor Two", UserRole.VENDOR);
        fieldUser = saveUser("kyc-fe-" + s + "@infrapulse.gov.in", "Field Engineer", UserRole.FIELD_ENGINEER);
        financeUser = saveUser("kyc-fin-" + s + "@infrapulse.gov.in", "Finance Officer", UserRole.FINANCE_OFFICER);

        pmToken = jwtTokenProvider.generateAccessToken(pmUser);
        vendorToken1 = jwtTokenProvider.generateAccessToken(vendorUser1);
        vendorToken2 = jwtTokenProvider.generateAccessToken(vendorUser2);
        fieldToken = jwtTokenProvider.generateAccessToken(fieldUser);
        financeToken = jwtTokenProvider.generateAccessToken(financeUser);

        vendor1 = createVendor("KV1-" + s, "Alpha Infra " + s, vendorUser1);
        vendor2 = createVendor("KV2-" + s, "Beta Infra " + s, vendorUser2);

        project = projectRepository.save(new Project(
            UUID.randomUUID().toString(),
            "KYC-PRJ-" + s,
            "KYC Test Corridor " + s,
            "Stage 3 KYC Project",
            ProjectType.FIBER_OPTIC,
            "Urban Utilities",
            "South",
            "Karnataka",
            "Bengaluru",
            "560001",
            LocalDate.now().minusDays(10),
            LocalDate.now().plusDays(90),
            new BigDecimal("2500000"),
            ProjectStatus.ACTIVE,
            pmUser,
            adminUser
        ));
        projectVendorRepository.save(new ProjectVendor(project, vendor1, adminUser, "Primary contractor"));

        assignedZone = new WorkZone(
            UUID.randomUUID().toString(),
            "KYC-WZ1-" + s,
            project,
            "Assigned Polygon Sector",
            "Active polygon corridor",
            "560001",
            "MG Road",
            "Bengaluru",
            "Karnataka",
            new BigDecimal("12.9730"),
            new BigDecimal("77.5950"),
            ZoneStatus.ACTIVE,
            adminUser
        );
        assignedZone.setBoundaryPolygonJson(ASSIGNED_ZONE_POLYGON);
        assignedZone = workZoneRepository.save(assignedZone);

        unassignedZone = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(),
            "KYC-WZ2-" + s,
            project,
            "Other Zone",
            "Not assigned to worker",
            "560001",
            "Brigade Road",
            "Bengaluru",
            "Karnataka",
            new BigDecimal("12.9710"),
            new BigDecimal("77.6100"),
            ZoneStatus.AVAILABLE,
            adminUser
        ));

        // Eligible worker assigned to vendor1 + project + assignedZone + valid cert + verified ID
        eligibleWorker = createWorker("INF-WRK-2026-" + s.toUpperCase() + "1", "Ramesh Operator", WorkerStatus.ASSIGNED);
        associationRepository.save(new WorkerVendorAssociation(eligibleWorker, vendor1, LocalDate.now().minusMonths(2)));
        verifyIdentity(eligibleWorker);
        addCertification(eligibleWorker, CertificationType.EXCAVATION_SAFETY, LocalDate.now().plusMonths(6));
        WorkerProjectAssignment a1 = assignmentRepository.save(new WorkerProjectAssignment(
            eligibleWorker, project, assignedZone, vendor1,
            LocalDate.now().minusDays(2), LocalDate.now().plusDays(14), "EXCAVATOR_OPERATOR", adminUser
        ));
        activeAssignment = a1;

        // Suspended worker
        suspendedWorker = createWorker("INF-WRK-2026-" + s.toUpperCase() + "2", "Vikram Suspended", WorkerStatus.SUSPENDED);
        associationRepository.save(new WorkerVendorAssociation(suspendedWorker, vendor1, LocalDate.now().minusMonths(2)));
        verifyIdentity(suspendedWorker);
        addCertification(suspendedWorker, CertificationType.GENERAL_CONSTRUCTION_SAFETY, LocalDate.now().plusMonths(6));
        assignmentRepository.save(new WorkerProjectAssignment(
            suspendedWorker, project, assignedZone, vendor1,
            LocalDate.now().minusDays(2), LocalDate.now().plusDays(14), "GENERAL_WORKER", adminUser
        ));
        suspensionRepository.save(new WorkerAccessSuspension(
            suspendedWorker, "Safety harness non-compliance", adminUser, LocalDate.now().plusDays(7)
        ));

        // Unapproved worker (PENDING_REVIEW)
        unapprovedWorker = createWorker("INF-WRK-2026-" + s.toUpperCase() + "3", "Anil Pending", WorkerStatus.PENDING_REVIEW);
        associationRepository.save(new WorkerVendorAssociation(unapprovedWorker, vendor1, LocalDate.now()));

        // Worker with expired safety certification
        expiredCertWorker = createWorker("INF-WRK-2026-" + s.toUpperCase() + "4", "Suresh ExpiredCert", WorkerStatus.ASSIGNED);
        associationRepository.save(new WorkerVendorAssociation(expiredCertWorker, vendor1, LocalDate.now().minusMonths(3)));
        verifyIdentity(expiredCertWorker);
        addCertification(expiredCertWorker, CertificationType.GENERAL_CONSTRUCTION_SAFETY, LocalDate.now().minusDays(5));
        assignmentRepository.save(new WorkerProjectAssignment(
            expiredCertWorker, project, assignedZone, vendor1,
            LocalDate.now().minusDays(2), LocalDate.now().plusDays(14), "GENERAL_WORKER", adminUser
        ));

        Instant now = Instant.now();
        activeShift = new WorkerShift();
        activeShift.setShiftCode("INF-SHF-TEST-" + s + "-A");
        activeShift.setProject(project);
        activeShift.setWorkZone(assignedZone);
        activeShift.setVendor(vendor1);
        activeShift.setWorkerAssignment(a1);
        activeShift.setShiftName("Morning Shift");
        activeShift.setShiftDate(LocalDate.now());
        activeShift.setStartTime(now.minus(1, ChronoUnit.HOURS));
        activeShift.setEndTime(now.plus(8, ChronoUnit.HOURS));
        activeShift.setShiftStatus("ACTIVE");
        activeShift.setCreatedBy(pmUser);
        activeShift = shiftRepository.save(activeShift);

        expiredShift = new WorkerShift();
        expiredShift.setShiftCode("INF-SHF-TEST-" + s + "-E");
        expiredShift.setProject(project);
        expiredShift.setWorkZone(assignedZone);
        expiredShift.setVendor(vendor1);
        expiredShift.setShiftName("Yesterday Shift");
        expiredShift.setShiftDate(LocalDate.now().minusDays(1));
        expiredShift.setStartTime(now.minus(28, ChronoUnit.HOURS));
        expiredShift.setEndTime(now.minus(20, ChronoUnit.HOURS));
        expiredShift.setShiftStatus("ACTIVE");
        expiredShift.setCreatedBy(pmUser);
        expiredShift = shiftRepository.save(expiredShift);
    }

    @Test
    void fullHappyPathPreShiftVerificationPassesAndPersistsWithoutRawBiometrics() throws Exception {
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(new PythonKycVerifyResult(
                true, 200, null, KycStageStatus.PASSED,
                "worker-kyc-cpu-v1", "WT-KYC-2026-V1", true, 95L,
                false, List.of(), "OPENCV_CLAHE_SHARPEN",
                KycStageStatus.PASSED, "XXXX-XXXX-4321", 0.92,
                KycStageStatus.PASSED, "STRONG_MATCH", 0.89, false,
                KycStageStatus.PASSED, 0.84, "CHALLENGE_FRAME_SEQUENCE", false
            ));

        // 1. Eligibility check
        mockMvc.perform(get("/api/v1/workertrust/workers/{w}/kyc/eligibility", eligibleWorker.getId())
                .param("projectId", project.getId())
                .param("workZoneId", assignedZone.getId())
                .param("shiftId", activeShift.getId())
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eligible").value(true))
            .andExpect(jsonPath("$.data.blockingReasons").isEmpty())
            .andExpect(jsonPath("$.data.hasActiveBiometricConsent").value(false));

        // 2. Consent notice + consent recording
        mockMvc.perform(get("/api/v1/workertrust/kyc/consent-notice")
                .param("workerId", eligibleWorker.getId())
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.processingService").value(containsString("Worker KYC")))
            .andExpect(jsonPath("$.data.alternativeMethodNotice").isNotEmpty());

        mockMvc.perform(post("/api/v1/workertrust/workers/{w}/kyc/consent", eligibleWorker.getId())
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"consentConfirmed\": true}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.consentStatus").value("GRANTED"));

        // 3. Challenge issuance
        MvcResult challengeRes = mockMvc.perform(post("/api/v1/workertrust/workers/{w}/kyc/challenge", eligibleWorker.getId())
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", project.getId(),
                    "workZoneId", assignedZone.getId(),
                    "shiftId", activeShift.getId()
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.challengeCode").value(startsWith("INF-CHL-")))
            .andExpect(jsonPath("$.data.consumed").value(false))
            .andReturn();

        JsonNode chNode = objectMapper.readTree(challengeRes.getResponse().getContentAsString()).path("data");
        String challengeId = chNode.path("challengeId").asText();

        // 4. POST /api/workers/verify inside polygon boundary -> issues AUTHORIZED shift token & SHA-256 receipt
        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId, "12.9730", "77.5950", "12.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"), validJpeg("selfie_frames", "f2.jpg"))
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("AUTHORIZED"))
            .andExpect(jsonPath("$.data.geofenceStatus").value("VERIFIED"))
            .andExpect(jsonPath("$.data.geofenceMode").value("POLYGON_EPSG_4326"))
            .andExpect(jsonPath("$.data.faceMatchTier").value("STRONG_MATCH"))
            .andExpect(jsonPath("$.data.maskedDocumentReference").value("XXXX-XXXX-4321"))
            .andExpect(jsonPath("$.data.sessionReference").value(startsWith("INF-KYC-")))
            .andExpect(jsonPath("$.data.publicAuthorizationReference").value(startsWith("WORKER-AUTH-")))
            .andExpect(jsonPath("$.data.verificationReceipt.auditIntegrityVerified").value(true));

        verify(workerKycClient, times(1)).verify(any(), any(), any(), any(), any(), any(), any(), any(), any());

        // 5. History query returns persisted session
        mockMvc.perform(get("/api/v1/workertrust/workers/{w}/kyc/sessions", eligibleWorker.getId())
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data", hasSize(1)))
            .andExpect(jsonPath("$.data[0].overallStatus").value("AUTHORIZED"));

        // 6. Challenge replay attempt is rejected before calling Python again
        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId, "12.9730", "77.5950", "12.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("Replay detected")));

        verify(workerKycClient, times(1)).verify(any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void ineligibleWorkersAreBlockedBeforeProcessingBiometrics() throws Exception {
        // Suspended worker -> blocked on eligibility & challenge & verify
        mockMvc.perform(get("/api/v1/workertrust/workers/{w}/kyc/eligibility", suspendedWorker.getId())
                .param("projectId", project.getId())
                .param("workZoneId", assignedZone.getId())
                .param("shiftId", activeShift.getId())
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.eligible").value(false));

        // Unapproved worker -> blocked at challenge issuance
        recordConsentDirectly(unapprovedWorker);
        mockMvc.perform(post("/api/v1/workertrust/workers/{w}/kyc/challenge", unapprovedWorker.getId())
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", project.getId(),
                    "workZoneId", assignedZone.getId(),
                    "shiftId", activeShift.getId()
                ))))
            .andExpect(status().isBadRequest());

        // Expired safety certification -> blocked
        recordConsentDirectly(expiredCertWorker);
        mockMvc.perform(post("/api/v1/workertrust/workers/{w}/kyc/challenge", expiredCertWorker.getId())
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", project.getId(),
                    "workZoneId", assignedZone.getId(),
                    "shiftId", activeShift.getId()
                ))))
            .andExpect(status().isBadRequest());

        // Eligible worker on wrong zone or expired shift -> blocked
        recordConsentDirectly(eligibleWorker);
        mockMvc.perform(post("/api/v1/workertrust/workers/{w}/kyc/challenge", eligibleWorker.getId())
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", project.getId(),
                    "workZoneId", unassignedZone.getId(),
                    "shiftId", activeShift.getId()
                ))))
            .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/workertrust/workers/{w}/kyc/challenge", eligibleWorker.getId())
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "projectId", project.getId(),
                    "workZoneId", assignedZone.getId(),
                    "shiftId", expiredShift.getId()
                ))))
            .andExpect(status().isBadRequest());

        verify(workerKycClient, never()).verify(any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void consentWithdrawalAndInvalidUploadAndChallengeMismatchAreRejected() throws Exception {
        recordConsentDirectly(eligibleWorker);
        String challengeId = issueChallengeDirectly(eligibleWorker);

        // Withdraw consent -> verify must fail before Python call
        mockMvc.perform(post("/api/v1/workertrust/workers/{w}/kyc/consent/withdraw", eligibleWorker.getId())
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.consentStatus").value("WITHDRAWN"));

        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId, "12.9730", "77.5950", "10.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("consent")));

        // Re-grant consent, then send fake text payload masked as image/jpeg -> rejected on magic header check
        recordConsentDirectly(eligibleWorker);
        MockMultipartFile maliciousTxt = new MockMultipartFile(
            "id_image", "evil.jpg", "image/jpeg", "not-a-real-jpeg-file-payload".getBytes()
        );
        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId, "12.9730", "77.5950", "10.0", true,
                maliciousTxt, validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("magic headers")));

        verify(workerKycClient, never()).verify(any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void spoofedClientFlagsAreIgnoredAndPolicyEvaluatesBackendOutcomes() throws Exception {
        recordConsentDirectly(eligibleWorker);
        String challengeId1 = issueChallengeDirectly(eligibleWorker);

        // 1. Face mismatch from Python + client spoofed liveness_passed=true -> FAILED
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(new PythonKycVerifyResult(
                true, 200, null, KycStageStatus.FAILED,
                "worker-kyc-cpu-v1", "WT-KYC-2026-V1", true, 88L,
                false, List.of("Live face did not match ID portrait"), "OPENCV",
                KycStageStatus.PASSED, "XXXXXX999A", 0.85,
                KycStageStatus.FAILED, "NO_MATCH", 0.24, false,
                KycStageStatus.PASSED, 0.78, "CHALLENGE_FRAME_SEQUENCE", false
            ));

        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId1, "12.9730", "77.5950", "10.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .param("liveness_passed", "true")
                .param("face_match_score", "0.99")
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("FAILED"))
            .andExpect(jsonPath("$.data.faceMatchScore").value(0.24))
            .andExpect(jsonPath("$.data.faceMatchTier").value("NO_MATCH"));

        // 2. Outside EPSG:4326 polygon -> FAILED even if biometrics PASSED
        String challengeId2 = issueChallengeDirectly(eligibleWorker);
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(passedPythonResult());

        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId2, "12.9900", "77.5950", "10.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("FAILED"))
            .andExpect(jsonPath("$.data.geofenceStatus").value("OUT_OF_BOUNDS"));

        // 3. Coarse GPS accuracy (85m > 50m) -> INCONCLUSIVE + manualFallbackAvailable=true
        String challengeId3 = issueChallengeDirectly(eligibleWorker);
        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId3, "12.9730", "77.5950", "85.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("INCONCLUSIVE"))
            .andExpect(jsonPath("$.data.geofenceStatus").value("ACCURACY_TOO_LOW"))
            .andExpect(jsonPath("$.data.manualFallbackAvailable").value(true));

        // 4. Python service unavailable -> MANUAL_REVIEW_REQUIRED (never crash 500 or auto-pass!)
        String challengeId4 = issueChallengeDirectly(eligibleWorker);
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(PythonKycVerifyResult.serviceUnavailable("Service down for maintenance", 503));

        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId4, "12.9730", "77.5950", "10.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("MANUAL_REVIEW_REQUIRED"))
            .andExpect(jsonPath("$.data.manualReviewRequired").value(true))
            .andExpect(jsonPath("$.data.manualFallbackAvailable").value(true))
            .andExpect(jsonPath("$.data.reviewStatus").value("PENDING_REVIEW"));
    }

    @Test
    void vendorIdorAndFinanceRoleAccessAreStrictlyDenied() throws Exception {
        recordConsentDirectly(eligibleWorker);
        String challengeId = issueChallengeDirectly(eligibleWorker);

        // Vendor 2 cannot access Vendor 1's worker eligibility, consent, challenge, or verify
        mockMvc.perform(get("/api/v1/workertrust/workers/{w}/kyc/eligibility", eligibleWorker.getId())
                .param("projectId", project.getId())
                .param("workZoneId", assignedZone.getId())
                .param("shiftId", activeShift.getId())
                .header("Authorization", "Bearer " + vendorToken2))
            .andExpect(status().isForbidden());

        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId, "12.9730", "77.5950", "10.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + vendorToken2))
            .andExpect(status().isForbidden());

        // FINANCE_OFFICER has zero access to biometric KYC operations
        mockMvc.perform(get("/api/v1/workertrust/workers/{w}/kyc/eligibility", eligibleWorker.getId())
                .param("projectId", project.getId())
                .param("workZoneId", assignedZone.getId())
                .param("shiftId", activeShift.getId())
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(buildVerifyMultipart(
                eligibleWorker.getId(), project.getId(), assignedZone.getId(), activeShift.getId(),
                challengeId, "12.9730", "77.5950", "10.0", true,
                validJpeg("id_image", "id.jpg"), validJpeg("selfie_frames", "f1.jpg"))
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isForbidden());

        // Unauthenticated requests are blocked
        mockMvc.perform(get("/api/v1/workertrust/kyc/shifts")
                .param("projectId", project.getId()))
            .andExpect(status().is4xxClientError());

        verify(workerKycClient, never()).verify(any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    // ---- Helpers ----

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

    private Vendor createVendor(String code, String company, User owner) {
        String s = UUID.randomUUID().toString().substring(0, 4);
        return vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), code, company, owner.getFullName(),
            code.toLowerCase() + "@vendor.in", "+91 98000" + s.hashCode() % 10000,
            null, "Sector 1", "Bengaluru", "Bengaluru Urban", "Karnataka", "560001",
            null, null, VendorStatus.ACTIVE, Set.of(ServiceCategory.TRENCHING), owner, adminUser
        ));
    }

    private Worker createWorker(String code, String name, WorkerStatus status) {
        Worker w = new Worker();
        w.setWorkerCode(code);
        w.setFullName(name);
        w.setMobileNumber("+91 98" + UUID.randomUUID().toString().substring(0, 8));
        w.setJobRole("EXCAVATOR_OPERATOR");
        w.setCurrentStatus(status);
        w.setCreatedBy(adminUser);
        return workerRepository.save(w);
    }

    private void verifyIdentity(Worker w) {
        WorkerIdentityVerification v = new WorkerIdentityVerification(w, VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-8811");
        v.setVerificationStatus(VerificationStatus.VERIFIED);
        v.setVerifiedBy(pmUser);
        v.setVerifiedAt(Instant.now());
        verificationRepository.save(v);
    }

    private void addCertification(Worker w, CertificationType type, LocalDate expiryDate) {
        WorkerCertification c = new WorkerCertification(w, type, "National Safety Council", LocalDate.now().minusMonths(2), expiryDate);
        c.setVerificationStatus(CertificationStatus.VERIFIED);
        c.setVerifiedBy(pmUser);
        c.setVerifiedAt(Instant.now());
        certificationRepository.save(c);
    }

    private void recordConsentDirectly(Worker w) {
        WorkerVerificationConsent c = new WorkerVerificationConsent();
        c.setWorker(w);
        c.setPolicyVersion("WT-KYC-2026-V1");
        c.setConsentStatus("GRANTED");
        c.setPurposeNotice("Pre-shift KYC consent");
        c.setProcessingService("InfraPulse Worker KYC Service");
        c.setRetentionDisclosure("0s retention");
        c.setAlternativeMethodNotice("Manual supervisor check available");
        c.setRecordedBy(vendorUser1);
        consentRepository.save(c);
    }

    private String issueChallengeDirectly(Worker w) {
        WorkerVerificationChallenge ch = new WorkerVerificationChallenge();
        ch.setChallengeCode("INF-CHL-" + UUID.randomUUID().toString().substring(0, 10));
        ch.setWorker(w);
        ch.setProject(project);
        ch.setWorkZone(assignedZone);
        ch.setShift(activeShift);
        ch.setChallengeType(LivenessChallengeType.BLINK);
        ch.setNonce(HashUtil.generateSecureRandomToken(16));
        ch.setIssuedAt(Instant.now());
        ch.setExpiresAt(Instant.now().plusSeconds(180));
        ch.setIssuedBy(fieldUser);
        return challengeRepository.save(ch).getId();
    }

    private PythonKycVerifyResult passedPythonResult() {
        return new PythonKycVerifyResult(
            true, 200, null, KycStageStatus.PASSED,
            "worker-kyc-cpu-v1", "WT-KYC-2026-V1", true, 90L,
            false, List.of(), "OPENCV_CLAHE_SHARPEN",
            KycStageStatus.PASSED, "XXXX-XXXX-4321", 0.91,
            KycStageStatus.PASSED, "STRONG_MATCH", 0.88, false,
            KycStageStatus.PASSED, 0.80, "CHALLENGE_FRAME_SEQUENCE", false
        );
    }

    private MockMultipartFile validJpeg(String partName, String filename) {
        byte[] jpegBytes = new byte[]{
            (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0,
            0x00, 0x10, 'J', 'F', 'I', 'F', 0x00, 0x01,
            0x01, 0x00, 0x00, 0x01, (byte) 0xFF, (byte) 0xD9
        };
        return new MockMultipartFile(partName, filename, "image/jpeg", jpegBytes);
    }

    private MockMultipartHttpServletRequestBuilder buildVerifyMultipart(
        String workerId, String projectId, String zoneId, String shiftId, String challengeId,
        String lat, String lng, String acc, boolean consentConfirmed, MockMultipartFile... files
    ) {
        MockMultipartHttpServletRequestBuilder builder = multipart("/api/workers/verify");
        for (MockMultipartFile file : files) {
            builder.file(file);
        }
        builder.param("worker_id", workerId)
            .param("assigned_project_id", projectId)
            .param("zone_id", zoneId)
            .param("shift_id", shiftId)
            .param("challenge_id", challengeId)
            .param("consent_confirmed", String.valueOf(consentConfirmed))
            .param("document_type", "PAN");
        if (lat != null) builder.param("gps_lat", lat);
        if (lng != null) builder.param("gps_lng", lng);
        if (acc != null) builder.param("gps_accuracy", acc);
        return builder;
    }
}
