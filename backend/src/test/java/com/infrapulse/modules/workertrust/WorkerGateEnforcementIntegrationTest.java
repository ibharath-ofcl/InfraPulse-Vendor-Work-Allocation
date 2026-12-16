package com.infrapulse.modules.workertrust;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import com.infrapulse.modules.workassignment.enums.ReleaseStatus;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workdependency.dto.PrerequisiteReleaseRequest;
import com.infrapulse.modules.workertrust.client.WorkerKycClient;
import com.infrapulse.modules.workertrust.dto.PythonKycVerifyResult;
import com.infrapulse.modules.workertrust.dto.SiteCheckInRequest;
import com.infrapulse.modules.workertrust.dto.SiteCheckOutRequest;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class WorkerGateEnforcementIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;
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

    @MockBean
    private WorkerKycClient workerKycClient;

    private User adminUser, pmUser, vendorUser, fieldUser;
    private String adminToken, pmToken, vendorToken, fieldToken;
    private Vendor vendor;
    private Project project;
    private WorkZone zoneA, zoneB;
    private Worker worker;
    private WorkerShift shiftToday;
    private WorkAssignment workPackage;
    private String qrTokenPayload;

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
        String s = UUID.randomUUID().toString().substring(0, 6);

        adminUser = saveUser("g-admin-" + s + "@infrapulse.gov.in", "Gate Admin", UserRole.PLATFORM_ADMIN);
        pmUser = saveUser("g-pm-" + s + "@infrapulse.gov.in", "Gate PM", UserRole.PROJECT_MANAGER);
        vendorUser = saveUser("g-vnd-" + s + "@vendor.in", "Gate Vendor", UserRole.VENDOR);
        fieldUser = saveUser("g-fe-" + s + "@infrapulse.gov.in", "Gate FE", UserRole.FIELD_ENGINEER);

        adminToken = jwtTokenProvider.generateAccessToken(adminUser);
        pmToken = jwtTokenProvider.generateAccessToken(pmUser);
        vendorToken = jwtTokenProvider.generateAccessToken(vendorUser);
        fieldToken = jwtTokenProvider.generateAccessToken(fieldUser);

        vendor = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), "GV-" + s, "Gate Contractors " + s, "Owner",
            "gv-" + s + "@vendor.in", "+91 9844" + s.hashCode() % 100000,
            null, "Addr", "Bengaluru", "Bengaluru Urban", "Karnataka", "560001",
            null, null, VendorStatus.ACTIVE, Set.of(ServiceCategory.TRENCHING), vendorUser, adminUser
        ));

        project = projectRepository.save(new Project(
            UUID.randomUUID().toString(), "G-PRJ-" + s, "Gate Corridor " + s, "Stage 5 Gate Test",
            ProjectType.FIBER_OPTIC, "InfraDept", "South", "Karnataka", "Bengaluru", "560001",
            LocalDate.now().minusDays(5), LocalDate.now().plusDays(45),
            new BigDecimal("1800000"), ProjectStatus.ACTIVE, pmUser, adminUser
        ));
        projectVendorRepository.save(new ProjectVendor(project, vendor, adminUser, "Authorized"));

        zoneA = new WorkZone(
            UUID.randomUUID().toString(), "G-WZA-" + s, project, "Gate Zone A", "Assigned zone",
            "560001", "MG Road", "Bengaluru", "Karnataka",
            new BigDecimal("12.9730"), new BigDecimal("77.5950"), ZoneStatus.ACTIVE, adminUser
        );
        zoneA.setBoundaryPolygonJson(ZONE_A_POLY);
        zoneA = workZoneRepository.save(zoneA);

        zoneB = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), "G-WZB-" + s, project, "Gate Zone B", "Other zone",
            "560001", "Brigade Road", "Bengaluru", "Karnataka",
            new BigDecimal("12.9710"), new BigDecimal("77.6100"), ZoneStatus.AVAILABLE, adminUser
        ));

        workPackage = workAssignmentRepository.save(new WorkAssignment(
            UUID.randomUUID().toString(),
            "INF-WA-G-" + s.toUpperCase(),
            project,
            zoneA,
            vendor,
            WorkType.TRENCHING,
            "Excavation Gate Package",
            "Requires verified crew before start",
            LocalDate.now().minusDays(1),
            LocalDate.now().plusDays(10),
            AssignmentPriority.HIGH,
            AssignmentStatus.ACCEPTED,
            "Follow trenching SOP",
            pmUser
        ));

        worker = new Worker();
        worker.setWorkerCode("INF-WRK-2026-G" + s.toUpperCase());
        worker.setFullName("Gate Enforced Worker");
        worker.setMobileNumber("+91 9920" + s.hashCode() % 100000);
        worker.setJobRole("EXCAVATOR_OPERATOR");
        worker.setCurrentStatus(WorkerStatus.ASSIGNED);
        worker.setCreatedBy(adminUser);
        worker = workerRepository.save(worker);

        associationRepository.save(new WorkerVendorAssociation(worker, vendor, LocalDate.now().minusMonths(1)));

        WorkerIdentityVerification verif = new WorkerIdentityVerification(worker, VerificationMethod.MANUAL_REVIEW, "XXXX-XXXX-4411");
        verif.setVerificationStatus(VerificationStatus.VERIFIED);
        verif.setVerifiedBy(pmUser);
        verif.setVerifiedAt(Instant.now());
        verificationRepository.save(verif);

        WorkerCertification cert = new WorkerCertification(worker, CertificationType.EXCAVATION_SAFETY, "NSC", LocalDate.now().minusMonths(1), LocalDate.now().plusMonths(11));
        cert.setVerificationStatus(CertificationStatus.VERIFIED);
        cert.setVerifiedBy(pmUser);
        cert.setVerifiedAt(Instant.now());
        certificationRepository.save(cert);

        WorkerProjectAssignment wpa = workerAssignmentRepository.save(new WorkerProjectAssignment(
            worker, project, zoneA, vendor,
            LocalDate.now().minusDays(1), LocalDate.now().plusDays(15), "EXCAVATOR_OPERATOR", adminUser
        ));

        String rawQr = "WRK-SEC-" + UUID.randomUUID().toString().replace("-", "");
        qrTokenPayload = "INFRAPULSE:WRK:" + rawQr + ":" + worker.getWorkerCode();
        qrCredentialRepository.save(new WorkerQrCredential(
            worker, HashUtil.sha256(rawQr), qrTokenPayload, Instant.now().plus(180, ChronoUnit.DAYS), pmUser
        ));

        WorkerVerificationConsent consent = new WorkerVerificationConsent();
        consent.setWorker(worker);
        consent.setPolicyVersion("WT-KYC-2026-V1");
        consent.setConsentStatus("GRANTED");
        consent.setPurposeNotice("Pre-shift KYC");
        consent.setProcessingService("InfraPulse Worker KYC Service");
        consent.setRetentionDisclosure("0s");
        consent.setAlternativeMethodNotice("Manual fallback");
        consent.setRecordedBy(vendorUser);
        consentRepository.save(consent);

        Instant now = Instant.now();
        shiftToday = new WorkerShift();
        shiftToday.setShiftCode("INF-SHF-G-" + s.toUpperCase());
        shiftToday.setProject(project);
        shiftToday.setWorkZone(zoneA);
        shiftToday.setVendor(vendor);
        shiftToday.setWorkerAssignment(wpa);
        shiftToday.setShiftName("Day Operations Shift");
        shiftToday.setShiftDate(LocalDate.now());
        shiftToday.setStartTime(now.minus(1, ChronoUnit.HOURS));
        shiftToday.setEndTime(now.plus(8, ChronoUnit.HOURS));
        shiftToday.setShiftStatus("ACTIVE");
        shiftToday.setCreatedBy(pmUser);
        shiftToday = shiftRepository.save(shiftToday);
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
        shiftRepository.deleteAll();
        notificationRepository.deleteAll();
        workerAssignmentRepository.deleteAll();
        certificationRepository.deleteAll();
        verificationRepository.deleteAll();
        associationRepository.deleteAll();
        workerRepository.deleteAll();
        if (zoneA != null) workZoneRepository.deleteById(zoneA.getId());
        if (zoneB != null) workZoneRepository.deleteById(zoneB.getId());
        projectVendorRepository.deleteAll();
        if (project != null) projectRepository.deleteById(project.getId());
        if (vendor != null) vendorRepository.deleteById(vendor.getId());
        auditEventRepository.deleteAll();
        for (User u : List.of(adminUser, pmUser, vendorUser, fieldUser)) {
            if (u != null && u.getId() != null) {
                userRepository.deleteById(u.getId());
            }
        }
    }

    @Test
    void enforcesPreShiftKycAcrossSiteCheckInEvidenceAndWorkExecutionGates() throws Exception {
        // 1. Enable all three Stage 5 enforcement flags via Admin policy API
        mockMvc.perform(put("/api/v1/workertrust/kyc/policy")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "requirePreShiftKycForSiteEntry", true,
                    "requirePreShiftKycForEvidence", true,
                    "requirePreShiftKycForWorkExecution", true
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.requirePreShiftKycForSiteEntry").value(true))
            .andExpect(jsonPath("$.data.requirePreShiftKycForEvidence").value(true))
            .andExpect(jsonPath("$.data.requirePreShiftKycForWorkExecution").value(true));

        // 2. Site check-in MUST block worker without completed Video KYC even with valid QR
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(qrTokenPayload, project.getId(), zoneA.getId(), "GATE-01"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("PRE_SHIFT_KYC_REQUIRED"));

        // 3. Evidence upload BEFORE pre-shift KYC is strictly blocked (400)
        byte[] validImgBytes = createTestPngBytes();
        mockMvc.perform(multipart("/api/v1/work-assignments/{id}/evidence", workPackage.getId())
                .file(new MockMultipartFile("files", "trench.png", "image/png", validImgBytes))
                .param("category", EvidenceCategory.WORK_IN_PROGRESS.name())
                .param("description", "Attempt before KYC")
                .param("latitude", "12.9730")
                .param("longitude", "77.5950")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("Pre-shift Video KYC")));

        // 4. Starting work execution (ACCEPTED -> IN_PROGRESS) BEFORE pre-shift KYC is strictly blocked
        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", workPackage.getId())
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"IN_PROGRESS\",\"reason\":\"Starting before KYC\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("Pre-shift Video KYC")));

        // 5. Complete Pre-Shift Video KYC -> obtains WORKER-AUTH-... token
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
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.overallStatus").value("AUTHORIZED"))
            .andReturn();

        String authRef = objectMapper.readTree(verifyRes.getResponse().getContentAsString())
            .path("data").path("publicAuthorizationReference").asText();
        assertTrue(authRef.startsWith("WORKER-AUTH-"));

        // 6. Attempting to use Zone A authRef at Zone B at the gate MUST be blocked
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(
                    qrTokenPayload, project.getId(), zoneB.getId(), "GATE-02", null, null, null, authRef))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("WRONG_WORK_ZONE"));

        // 7. Site check-in at Zone A with valid KYC now SUCCEEDS & records authRef
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(
                    qrTokenPayload, project.getId(), zoneA.getId(), "GATE-01", 12.9730, 77.5950, "DEVICE_REPORTED", authRef))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(true))
            .andExpect(jsonPath("$.data.shiftAuthorizationRef").value(authRef));

        // 8. Work execution start & evidence upload NOW SUCCEED cleanly & persist authRef
        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", workPackage.getId())
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "status", "IN_PROGRESS",
                    "reason", "Verified crew entered zone",
                    "shiftAuthorizationRef", authRef
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"));

        assertEquals(authRef, workAssignmentRepository.findById(workPackage.getId()).orElseThrow().getShiftAuthorizationRef());

        mockMvc.perform(multipart("/api/v1/work-assignments/{id}/evidence", workPackage.getId())
                .file(new MockMultipartFile("files", "trench_verified.png", "image/png", validImgBytes))
                .param("category", EvidenceCategory.WORK_IN_PROGRESS.name())
                .param("description", "Post-KYC verified geo-tagged evidence")
                .param("latitude", "12.9730")
                .param("longitude", "77.5950")
                .param("workerId", worker.getId())
                .param("shiftAuthorizationRef", authRef)
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data[0].shiftAuthorizationRef").value(authRef))
            .andExpect(jsonPath("$.data[0].workerCode").value(worker.getWorkerCode()));

        // Submit work for review -> release prerequisite passes while shift auth valid
        mockMvc.perform(patch("/api/v1/work-assignments/{id}/status", workPackage.getId())
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"SUBMITTED_FOR_REVIEW\",\"reason\":\"Trench ready\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/work-assignments/{id}/release", workPackage.getId())
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new PrerequisiteReleaseRequest(ReleaseStatus.RELEASED, "Verified work & KYC"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.releaseStatus").value("RELEASED"));

        // 9. Check-out worker, revoke shift authorization -> BOTH subsequent check-in AND evidence upload with revoked ref MUST fail!
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-out")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckOutRequest(worker.getWorkerCode()))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/kyc/authorizations/{ref}/revoke", authRef)
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\": \"Shift credential suspended post inspection\"}"))
            .andExpect(status().isOk());

        // Even if policy toggle is later relaxed, an active revoked shift authorization still blocks entry!
        mockMvc.perform(put("/api/v1/workertrust/kyc/policy")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"requirePreShiftKycForSiteEntry\": false}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(qrTokenPayload, project.getId(), zoneA.getId(), "GATE-01"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("PRE_SHIFT_KYC_REVOKED"));

        mockMvc.perform(multipart("/api/v1/work-assignments/{id}/evidence", workPackage.getId())
                .file(new MockMultipartFile("files", "trench_revoked.png", "image/png", validImgBytes))
                .param("category", EvidenceCategory.WORK_IN_PROGRESS.name())
                .param("description", "Attempt with revoked shift ref")
                .param("latitude", "12.9730")
                .param("longitude", "77.5950")
                .param("shiftAuthorizationRef", authRef)
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value(containsString("REVOKED")));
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
            "worker-kyc-cpu-v1", "WT-KYC-2026-V1", true, 85L,
            false, List.of(), "OPENCV_CLAHE",
            KycStageStatus.PASSED, "XXXXXX111A", 0.90,
            KycStageStatus.PASSED, "STRONG_MATCH", 0.88, false,
            KycStageStatus.PASSED, 0.84, "CHALLENGE_FRAME_SEQUENCE", false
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
