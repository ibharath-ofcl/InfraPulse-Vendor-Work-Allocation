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
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.*;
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
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "workertrust.storage.local-dir=target/test-uploads/workertrust")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WorkerTrustEndToEndIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectVendorRepository projectVendorRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private WorkerSiteAccessRepository siteAccessRepository;
    @Autowired private WorkerIncidentRepository incidentRepository;
    @Autowired private WorkerAccessSuspensionRepository suspensionRepository;
    @Autowired private WorkerApprovalRepository approvalRepository;
    @Autowired private WorkerProjectAssignmentRepository assignmentRepository;
    @Autowired private WorkerQrCredentialRepository qrCredentialRepository;
    @Autowired private WorkerCertificationRepository certificationRepository;
    @Autowired private WorkerIdentityVerificationRepository verificationRepository;
    @Autowired private WorkerDocumentRepository documentRepository;
    @Autowired private WorkerConsentRepository consentRepository;
    @Autowired private WorkerVendorAssociationRepository associationRepository;
    @Autowired private WorkerNotificationRepository notificationRepository;
    @Autowired private WorkerTrustPolicyRepository policyRepository;
    @Autowired private WorkerRepository workerRepository;

    private User adminUser;
    private User pmUser;
    private User vendorUser1;
    private User vendorUser2;
    private User fieldUser;
    private User financeUser;

    private String adminToken;
    private String pmToken;
    private String vendorToken1;
    private String vendorToken2;
    private String fieldToken;
    private String financeToken;

    private Vendor vendor1;
    private Vendor vendor2;
    private Project project;
    private WorkZone workZone;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 6);

        adminUser = saveUser("wt-admin-" + suffix + "@infrapulse.gov.in", "WT Admin", UserRole.PLATFORM_ADMIN);
        pmUser = saveUser("wt-pm-" + suffix + "@infrapulse.gov.in", "WT Manager", UserRole.PROJECT_MANAGER);
        vendorUser1 = saveUser("wt-vendor1-" + suffix + "@vendor.in", "WT Vendor One", UserRole.VENDOR);
        vendorUser2 = saveUser("wt-vendor2-" + suffix + "@vendor.in", "WT Vendor Two", UserRole.VENDOR);
        fieldUser = saveUser("wt-field-" + suffix + "@infrapulse.gov.in", "WT Field Engineer", UserRole.FIELD_ENGINEER);
        financeUser = saveUser("wt-finance-" + suffix + "@infrapulse.gov.in", "WT Finance Officer", UserRole.FINANCE_OFFICER);

        adminToken = jwtTokenProvider.generateAccessToken(adminUser);
        pmToken = jwtTokenProvider.generateAccessToken(pmUser);
        vendorToken1 = jwtTokenProvider.generateAccessToken(vendorUser1);
        vendorToken2 = jwtTokenProvider.generateAccessToken(vendorUser2);
        fieldToken = jwtTokenProvider.generateAccessToken(fieldUser);
        financeToken = jwtTokenProvider.generateAccessToken(financeUser);

        vendor1 = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(),
            "WT-V1-" + suffix,
            "WT Alpha Contractors " + suffix,
            "Rajesh V1",
            "v1-" + suffix + "@vendor.in",
            "+91 981110" + suffix.substring(0, 4),
            null,
            "Anna Nagar",
            "Chennai",
            "Chennai",
            "Tamil Nadu",
            "600040",
            null,
            null,
            VendorStatus.ACTIVE,
            Set.of(ServiceCategory.TRENCHING),
            vendorUser1,
            adminUser
        ));

        vendor2 = vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(),
            "WT-V2-" + suffix,
            "WT Beta Contractors " + suffix,
            "Suresh V2",
            "v2-" + suffix + "@vendor.in",
            "+91 982220" + suffix.substring(0, 4),
            null,
            "Indiranagar",
            "Bengaluru",
            "Bengaluru Urban",
            "Karnataka",
            "560038",
            null,
            null,
            VendorStatus.ACTIVE,
            Set.of(ServiceCategory.ROAD_RESURFACING),
            vendorUser2,
            adminUser
        ));

        project = projectRepository.save(new Project(
            UUID.randomUUID().toString(),
            "WT-PRJ-" + suffix,
            "Metro Ducting Corridor " + suffix,
            "WorkerTrust E2E Corridor",
            ProjectType.FIBER_OPTIC,
            "Municipal Infra",
            "South",
            "Karnataka",
            "Bengaluru",
            "560038",
            LocalDate.now().minusDays(5),
            LocalDate.now().plusDays(60),
            new BigDecimal("1000000"),
            ProjectStatus.ACTIVE,
            pmUser,
            adminUser
        ));

        projectVendorRepository.save(new ProjectVendor(project, vendor1, adminUser, "Authorized E2E contractor"));

        workZone = workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(),
            "WT-WZ-" + suffix,
            project,
            "Sector 1 Trenching",
            "Primary E2E zone",
            "560038",
            "Indiranagar",
            "Bengaluru",
            "Karnataka",
            new BigDecimal("12.9716"),
            new BigDecimal("77.5946"),
            ZoneStatus.AVAILABLE,
            adminUser
        ));
    }

    @AfterEach
    void tearDown() {
        siteAccessRepository.deleteAll();
        incidentRepository.deleteAll();
        suspensionRepository.deleteAll();
        approvalRepository.deleteAll();
        assignmentRepository.deleteAll();
        qrCredentialRepository.deleteAll();
        certificationRepository.deleteAll();
        verificationRepository.deleteAll();
        documentRepository.deleteAll();
        consentRepository.deleteAll();
        associationRepository.deleteAll();
        notificationRepository.deleteAll();
        workerRepository.deleteAll();
        policyRepository.deleteAll();
        if (workZone != null) workZoneRepository.deleteById(workZone.getId());
        projectVendorRepository.deleteAll();
        if (project != null) projectRepository.deleteById(project.getId());
        if (vendor1 != null) vendorRepository.deleteById(vendor1.getId());
        if (vendor2 != null) vendorRepository.deleteById(vendor2.getId());
        for (User u : new User[]{adminUser, pmUser, vendorUser1, vendorUser2, fieldUser, financeUser}) {
            if (u != null) userRepository.deleteById(u.getId());
        }
    }

    private User saveUser(String email, String fullName, UserRole role) {
        return userRepository.save(new User(
            UUID.randomUUID().toString(),
            fullName,
            email,
            passwordEncoder.encode("Password123!"),
            "+91 99000" + Math.abs(email.hashCode() % 100000),
            role,
            UserStatus.ACTIVE
        ));
    }

    @Test
    @DisplayName("Full E2E WorkerTrust 17-Step Workflow & Negative Security Controls")
    void testCompleteWorkerTrustLifecycleAndSecurityControls() throws Exception {
        String uniqueMobile = "+91 97" + (System.nanoTime() % 100000000L);

        // 0. Unauthenticated request blocked
        mockMvc.perform(get("/api/v1/workertrust/workers"))
            .andExpect(status().isUnauthorized());

        // 1-4. Vendor registers new worker with informed consent
        RegisterWorkerRequest regReq = new RegisterWorkerRequest(
            "Arjun Rao",
            uniqueMobile,
            "arjun.rao@vendor.in",
            LocalDate.of(1993, 4, 15),
            "GENERAL_WORKER",
            "6 years conduit & trenching",
            "Meera Rao",
            "+91 9811122334",
            null,
            true,
            VerificationMethod.OFFLINE_UIDAI_XML_CONSENT,
            "554433221199",
            "Ward 14, Bengaluru 560038",
            6,
            "ITI Utility Tech",
            "NSC Trenching Safety"
        );

        MvcResult regRes = mockMvc.perform(post("/api/v1/workertrust/workers")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(regReq)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.workerCode", startsWith("INF-WRK-")))
            .andExpect(jsonPath("$.data.currentStatus").value("PENDING_REVIEW"))
            .andReturn();

        JsonNode workerNode = objectMapper.readTree(regRes.getResponse().getContentAsString()).path("data");
        String workerId = workerNode.get("id").asText();
        String workerCode = workerNode.get("workerCode").asText();

        // Duplicate registration rejected
        mockMvc.perform(post("/api/v1/workertrust/workers")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(regReq)))
            .andExpect(status().isBadRequest());

        // 5. Vendor uploads photo & real verification PDF, and rejects invalid exe upload
        MockMultipartFile photoFile = new MockMultipartFile(
            "file", "portrait.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x10}
        );
        mockMvc.perform(multipart("/api/v1/workertrust/workers/" + workerId + "/photo")
                .file(photoFile)
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.photoReference").value("/api/v1/workertrust/workers/" + workerId + "/photo"));

        MockMultipartFile pdfFile = new MockMultipartFile(
            "file", "id_proof.pdf", "application/pdf", "%PDF-1.4\n%Test\n".getBytes()
        );
        MvcResult docRes = mockMvc.perform(multipart("/api/v1/workertrust/workers/" + workerId + "/documents/upload")
                .file(pdfFile)
                .param("documentType", "GOVT_ID_OFFLINE_VERIFY")
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.originalFilename").value("id_proof.pdf"))
            .andReturn();

        String docId = objectMapper.readTree(docRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // Invalid document type rejected
        MockMultipartFile exeFile = new MockMultipartFile("file", "bad.exe", "application/x-msdownload", "MZ".getBytes());
        mockMvc.perform(multipart("/api/v1/workertrust/workers/" + workerId + "/documents/upload")
                .file(exeFile)
                .param("documentType", "GOVT_ID_OFFLINE_VERIFY")
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isBadRequest());

        // Cross-Vendor IDOR & Unauthorized Document Access checks
        mockMvc.perform(get("/api/v1/workertrust/workers/" + workerId)
                .header("Authorization", "Bearer " + vendorToken2))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/workertrust/documents/" + docId + "/file")
                .header("Authorization", "Bearer " + vendorToken2))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/workertrust/documents/" + docId + "/file")
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/workertrust/documents/" + docId + "/file")
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isForbidden());

        // PM can download & review document
        mockMvc.perform(get("/api/v1/workertrust/documents/" + docId + "/file")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk());

        // 6. Identity verification submitted with consent; unverified worker blocked from assignment
        SubmitVerificationRequest verifReq = new SubmitVerificationRequest(
            VerificationMethod.MANUAL_REVIEW,
            "DL-KA01-2020-7788",
            "Manual driving license check for gate clearance",
            true,
            LocalDate.now().plusYears(3)
        );
        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/verifications")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(verifReq)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.verificationReference").value("XXXX-XXXX-7788"))
            .andExpect(jsonPath("$.data.verificationStatus").value("UNDER_REVIEW"));

        // Invalid project assignment before PM approval
        AssignWorkerRequest assignReq = new AssignWorkerRequest(
            project.getId(), workZone.getId(), LocalDate.now(), LocalDate.now().plusDays(15), "GENERAL_WORKER"
        );
        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/assignments")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(assignReq)))
            .andExpect(status().isBadRequest());

        // 7-8. PM receives notification, reviews doc, approves worker
        mockMvc.perform(get("/api/v1/workertrust/notifications")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.content", not(empty())));

        mockMvc.perform(patch("/api/v1/workertrust/documents/" + docId + "/review")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ReviewDocumentRequest(DocumentStatus.VERIFIED, "ID proof clear"))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/approval")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new WorkerApprovalRequest(ApprovalDecision.APPROVED, "Docs & consent verified"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.currentStatus").value("APPROVED"));

        // Unassigned worker blocked from gate entry
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(workerCode, project.getId(), workZone.getId(), "GATE-1"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("NO_ACTIVE_ASSIGNMENT"));

        // 9. Vendor assigns approved worker (Cross-vendor assignment rejected with 403)
        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/assignments")
                .header("Authorization", "Bearer " + vendorToken2)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(assignReq)))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/assignments")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(assignReq)))
            .andExpect(status().isCreated());

        // Overlapping assignment rejected
        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/assignments")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(assignReq)))
            .andExpect(status().isBadRequest());

        // 10. System generates QR badge with opaque payload ONLY (zero Aadhaar/PAN)
        MvcResult qrRes = mockMvc.perform(get("/api/v1/workertrust/workers/" + workerId + "/qr-badge")
                .header("Authorization", "Bearer " + vendorToken1))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.opaqueToken", startsWith("INFRAPULSE:WRK:")))
            .andReturn();

        String qrToken = objectMapper.readTree(qrRes.getResponse().getContentAsString()).path("data").path("opaqueToken").asText();
        assertFalse(qrToken.contains("554433221199"));
        assertFalse(qrToken.contains("7788"));

        // Invalid QR rejected
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest("INFRAPULSE:WRK:FAKE-TOKEN:" + workerCode, project.getId(), workZone.getId(), "GATE-1"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("INVALID_OR_REVOKED_QR"));

        // 11-13. Field Engineer validates QR, checks in with device GPS, duplicate check-in blocked, then checks out
        mockMvc.perform(post("/api/v1/workertrust/site-access/validate-qr")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(qrToken, project.getId(), workZone.getId(), "GATE-1"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(true));

        SiteCheckInRequest gpsCheckIn = new SiteCheckInRequest(qrToken, project.getId(), workZone.getId(), "GATE-1", 12.9716, 77.5946, "DEVICE_REPORTED");
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(gpsCheckIn)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(true))
            .andExpect(jsonPath("$.data.accessStatus").value("ALLOW_ENTRY"));

        // Anti-passback / concurrent duplicate check-in blocked
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(gpsCheckIn)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("ALREADY_CHECKED_IN"));

        // Emergency headcount includes worker
        mockMvc.perform(get("/api/v1/workertrust/site-access/emergency-headcount")
                .param("projectId", project.getId())
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.totalCheckedIn", greaterThanOrEqualTo(1)));

        // 14-15. Field Engineer checks worker out & attendance history displays GPS source
        mockMvc.perform(post("/api/v1/workertrust/site-access/check-out")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckOutRequest(workerCode))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(true));

        mockMvc.perform(get("/api/v1/workertrust/site-access/attendance")
                .header("Authorization", "Bearer " + fieldToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.content[0].locationSource").value("DEVICE_REPORTED"));

        // Revoked QR strictly blocked even with valid workerCode suffix
        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/qr-badge/revoke")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(qrToken, project.getId(), workZone.getId(), "GATE-1"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("INVALID_OR_REVOKED_QR"));

        // Regenerate QR + Suspend worker -> blocked by suspension; Expired cert -> blocked
        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/qr-badge/regenerate")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/suspend")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SuspendWorkerRequest("Safety helmet infraction under review", LocalDate.now().plusDays(5)))))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(workerCode, project.getId(), workZone.getId(), "GATE-1"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("WORKER_SUSPENDED"));

        mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/reactivate")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new ReactivateWorkerRequest("Retraining verified"))))
            .andExpect(status().isOk());

        // Expired verified certification blocks entry
        MvcResult certRes = mockMvc.perform(post("/api/v1/workertrust/workers/" + workerId + "/certifications")
                .header("Authorization", "Bearer " + vendorToken1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new AddCertificationRequest(
                    CertificationType.GENERAL_CONSTRUCTION_SAFETY, "NSC", "CERT-EXP-1",
                    LocalDate.now().minusYears(2), LocalDate.now().minusDays(2), null))))
            .andExpect(status().isCreated())
            .andReturn();
        String certId = objectMapper.readTree(certRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(patch("/api/v1/workertrust/certifications/" + certId + "/verify")
                .param("status", "VERIFIED")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/workertrust/site-access/check-in")
                .header("Authorization", "Bearer " + fieldToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SiteCheckInRequest(workerCode, project.getId(), workZone.getId(), "GATE-1"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.allowed").value(false))
            .andExpect(jsonPath("$.data.blockingReason").value("CERTIFICATION_EXPIRED"));

        // 16. Admin inspects audit history & updates policy
        mockMvc.perform(get("/api/v1/workertrust/audit")
                .param("workerId", workerId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.content", not(empty())));

        UpdateWorkerTrustPolicyRequest polReq = new UpdateWorkerTrustPolicyRequest(true, true, true, true, true, false, 180, 90, 10);
        mockMvc.perform(put("/api/v1/workertrust/admin/policies")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(polReq)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.qrValidityDays").value(180));

        // Non-admin blocked from updating policies
        mockMvc.perform(put("/api/v1/workertrust/admin/policies")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(polReq)))
            .andExpect(status().isForbidden());

        // 17. Finance Officer receives strictly redacted workforce info & commercial linkage only
        mockMvc.perform(get("/api/v1/workertrust/workers/" + workerId)
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.workerCode").value(workerCode))
            .andExpect(jsonPath("$.data.mobileNumber").value("RESTRICTED"))
            .andExpect(jsonPath("$.data.email").isEmpty())
            .andExpect(jsonPath("$.data.documents", hasSize(0)))
            .andExpect(jsonPath("$.data.verifications", hasSize(0)))
            .andExpect(jsonPath("$.data.incidents", hasSize(0)))
            .andExpect(jsonPath("$.data.qrBadge").isEmpty());

        mockMvc.perform(get("/api/v1/workertrust/finance/workforce-records")
                .header("Authorization", "Bearer " + financeToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data[?(@.workerCode=='" + workerCode + "')]").exists());
    }
}
