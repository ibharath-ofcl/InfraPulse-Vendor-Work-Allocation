package com.infrapulse.modules.workertrust;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.audit.AuditIntegrityReport;
import com.infrapulse.common.audit.AuditIntegrityService;
import com.infrapulse.common.audit.AuditIntegrityStatus;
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
import com.infrapulse.modules.workertrust.service.WorkerAuthorizationService;
import com.infrapulse.modules.workertrust.service.WorkerVerificationAuditService;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class WorkerAuthorizationIntegrationTest {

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
    @Autowired private WorkerShiftAuthorizationRepository authorizationRepository;
    @Autowired private WorkerAuthorizationRevocationRepository revocationRepository;
    @Autowired private WorkerVerificationAuditEventRepository verificationAuditRepository;
    @Autowired private WorkerNotificationRepository notificationRepository;
    @Autowired private WorkerTrustPolicyRepository policyRepository;
    @Autowired private com.infrapulse.common.audit.AuditEventRepository auditEventRepository;
    @Autowired private WorkerAuthorizationService workerAuthorizationService;
    @Autowired private WorkerVerificationAuditService verificationAuditService;
    @Autowired private AuditIntegrityService auditIntegrityService;

    @MockBean
    private WorkerKycClient workerKycClient;

    private User adminUser, pmUser, vendorUser1, fieldUser, financeUser;
    private String adminToken, pmToken, vendorToken1, fieldToken, financeToken;
    private Vendor vendor1;
    private Project project, otherProject;
    private WorkZone zoneA, zoneB;
    private Worker worker;
    private WorkerShift shiftToday, shiftOtherZone, shiftYesterday;

    private static final String ZONE_A_POLYGON = """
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

        adminUser = saveUser("auth-admin-" + s + "@infrapulse.gov.in", "Auth Admin", UserRole.PLATFORM_ADMIN);
        pmUser = saveUser("auth-pm-" + s + "@infrapulse.gov.in", "Auth PM", UserRole.PROJECT_MANAGER);
        vendorUser1 = saveUser("auth-v1-" + s + "@vendor.in", "Auth Vendor", UserRole.VENDOR);
        fieldUser = saveUser("auth-fe-" + s + "@infrapulse.gov.in", "Auth FE", UserRole.FIELD_ENGINEER);
        financeUser = saveUser("auth-fin-" + s + "@infrapulse.gov.in", "Auth Finance", UserRole.FINANCE_OFFICER);

        adminToken = jwtTokenProvider.generateAccessToken(adminUser);
        pmToken = jwtTokenProvider.generateAccessToken(pmUser);
        vendorToken1 = jwtTokenProvider.generateAccessToken(vendorUser1);
        fieldToken = jwtTokenProvider.generateAccessToken(fieldUser);
        financeToken = jwtTokenProvider.generateAccessToken(financeUser);

        vendor1 = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "AV1-" + s, "Auth Alpha " + s, "Lead",
            "av-" + s + "@vendor.in", "+91 981234" + s.substring(0, 4),
            null, "Addr", "Bengaluru", "Bengaluru Urban", "Karnataka", "560001",
            null, null, VendorStatus.ACTIVE, Set.of(ServiceCategory.TRENCHING), vendorUser1, adminUser
        ));

        project = createProject("AUTH-P1-" + s, "Primary Project");
        otherProject = createProject("AUTH-P2-" + s, "Other Project");
        projectVendorRepository.save(new ProjectVendor(project, vendor1, adminUser, "Primary"));

        zoneA = new WorkZone(
            UUID.randomUUID().toString(), "AZ-A-" + s, project, "Zone A", "Assigned zone",
            "560001", "MG Road", "Bengaluru", "Karnataka",
            new BigDecimal("12.9730"), new BigDecimal("77.5950"), ZoneStatus.ACTIVE, adminUser
        );
        zoneA.setBoundaryPolygonJson(ZONE_A_POLYGON);
        zoneA = workZoneRepository.save(zoneA);

        zoneB = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), "AZ-B-" + s, project, "Zone B", "Other zone",
            "560001", "Cubbon Park", "Bengaluru", "Karnataka",
            new BigDecimal("12.9800"), new BigDecimal("77.6100"), ZoneStatus.AVAILABLE, adminUser
        ));

        worker = new Worker();
        worker.setWorkerCode("INF-WRK-2026-A" + s.toUpperCase());
        worker.setFullName("Authorized Worker");
        worker.setMobileNumber("+91 9910" + s.hashCode() % 100000);
        worker.setJobRole("EXCAVATOR_OPERATOR");
        worker.setCurrentStatus(WorkerStatus.ASSIGNED);
        worker.setCreatedBy(adminUser);
        worker = workerRepository.save(worker);

        associationRepository.save(new WorkerVendorAssociation(worker, vendor1, LocalDate.now().minusMonths(1)));

        WorkerIdentityVerification verif = new WorkerIdentityVerification(worker, VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-2211");
        verif.setVerificationStatus(VerificationStatus.VERIFIED);
        verif.setVerifiedBy(pmUser);
        verif.setVerifiedAt(Instant.now());
        verificationRepository.save(verif);

        WorkerCertification cert = new WorkerCertification(worker, CertificationType.EXCAVATION_SAFETY, "NSC", LocalDate.now().minusMonths(1), LocalDate.now().plusMonths(11));
        cert.setVerificationStatus(CertificationStatus.VERIFIED);
        cert.setVerifiedBy(pmUser);
        cert.setVerifiedAt(Instant.now());
        certificationRepository.save(cert);

        WorkerProjectAssignment assignment = assignmentRepository.save(new WorkerProjectAssignment(
            worker, project, zoneA, vendor1,
            LocalDate.now().minusDays(1), LocalDate.now().plusDays(15), "EXCAVATOR_OPERATOR", adminUser
        ));

        WorkerVerificationConsent consent = new WorkerVerificationConsent();
        consent.setWorker(worker);
        consent.setPolicyVersion("WT-KYC-2026-V1");
        consent.setConsentStatus("GRANTED");
        consent.setPurposeNotice("Pre-shift KYC consent");
        consent.setProcessingService("InfraPulse Worker KYC Service");
        consent.setRetentionDisclosure("0s");
        consent.setAlternativeMethodNotice("Manual fallback");
        consent.setRecordedBy(vendorUser1);
        consentRepository.save(consent);

        Instant now = Instant.now();
        shiftToday = saveShift("SHF-TODAY-" + s, project, zoneA, assignment, LocalDate.now(), now.minus(1, ChronoUnit.HOURS), now.plus(6, ChronoUnit.HOURS));
        shiftOtherZone = saveShift("SHF-ZONEB-" + s, project, zoneB, null, LocalDate.now(), now.minus(1, ChronoUnit.HOURS), now.plus(6, ChronoUnit.HOURS));
        shiftYesterday = saveShift("SHF-YEST-" + s, project, zoneA, assignment, LocalDate.now().minusDays(1), now.minus(28, ChronoUnit.HOURS), now.minus(20, ChronoUnit.HOURS));
    }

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
        if (zoneA != null) workZoneRepository.deleteById(zoneA.getId());
        if (zoneB != null) workZoneRepository.deleteById(zoneB.getId());
        projectVendorRepository.deleteAll();
        if (project != null) projectRepository.deleteById(project.getId());
        if (otherProject != null) projectRepository.deleteById(otherProject.getId());
        if (vendor1 != null) vendorRepository.deleteById(vendor1.getId());
        policyRepository.findByPolicyKey("DEFAULT").ifPresent(p -> {
            p.setKycFaceMatchThreshold(0.62);
            p.setKycWeakMatchThreshold(0.48);
            p.setKycLivenessThreshold(0.55);
            p.setKycMaxGpsAccuracyMeters(50.0);
            p.setActiveSigningKeyVersion("WT-KEY-2026-V1");
            p.setUpdatedBy(null);
            policyRepository.save(p);
        });
        auditEventRepository.deleteAll();
        for (User u : List.of(adminUser, pmUser, vendorUser1, fieldUser, financeUser)) {
            if (u != null && u.getId() != null) {
                userRepository.deleteById(u.getId());
            }
        }
    }

    @Test
    void issuesSignedAuthorizationReceiptVerifiesLedgerAndBlocksScopeViolations() throws Exception {
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(passedPythonResult());

        String challengeId = issueChallenge();
        MvcResult verifyRes = mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "id.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .param("worker_id", worker.getId())
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shiftToday.getId())
                .param("challenge_id", challengeId)
                .param("consent_confirmed", "true")
                .param("gps_lat", "12.9730")
                .param("gps_lng", "77.5950")
                .param("gps_accuracy", "10.0")
                .param("document_type", "PAN")
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("AUTHORIZED"))
            .andExpect(jsonPath("$.data.publicAuthorizationReference").value(startsWith("WORKER-AUTH-")))
            .andExpect(jsonPath("$.data.verificationReceipt.auditIntegrityVerified").value(true))
            .andExpect(jsonPath("$.data.verificationReceipt.signatureAlgorithm").value("RS256"))
            .andReturn();

        String rawVerifyBody = verifyRes.getResponse().getContentAsString();
        assertFalse(rawVerifyBody.contains("BEGIN PRIVATE KEY"), "Receipt/response must never expose private keys");
        assertFalse(rawVerifyBody.contains("eyJ"), "Receipt/response must never expose full raw compact JWT");

        JsonNode dataNode = objectMapper.readTree(rawVerifyBody).path("data");
        String publicRef = dataNode.path("publicAuthorizationReference").asText();
        String sessionId = dataNode.path("sessionId").asText();

        // Receipt endpoint lookup + integrity verification
        MvcResult receiptRes = mockMvc.perform(get("/api/v1/workertrust/kyc/receipts/{ref}", publicRef)
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicAuthorizationReference").value(publicRef))
            .andExpect(jsonPath("$.data.auditEventHash").isNotEmpty())
            .andExpect(jsonPath("$.data.auditIntegrityVerified").value(true))
            .andReturn();
        assertFalse(receiptRes.getResponse().getContentAsString().contains("eyJ"));

        // Verify deterministic canonical JSON sorting & hash chain
        WorkerVerificationAuditEvent auditRow = verificationAuditRepository.findFirstBySessionIdOrderByCreatedAtDesc(sessionId).orElseThrow();
        assertTrue(auditRow.getCanonicalPayloadJson().contains("\"authorization_id\":\"" + publicRef + "\""));
        assertTrue(auditRow.getCanonicalPayloadJson().indexOf("\"authorization_id\"") < auditRow.getCanonicalPayloadJson().indexOf("\"worker_id\""));
        assertTrue(verificationAuditService.verifyRecordIntegrity(auditRow));

        AuditIntegrityReport report = auditIntegrityService.verifyChain(WorkerVerificationAuditService.LEDGER_SCOPE);
        assertEquals(AuditIntegrityStatus.VALID, report.getStatus());

        // Validate server-side: exact worker + project + zoneA + shiftToday + RS256 token passes
        WorkerShiftAuthorization authRow = authorizationRepository.findByPublicReference(publicRef).orElseThrow();
        String diagnosticJwt = workerAuthorizationService.mintDiagnosticShiftJwtForSession(authRow.getId());

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerId", worker.getId(),
                    "projectId", project.getId(),
                    "workZoneId", zoneA.getId(),
                    "shiftId", shiftToday.getId(),
                    "authorizationReference", publicRef,
                    "signedShiftJwt", diagnosticJwt
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(true))
            .andExpect(jsonPath("$.data.status").value("AUTHORIZED"));

        // Zone binding check: token for zoneA must NOT authorize zoneB
        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerId", worker.getId(),
                    "projectId", project.getId(),
                    "workZoneId", zoneB.getId(),
                    "shiftId", shiftOtherZone.getId(),
                    "authorizationReference", publicRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false));

        // Shift binding check: token for shiftToday must NOT authorize yesterday's/different shift
        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerId", worker.getId(),
                    "projectId", project.getId(),
                    "workZoneId", zoneA.getId(),
                    "shiftId", shiftYesterday.getId(),
                    "authorizationReference", publicRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false));

        // Vendor cannot revoke an authorization
        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/{ref}/revoke", publicRef)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\": \"Vendor trying to revoke\"}"))
            .andExpect(status().isForbidden());

        // Project Manager revokes authorization -> validation immediately blocks REVOKED
        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/{ref}/revoke", publicRef)
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\": \"Unauthorized equipment switch detected\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("REVOKED"))
            .andExpect(jsonPath("$.data.revocationReason").value(containsString("equipment switch")));

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerId", worker.getId(),
                    "projectId", project.getId(),
                    "workZoneId", zoneA.getId(),
                    "shiftId", shiftToday.getId(),
                    "signedShiftJwt", diagnosticJwt
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false))
            .andExpect(jsonPath("$.data.status").value("REVOKED"))
            .andExpect(jsonPath("$.data.blockingReason").value("AUTHORIZATION_REVOKED"));
    }

    @Test
    void expiredShiftAuthorizationAndManualFallbackDecisionAndPolicyAdminWork() throws Exception {
        when(workerKycClient.verify(any(), any(), any(), any(), any(), any(), any(), any(), any()))
            .thenReturn(PythonKycVerifyResult.serviceUnavailable("Python offline", 503));

        // 1. Offline KYC routes cleanly to MANUAL_REVIEW_REQUIRED (never bypasses)
        String challengeId = issueChallenge();
        MvcResult manualRes = mockMvc.perform(multipart("/api/workers/verify")
                .file(validJpeg("id_image", "id.jpg"))
                .file(validJpeg("selfie_frames", "f1.jpg"))
                .param("worker_id", worker.getId())
                .param("assigned_project_id", project.getId())
                .param("zone_id", zoneA.getId())
                .param("shift_id", shiftToday.getId())
                .param("challenge_id", challengeId)
                .param("consent_confirmed", "true")
                .param("gps_lat", "12.9730")
                .param("gps_lng", "77.5950")
                .param("gps_accuracy", "10.0")
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("MANUAL_REVIEW_REQUIRED"))
            .andExpect(jsonPath("$.data.publicAuthorizationReference").isEmpty())
            .andReturn();

        String sessionId = objectMapper.readTree(manualRes.getResponse().getContentAsString()).path("data").path("sessionId").asText();

        // Vendor cannot self-approve manual decision; Finance cannot access
        mockMvc.perform(post("/api/v1/workertrust/kyc/sessions/{s}/manual-decision", sessionId)
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVED\",\"notes\":\"Vendor attempt\"}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/workertrust/kyc/sessions/{s}/manual-decision", sessionId)
                .header("Authorization", "Bearer " + financeToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVED\",\"notes\":\"Finance attempt\"}"))
            .andExpect(status().isForbidden());

        // Project Manager inspects physical ID card and approves -> mints WORKER-AUTH token & receipt
        MvcResult approvedRes = mockMvc.perform(post("/api/v1/workertrust/kyc/sessions/{s}/manual-decision", sessionId)
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVED\",\"notes\":\"Verified physical Driving License and worker at gate.\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.publicReference").value(startsWith("WORKER-AUTH-")))
            .andExpect(jsonPath("$.data.status").value("AUTHORIZED"))
            .andExpect(jsonPath("$.data.receipt.auditIntegrityVerified").value(true))
            .andReturn();

        String authRef = objectMapper.readTree(approvedRes.getResponse().getContentAsString()).path("data").path("publicReference").asText();

        // Simulate token expiration -> validate endpoint rejects EXPIRED
        WorkerShiftAuthorization auth = authorizationRepository.findByPublicReference(authRef).orElseThrow();
        auth.setExpiresAt(Instant.now().minusSeconds(60));
        authorizationRepository.save(auth);

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/validate")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerId", worker.getId(),
                    "projectId", project.getId(),
                    "workZoneId", zoneA.getId(),
                    "shiftId", shiftToday.getId(),
                    "authorizationReference", authRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.valid").value(false))
            .andExpect(jsonPath("$.data.status").value("EXPIRED"));

        // Admin policy & signing key version update; non-admin blocked
        mockMvc.perform(put("/api/v1/workertrust/kyc/policy")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"kycFaceMatchThreshold\": 0.70}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/workertrust/kyc/policy")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"kycFaceMatchThreshold\": 0.68, \"activeSigningKeyVersion\": \"WT-KEY-2026-V2\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.kycFaceMatchThreshold").value(0.68))
            .andExpect(jsonPath("$.data.activeSigningKeyVersion").value("WT-KEY-2026-V2"));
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

    private Project createProject(String code, String name) {
        return projectRepository.save(new Project(
            UUID.randomUUID().toString(), code, name, "Stage 4 Test Project",
            ProjectType.FIBER_OPTIC, "InfraDept", "South", "Karnataka", "Bengaluru", "560001",
            LocalDate.now().minusDays(5), LocalDate.now().plusDays(60),
            new BigDecimal("1500000"), ProjectStatus.ACTIVE, pmUser, adminUser
        ));
    }

    private WorkerShift saveShift(
        String code, Project p, WorkZone z, WorkerProjectAssignment assignment,
        LocalDate date, Instant start, Instant end
    ) {
        WorkerShift s = new WorkerShift();
        s.setShiftCode(code);
        s.setProject(p);
        s.setWorkZone(z);
        s.setVendor(vendor1);
        s.setWorkerAssignment(assignment);
        s.setShiftName("Test Shift " + code);
        s.setShiftDate(date);
        s.setStartTime(start);
        s.setEndTime(end);
        s.setShiftStatus("ACTIVE");
        s.setCreatedBy(pmUser);
        return shiftRepository.save(s);
    }

    private String issueChallenge() {
        WorkerVerificationChallenge ch = new WorkerVerificationChallenge();
        ch.setChallengeCode("INF-CHL-" + UUID.randomUUID().toString().substring(0, 10));
        ch.setWorker(worker);
        ch.setProject(project);
        ch.setWorkZone(zoneA);
        ch.setShift(shiftToday);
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
            "worker-kyc-cpu-v1", "WT-KYC-2026-V1", true, 92L,
            false, List.of(), "OPENCV_CLAHE_SHARPEN",
            KycStageStatus.PASSED, "XXXXXX123F", 0.91,
            KycStageStatus.PASSED, "STRONG_MATCH", 0.89, false,
            KycStageStatus.PASSED, 0.85, "CHALLENGE_FRAME_SEQUENCE", false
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
}
