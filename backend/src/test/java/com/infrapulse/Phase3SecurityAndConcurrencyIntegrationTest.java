package com.infrapulse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.audit.AuditEvent;
import com.infrapulse.common.audit.AuditEventRepository;
import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.ApiException;
import com.infrapulse.modules.ai.client.AiInferenceClient;
import com.infrapulse.modules.ai.dto.AiDetectionDto;
import com.infrapulse.modules.ai.dto.AiImageQualityDto;
import com.infrapulse.modules.ai.dto.BoundingBoxDto;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.commandcenter.repository.AlertAcknowledgementRepository;
import com.infrapulse.modules.commandcenter.repository.OperationalAlertRepository;
import com.infrapulse.modules.evidence.entity.WorkEvidence;
import com.infrapulse.modules.evidence.model.EvidenceCategory;
import com.infrapulse.modules.evidence.repository.WorkEvidenceRepository;
import com.infrapulse.modules.evidence.storage.EvidenceStorageService;
import com.infrapulse.modules.finance.dto.AuthorizePaymentRequest;
import com.infrapulse.modules.finance.entity.MilestoneWorkAssignment;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.finance.entity.VendorPaymentRequest;
import com.infrapulse.modules.finance.enums.AgreementStatus;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentPolicy;
import com.infrapulse.modules.finance.enums.PaymentRequestStatus;
import com.infrapulse.modules.finance.repository.MilestoneWorkAssignmentRepository;
import com.infrapulse.modules.finance.repository.PaymentAuthorizationRepository;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.finance.repository.VendorPaymentRequestRepository;
import com.infrapulse.modules.finance.service.PaymentAuthorizationService;
import com.infrapulse.modules.humanreview.entity.HumanInspectionDecision;
import com.infrapulse.modules.humanreview.entity.HumanInspectionReview;
import com.infrapulse.modules.humanreview.model.ReviewDecisionType;
import com.infrapulse.modules.humanreview.model.ReviewStatus;
import com.infrapulse.modules.humanreview.repository.HumanInspectionDecisionRepository;
import com.infrapulse.modules.humanreview.repository.HumanInspectionReviewRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.entity.ProjectVendor;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.enums.ProjectType;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.quality.entity.QualityAssessment;
import com.infrapulse.modules.quality.entity.QualityInspectionTemplate;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.quality.repository.QualityAssessmentRepository;
import com.infrapulse.modules.quality.repository.QualityInspectionTemplateRepository;
import com.infrapulse.modules.smartbid.entity.VendorEquipmentAsset;
import com.infrapulse.modules.smartbid.enums.EquipmentAvailabilityStatus;
import com.infrapulse.modules.smartbid.enums.EquipmentOwnershipType;
import com.infrapulse.modules.smartbid.repository.TenderAwardRepository;
import com.infrapulse.modules.smartbid.repository.VendorEquipmentAssetRepository;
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
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerSiteAccess;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.SiteAccessStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerSiteAccessRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.AuthRateLimitFilter;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Phase3SecurityAndConcurrencyIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private AuthRateLimitFilter authRateLimitFilter;

    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private ProjectVendorRepository projectVendorRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private WorkAssignmentRepository workAssignmentRepository;
    @Autowired private WorkEvidenceRepository workEvidenceRepository;
    @Autowired private QualityInspectionTemplateRepository templateRepository;
    @Autowired private QualityAssessmentRepository qualityAssessmentRepository;
    @Autowired private HumanInspectionReviewRepository humanInspectionReviewRepository;
    @Autowired private HumanInspectionDecisionRepository humanInspectionDecisionRepository;
    @Autowired private VendorAgreementRepository agreementRepository;
    @Autowired private ProjectMilestoneRepository milestoneRepository;
    @Autowired private MilestoneWorkAssignmentRepository milestoneWorkAssignmentRepository;
    @Autowired private VendorPaymentRequestRepository paymentRequestRepository;
    @Autowired private PaymentAuthorizationRepository paymentAuthorizationRepository;
    @Autowired private PaymentAuthorizationService paymentAuthorizationService;
    @Autowired private TenderAwardRepository tenderAwardRepository;
    @Autowired private VendorEquipmentAssetRepository equipmentAssetRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerVendorAssociationRepository workerVendorAssociationRepository;
    @Autowired private WorkerSiteAccessRepository workerSiteAccessRepository;
    @Autowired private OperationalAlertRepository operationalAlertRepository;
    @Autowired private AlertAcknowledgementRepository alertAcknowledgementRepository;
    @Autowired private AuditEventRepository auditEventRepository;
    @Autowired private AuditService auditService;

    @MockBean private AiInferenceClient aiInferenceClient;
    @MockBean private EvidenceStorageService storageService;

    @Test
    @DisplayName("WP1: Actuator sensitive endpoints restricted to PLATFORM_ADMIN while health/info remain open")
    void actuatorEndpointsEnforceRoleAuthorization() throws Exception {
        String sfx = shortId();
        User admin = saveUser("P3 Admin " + sfx, "p3.adm." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        User pm = saveUser("P3 PM " + sfx, "p3.pm." + sfx + "@test.com", UserRole.PROJECT_MANAGER);
        User vendor = saveUser("P3 Vendor " + sfx, "p3.vnd." + sfx + "@test.com", UserRole.VENDOR);

        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mockMvc.perform(get("/actuator/info")).andExpect(status().isOk());

        mockMvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator")).andExpect(status().isUnauthorized());

        mockMvc.perform(get("/actuator/env").header("Authorization", "Bearer " + jwtTokenProvider.generateAccessToken(pm)))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/actuator").header("Authorization", "Bearer " + jwtTokenProvider.generateAccessToken(vendor)))
            .andExpect(status().isForbidden());

        // Authorized admin passes SecurityFilterChain (200 for exposed actuator index, 404 when env is excluded by config)
        mockMvc.perform(get("/actuator").header("Authorization", "Bearer " + jwtTokenProvider.generateAccessToken(admin)))
            .andExpect(status().is(not(anyOf(is(401), is(403)))));
    }

    @Test
    @DisplayName("WP1: AuthRateLimitFilter enforces HTTP 429 and Retry-After headers")
    void authRateLimitFilterEnforces429WithRetryAfterHeader() throws Exception {
        authRateLimitFilter.resetBuckets();
        authRateLimitFilter.setLimitOverrideForTests(3);
        try {
            String invalidLogin = "{\"email\":\"nobody.p3@infrapulse.test\",\"password\":\"wrong\"}";
            for (int i = 0; i < 3; i++) {
                mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidLogin))
                    .andExpect(status().is(not(429)));
            }

            mockMvc.perform(post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(invalidLogin))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(header().string("X-RateLimit-Limit", "3"))
                .andExpect(header().string("X-RateLimit-Remaining", "0"))
                .andExpect(jsonPath("$.success").value(false));
        } finally {
            authRateLimitFilter.resetBuckets();
        }
    }

    @Test
    @DisplayName("WP2: SmartBid intelligence/committee & WorkerTrust attendance enforce strict vendor isolation")
    void smartBidAndWorkerTrustEnforceStrictVendorIsolation() throws Exception {
        String sfx = shortId();
        User admin = saveUser("P3 SB Admin " + sfx, "p3.sbadm." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        User pm = saveUser("P3 SB PM " + sfx, "p3.sbpm." + sfx + "@test.com", UserRole.PROJECT_MANAGER);
        User vUserA = saveUser("P3 SB VA " + sfx, "p3.va." + sfx + "@test.com", UserRole.VENDOR);
        User vUserB = saveUser("P3 SB VB " + sfx, "p3.vb." + sfx + "@test.com", UserRole.VENDOR);

        String adminToken = jwtTokenProvider.generateAccessToken(admin);
        String vTokenA = jwtTokenProvider.generateAccessToken(vUserA);
        String vTokenB = jwtTokenProvider.generateAccessToken(vUserB);

        Vendor vendorA = saveVendor("VND-P3A-" + sfx, "Alpha P3 Infra", vUserA, admin);
        Vendor vendorB = saveVendor("VND-P3B-" + sfx, "Beta P3 Infra", vUserB, admin);
        seedApprovedWorkers(vendorB, 2, admin);
        VendorEquipmentAsset eqB = saveExcavator(vendorB, "EQ-P3B-" + sfx);

        // Admin creates & publishes tender
        MvcResult createRes = mockMvc.perform(post("/api/smartbid/tenders")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(minimalTenderPayload(sfx))))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode tNode = objectMapper.readTree(createRes.getResponse().getContentAsString()).path("data");
        String tenderId = tNode.path("id").asText();
        String boqId = tNode.path("boqItems").get(0).path("id").asText();

        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/publish")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());

        // Vendor B submits a bid
        String bidBId = submitSimpleBid(vTokenB, tenderId, boqId, eqB);

        // Vendor A must be blocked from tender intelligence, comparison, committee, and Vendor B's bid insights
        mockMvc.perform(get("/api/smartbid/tenders/" + tenderId + "/intelligence")
                .header("Authorization", "Bearer " + vTokenA))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/smartbid/tenders/" + tenderId + "/comparison")
                .header("Authorization", "Bearer " + vTokenA))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/smartbid/tenders/" + tenderId + "/committee")
                .header("Authorization", "Bearer " + vTokenA))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/smartbid/bids/" + bidBId + "/insights")
                .header("Authorization", "Bearer " + vTokenA))
            .andExpect(status().isForbidden());

        // WorkerTrust: seed attendance log belonging to Vendor B and verify Vendor A cannot view it even via ?vendorId=vendorB
        Project pB = saveProject("PRJ-P3W-" + sfx, LocalDate.now().plusMonths(3), ProjectStatus.ACTIVE, pm, admin);
        WorkZone zB = saveWorkZone("WZ-P3W-" + sfx, pB, admin);
        Worker wB = workerRepository.findAll().stream()
            .filter(w -> w.getWorkerCode().contains("P3W-" + sfx) || w.getCreatedBy().getId().equals(admin.getId()))
            .findFirst()
            .orElseThrow();
        workerSiteAccessRepository.save(new WorkerSiteAccess(wB, pB, zB, Instant.now(), SiteAccessStatus.ALLOW_ENTRY, admin, null));

        mockMvc.perform(get("/api/v1/workertrust/site-access/attendance")
                .param("vendorId", vendorB.getId())
                .header("Authorization", "Bearer " + vTokenA))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/workertrust/site-access/attendance")
                .header("Authorization", "Bearer " + vTokenA))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.totalElements").value(0));
    }

    @Test
    @DisplayName("WP3: Concurrent PaymentAuthorization race allows strictly 1 winner and rejects duplicate with 409/ApiException")
    void concurrentPaymentAuthorizationAllowsStrictlySingleWinner() throws Exception {
        String sfx = shortId();
        User fin = saveUser("P3 Fin " + sfx, "p3.fin." + sfx + "@test.com", UserRole.FINANCE_OFFICER);
        User vUser = saveUser("P3 FinV " + sfx, "p3.finv." + sfx + "@test.com", UserRole.VENDOR);
        Vendor vendor = saveVendor("VND-P3F-" + sfx, "FinRace Corp", vUser, fin);
        Project project = saveProject("PRJ-P3F-" + sfx, LocalDate.now().plusMonths(4), ProjectStatus.ACTIVE, fin, fin);
        WorkZone zone = saveWorkZone("WZ-P3F-" + sfx, project, fin);
        projectVendorRepository.save(new ProjectVendor(project, vendor, fin, "Active"));

        VendorAgreement ag = new VendorAgreement();
        ag.setAgreementCode("AGR-P3F-" + sfx);
        ag.setContractReference("CNT-P3F-" + sfx);
        ag.setProject(project);
        ag.setVendor(vendor);
        ag.setContractValue(new BigDecimal("1000000.00"));
        ag.setCurrency("USD");
        ag.setPaymentTerms("Net 30");
        ag.setRetentionPercentage(new BigDecimal("5.00"));
        ag.setTaxPercentage(new BigDecimal("18.00"));
        ag.setStartDate(LocalDate.now().minusDays(10));
        ag.setEndDate(LocalDate.now().plusDays(120));
        ag.setStatus(AgreementStatus.ACTIVE);
        ag.setCreatedBy(fin);
        ag = agreementRepository.save(ag);

        ProjectMilestone ms = new ProjectMilestone();
        ms.setMilestoneCode("MLS-P3F-" + sfx);
        ms.setName("P3 Race Milestone");
        ms.setAgreement(ag);
        ms.setProject(project);
        ms.setVendor(vendor);
        ms.setMilestoneType("ROAD_RESURFACING");
        ms.setMilestoneValue(new BigDecimal("250000.00"));
        ms.setCurrency("USD");
        ms.setSequenceNumber(1);
        ms.setPlannedStartDate(LocalDate.now());
        ms.setPlannedEndDate(LocalDate.now().plusDays(30));
        ms.setPaymentPolicy(PaymentPolicy.SINGLE_PAYMENT);
        ms.setStatus(MilestoneStatus.PAYMENT_REQUESTED);
        ms.setCreatedBy(fin);
        ms = milestoneRepository.save(ms);

        WorkAssignment wa = new WorkAssignment(
            UUID.randomUUID().toString(), "WA-P3F-" + sfx, project, zone, vendor,
            WorkType.ROAD_RESURFACING, "Resurfacing Race", "Spec",
            LocalDate.now().minusDays(15), LocalDate.now().minusDays(1),
            AssignmentPriority.HIGH, AssignmentStatus.COMPLETED, "Docs", fin
        );
        wa.setReleaseStatus(ReleaseStatus.RELEASED);
        wa = workAssignmentRepository.save(wa);
        milestoneWorkAssignmentRepository.save(new MilestoneWorkAssignment(ms, wa));

        QualityInspectionTemplate tpl = new QualityInspectionTemplate();
        tpl.setTemplateCode("TPL-P3F-" + sfx);
        tpl.setName("P3 QA");
        tpl.setWorkType(WorkType.ROAD_RESURFACING);
        tpl.setVersion("1.0.0");
        tpl.setActive(true);
        tpl = templateRepository.save(tpl);

        QualityAssessment qa = new QualityAssessment();
        qa.setAssessmentCode("QA-P3F-" + sfx);
        qa.setAssignment(wa);
        qa.setTemplate(tpl);
        qa.setStatus(AssessmentStatus.PASS);
        qa.setTotalCriteriaEvaluated(1);
        qa.setPassedCriteriaCount(1);
        qa.setEvidenceCompletenessScore(100.0);
        qa = qualityAssessmentRepository.save(qa);

        HumanInspectionReview hir = new HumanInspectionReview();
        hir.setReviewCode("HIR-P3F-" + sfx);
        hir.setAssignment(wa);
        hir.setAssessment(qa);
        hir.setReviewStatus(ReviewStatus.COMPLETED);
        hir = humanInspectionReviewRepository.save(hir);

        HumanInspectionDecision hid = new HumanInspectionDecision();
        hid.setReview(hir);
        hid.setAssessment(qa);
        hid.setAssignment(wa);
        hid.setDecisionType(ReviewDecisionType.APPROVED);
        hid.setReviewer(fin);
        hid.setReviewerRole("QUALITY_INSPECTOR");
        hid.setReason("Approved");
        hid.setDecidedAt(Instant.now());
        humanInspectionDecisionRepository.save(hid);

        VendorPaymentRequest pr = new VendorPaymentRequest();
        pr.setPaymentRequestCode("PRQ-P3F-" + sfx);
        pr.setProject(project);
        pr.setAgreement(ag);
        pr.setMilestone(ms);
        pr.setVendor(vendor);
        pr.setInvoiceNumber("INV-P3F-" + sfx);
        pr.setInvoiceDate(LocalDate.now());
        pr.setRequestedAmount(new BigDecimal("100000.00"));
        pr.setCurrency("USD");
        pr.setStatus(PaymentRequestStatus.APPROVED);
        pr.setCreatedBy(vUser);
        VendorPaymentRequest savedPr = paymentRequestRepository.save(pr);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger successes = new AtomicInteger(0);
        AtomicInteger rejections = new AtomicInteger(0);

        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            final int idx = i;
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await(5, TimeUnit.SECONDS);
                AuthorizePaymentRequest req = new AuthorizePaymentRequest();
                req.setIdempotencyKey("IDEMP-P3F-" + sfx + "-" + idx);
                req.setAuthorizedAmount(new BigDecimal("100000.00"));
                try {
                    paymentAuthorizationService.authorizePayment(savedPr.getId(), req, fin);
                    successes.incrementAndGet();
                } catch (Exception ex) {
                    rejections.incrementAndGet();
                }
                return null;
            }));
        }

        assertTrue(ready.await(5, TimeUnit.SECONDS));
        go.countDown();
        for (Future<?> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }
        pool.shutdownNow();

        assertEquals(1, successes.get(), "Exactly one payment authorization thread must win");
        assertEquals(1, rejections.get(), "Competing payment authorization thread must fail safely");
        long persistedCount = paymentAuthorizationRepository.findAll().stream()
            .filter(pa -> pa.getPaymentRequest() != null && savedPr.getId().equals(pa.getPaymentRequest().getId()))
            .count();
        assertEquals(1L, persistedCount, "Strictly one PaymentAuthorization row allowed per request");
    }

    @Test
    @DisplayName("WP3: Optimistic locking @Version rejects stale Project update without lost updates")
    void optimisticLockingConflictDetectedAndRejected() {
        String sfx = shortId();
        User admin = saveUser("P3 Opt " + sfx, "p3.opt." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        Project initial = saveProject("PRJ-P3O-" + sfx, LocalDate.now().plusMonths(6), ProjectStatus.ACTIVE, admin, admin);

        Project copyA = projectRepository.findById(initial.getId()).orElseThrow();
        Project copyB = projectRepository.findById(initial.getId()).orElseThrow();

        copyA.setProjectName("Updated Copy A " + sfx);
        projectRepository.saveAndFlush(copyA);

        copyB.setProjectName("Stale Copy B " + sfx);
        assertThrows(ObjectOptimisticLockingFailureException.class, () -> projectRepository.saveAndFlush(copyB));

        Project latest = projectRepository.findById(initial.getId()).orElseThrow();
        assertEquals("Updated Copy A " + sfx, latest.getProjectName());
    }

    @Test
    @DisplayName("WP3: Duplicate or concurrent TenderAward finalization is rejected with 409 CONFLICT")
    void concurrentOrDuplicateTenderAwardRejectedWith409Conflict() throws Exception {
        String sfx = shortId();
        User admin = saveUser("P3 AW Admin " + sfx, "p3.awadm." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        User pm = saveUser("P3 AW PM " + sfx, "p3.awpm." + sfx + "@test.com", UserRole.PROJECT_MANAGER);
        User fin = saveUser("P3 AW Fin " + sfx, "p3.awfin." + sfx + "@test.com", UserRole.FINANCE_OFFICER);
        User vUser = saveUser("P3 AW Vnd " + sfx, "p3.awv." + sfx + "@test.com", UserRole.VENDOR);

        String adminToken = jwtTokenProvider.generateAccessToken(admin);
        String pmToken = jwtTokenProvider.generateAccessToken(pm);
        String finToken = jwtTokenProvider.generateAccessToken(fin);
        String vToken = jwtTokenProvider.generateAccessToken(vUser);

        Vendor vendor = saveVendor("VND-P3AW-" + sfx, "Award Race Builders", vUser, admin);
        seedApprovedWorkers(vendor, 2, admin);
        VendorEquipmentAsset eq = saveExcavator(vendor, "EQ-P3AW-" + sfx);

        MvcResult createRes = mockMvc.perform(post("/api/smartbid/tenders")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(minimalTenderPayload(sfx))))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode tNode = objectMapper.readTree(createRes.getResponse().getContentAsString()).path("data");
        String tenderId = tNode.path("id").asText();
        String boqId = tNode.path("boqItems").get(0).path("id").asText();

        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/publish")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());

        String bidId = submitSimpleBid(vToken, tenderId, boqId, eq);

        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/committee/coi")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"conflictOfInterestDeclared\":false,\"coiDeclarationNotes\":\"Clear\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/smartbid/bids/" + bidId + "/technical-evaluation")
                .header("Authorization", "Bearer " + pmToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"QUALIFIED\",\"remarks\":\"OK\",\"overrideApplied\":false}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/financial-opening")
                .header("Authorization", "Bearer " + finToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"remarks\":\"Open\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/smartbid/bids/" + bidId + "/financial-evaluation")
                .header("Authorization", "Bearer " + finToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"SHORTLISTED\",\"remarks\":\"Fair price\"}"))
            .andExpect(status().isOk());

        // Race 2 award finalization calls concurrently via MockMvc
        String awardBody = "{\"selectedBidId\":\"" + bidId + "\",\"decision\":\"APPROVED\",\"justification\":\"P3 concurrency verification\"}";
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Integer>> statuses = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            statuses.add(pool.submit(() -> {
                ready.countDown();
                go.await(5, TimeUnit.SECONDS);
                return mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/award")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(awardBody))
                    .andReturn()
                    .getResponse()
                    .getStatus();
            }));
        }

        assertTrue(ready.await(5, TimeUnit.SECONDS));
        go.countDown();
        int okCount = 0;
        int conflictCount = 0;
        for (Future<Integer> f : statuses) {
            int st = f.get(20, TimeUnit.SECONDS);
            if (st == 200) okCount++;
            else if (st == 409) conflictCount++;
        }
        pool.shutdownNow();

        assertEquals(1, okCount, "Strictly one concurrent award finalization must succeed");
        assertEquals(1, conflictCount, "Duplicate concurrent award must return 409 CONFLICT");
        assertTrue(tenderAwardRepository.findByTenderId(tenderId).isPresent());
    }

    @Test
    @DisplayName("WP3: Transitive DAG dependency cycle A->B->C->A rejected with 409 CONFLICT")
    void dagTransitiveCycleRejectedWith409Conflict() throws Exception {
        String sfx = shortId();
        User admin = saveUser("P3 DAG " + sfx, "p3.dag." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        String adminToken = jwtTokenProvider.generateAccessToken(admin);
        Project p = saveProject("PRJ-P3D-" + sfx, LocalDate.now().plusMonths(3), ProjectStatus.ACTIVE, admin, admin);

        String r1 = "{\"projectId\":\"" + p.getId() + "\",\"predecessorWorkType\":\"TRENCHING\",\"successorWorkType\":\"UNDERGROUND_CABLE_INSTALLATION\",\"requiredPredecessorStatus\":\"COMPLETED\",\"requiresReleaseApproval\":true,\"isActive\":true,\"priority\":1,\"description\":\"A->B\"}";
        String r2 = "{\"projectId\":\"" + p.getId() + "\",\"predecessorWorkType\":\"UNDERGROUND_CABLE_INSTALLATION\",\"successorWorkType\":\"BACKFILLING\",\"requiredPredecessorStatus\":\"COMPLETED\",\"requiresReleaseApproval\":true,\"isActive\":true,\"priority\":2,\"description\":\"B->C\"}";
        String rCycle = "{\"projectId\":\"" + p.getId() + "\",\"predecessorWorkType\":\"BACKFILLING\",\"successorWorkType\":\"TRENCHING\",\"requiredPredecessorStatus\":\"COMPLETED\",\"requiresReleaseApproval\":true,\"isActive\":true,\"priority\":3,\"description\":\"C->A cycle\"}";

        mockMvc.perform(post("/api/v1/work-dependencies")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(r1))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/work-dependencies")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(r2))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/work-dependencies")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(rCycle))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.message", containsString("Circular")));
    }

    @Test
    @DisplayName("WP3: AuditService uses database audit_seq for strictly monotonic AUD-* codes")
    void auditServiceUsesPersistentDatabaseSequence() {
        String sfx = shortId();
        User admin = saveUser("P3 Aud " + sfx, "p3.aud." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        String ref1 = "P3-AUD-1-" + sfx;
        String ref2 = "P3-AUD-2-" + sfx;

        auditService.recordEvent(admin.getId(), "PHASE3_SEQ_TEST", "PHASE3_ENTITY", ref1, "First seq event", null);
        auditService.recordEvent(admin.getId(), "PHASE3_SEQ_TEST", "PHASE3_ENTITY", ref2, "Second seq event", null);

        List<AuditEvent> events = auditEventRepository.findAll().stream()
            .filter(e -> ref1.equals(e.getEntityId()) || ref2.equals(e.getEntityId()))
            .sorted(Comparator.comparing(e -> parseAuditSeq(e.getEventCode())))
            .toList();

        assertEquals(2, events.size());
        long s1 = parseAuditSeq(events.get(0).getEventCode());
        long s2 = parseAuditSeq(events.get(1).getEventCode());
        assertTrue(s2 > s1, "DB sequence must produce strictly increasing audit event numbers");
    }

    @Test
    @DisplayName("WP4: Command Center GET overview and alerts perform 0 DB writes while acknowledgement persists on demand")
    void commandCenterGetEndpointsPerformZeroDatabaseWrites() throws Exception {
        alertAcknowledgementRepository.deleteAll();
        operationalAlertRepository.deleteAll();

        String sfx = shortId();
        User admin = saveUser("P3 Cmd " + sfx, "p3.cmd." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        String adminToken = jwtTokenProvider.generateAccessToken(admin);

        // Delayed project triggers computed operational alert without writing on GET
        saveProject("PRJ-P3CMD-" + sfx, LocalDate.now().minusDays(15), ProjectStatus.ACTIVE, admin, admin);
        assertEquals(0L, operationalAlertRepository.count());

        mockMvc.perform(get("/api/v1/command-center/overview")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.alerts").isNotEmpty());
        assertEquals(0L, operationalAlertRepository.count(), "GET overview must never write alerts to database");

        MvcResult alertsRes = mockMvc.perform(get("/api/v1/command-center/alerts")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data").isNotEmpty())
            .andReturn();
        assertEquals(0L, operationalAlertRepository.count(), "GET alerts must never write alerts to database");

        String alertId = objectMapper.readTree(alertsRes.getResponse().getContentAsString())
            .path("data").get(0).path("id").asText();

        mockMvc.perform(post("/api/v1/command-center/alerts/" + alertId + "/acknowledge")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"comment\":\"Acknowledged after GET read-only verification\"}"))
            .andExpect(status().isOk());
        assertTrue(operationalAlertRepository.count() >= 1L, "POST acknowledge should persist alert cleanly via deterministic ID");
    }

    @Test
    @DisplayName("WP4: Async AI endpoint returns 202 ACCEPTED, polls to COMPLETED, and runs inference outside TX")
    void asyncAiEndpointReturns202AndInferenceRunsOutsideTransaction() throws Exception {
        String sfx = shortId();
        User admin = saveUser("P3 AI Adm " + sfx, "p3.aiadm." + sfx + "@test.com", UserRole.PLATFORM_ADMIN);
        User vUser = saveUser("P3 AI Vnd " + sfx, "p3.aivnd." + sfx + "@test.com", UserRole.VENDOR);
        String adminToken = jwtTokenProvider.generateAccessToken(admin);

        Vendor vendor = saveVendor("VND-P3AI-" + sfx, "Vision Infra Ltd", vUser, admin);
        Project project = saveProject("PRJ-P3AI-" + sfx, LocalDate.now().plusMonths(3), ProjectStatus.ACTIVE, admin, admin);
        WorkZone zone = saveWorkZone("WZ-P3AI-" + sfx, project, admin);
        WorkAssignment wa = workAssignmentRepository.save(new WorkAssignment(
            UUID.randomUUID().toString(), "WA-P3AI-" + sfx, project, zone, vendor,
            WorkType.TRENCHING, "Async Trench Check", "Spec",
            LocalDate.now(), LocalDate.now().plusDays(10), AssignmentPriority.HIGH,
            AssignmentStatus.IN_PROGRESS, "Gear", admin
        ));

        WorkEvidence ev = new WorkEvidence();
        ev.setEvidenceCode("EVD-P3AI-" + sfx);
        ev.setProject(project);
        ev.setWorkZone(zone);
        ev.setWorkAssignment(wa);
        ev.setVendor(vendor);
        ev.setUploadedBy(vUser);
        ev.setEvidenceCategory(EvidenceCategory.WORK_IN_PROGRESS);
        ev.setOriginalFileName("trench_" + sfx + ".jpg");
        ev.setStorageKey("evidence/p3ai/trench_" + sfx + ".jpg");
        ev.setMimeType("image/jpeg");
        ev.setFileSize(1024L);
        ev.setChecksumSha256(UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", ""));
        ev = workEvidenceRepository.save(ev);

        Mockito.when(storageService.retrieve(anyString())).thenReturn(new ByteArrayResource(new byte[]{1, 2, 3, 4}));

        AtomicBoolean txActiveDuringAiCall = new AtomicBoolean(true);
        Mockito.when(aiInferenceClient.analyzeImage(any(), anyString(), anyString())).thenAnswer(inv -> {
            txActiveDuringAiCall.set(TransactionSynchronizationManager.isActualTransactionActive());
            AiInferenceClient.AiRawAnalysisResult res = new AiInferenceClient.AiRawAnalysisResult();
            res.status = "SUCCESS";
            res.modelId = "infrapulse-cv-v1";
            res.modelVersion = "1.0.0";
            res.durationMs = 45L;
            res.imageQuality = new AiImageQualityDto(1920, 1080, 220.0, 130.0, 50.0, "ACCEPTABLE", List.of());
            res.detections = List.of(new AiDetectionDto("d1", "crack", "Surface Crack", 0.91, new BoundingBoxDto(0.1, 0.1, 0.5, 0.5), null));
            res.warnings = List.of();
            res.unsupportedCategories = List.of();
            return res;
        });

        MvcResult asyncRes = mockMvc.perform(post("/api/v1/evidence/" + ev.getId() + "/analyze/async")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isAccepted())
            .andExpect(jsonPath("$.data.id").isNotEmpty())
            .andReturn();
        String jobId = objectMapper.readTree(asyncRes.getResponse().getContentAsString()).path("data").path("id").asText();

        String status = "";
        String resultEntityId = null;
        long deadline = System.currentTimeMillis() + 5000L;
        while (System.currentTimeMillis() < deadline) {
            MvcResult pollRes = mockMvc.perform(get("/api/v1/ai/jobs/" + jobId)
                    .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
            JsonNode jobNode = objectMapper.readTree(pollRes.getResponse().getContentAsString()).path("data");
            status = jobNode.path("status").asText();
            if ("COMPLETED".equals(status) || "FAILED".equals(status)) {
                resultEntityId = jobNode.path("resultEntityId").asText(null);
                break;
            }
            Thread.sleep(50L);
        }

        assertEquals("COMPLETED", status, "Async AI job must reach COMPLETED status");
        assertNotNull(resultEntityId);
        assertFalse(resultEntityId.isBlank());
        assertFalse(txActiveDuringAiCall.get(), "AiInferenceClient HTTP call must NOT execute inside an active DB transaction");
    }

    // ---- Helpers ----

    private static String shortId() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private static long parseAuditSeq(String code) {
        if (code == null || !code.startsWith("AUD-")) {
            throw new IllegalArgumentException("Unexpected audit code: " + code);
        }
        return Long.parseLong(code.substring(4));
    }

    private User saveUser(String name, String email, UserRole role) {
        User u = new User(
            UUID.randomUUID().toString(), name, email,
            passwordEncoder.encode("Pass@123"), "+91 90000 00000", role, UserStatus.ACTIVE
        );
        u.setEmailVerified(true);
        return userRepository.save(u);
    }

    private Vendor saveVendor(String code, String company, User owner, User creator) {
        return vendorRepository.save(new Vendor(
            UUID.randomUUID().toString(), code, company, "Rep",
            code.toLowerCase() + "@test.com", "+919800000001", null,
            "Tech Park", "Bengaluru", "Bengaluru", "Karnataka", "560001",
            "29AAAAA1111A1Z1", "REG-" + code, VendorStatus.ACTIVE,
            Set.of(ServiceCategory.ROAD_RESURFACING), owner, creator
        ));
    }

    private Project saveProject(String code, LocalDate targetEnd, ProjectStatus status, User pm, User creator) {
        return projectRepository.save(new Project(
            UUID.randomUUID().toString(), code, "Project " + code, "Description " + code,
            ProjectType.ROAD_INFRASTRUCTURE, "City Authority", "South", "Karnataka",
            "Bengaluru", "560001", LocalDate.now().minusDays(30), targetEnd,
            new BigDecimal("5000000.00"), status, pm, creator
        ));
    }

    private WorkZone saveWorkZone(String code, Project p, User creator) {
        return workZoneRepository.save(new WorkZone(
            UUID.randomUUID().toString(), code, p, "Zone " + code, "Zone Desc",
            "560001", "Central", "Bengaluru Urban", "Karnataka",
            new BigDecimal("12.971600"), new BigDecimal("77.594600"), ZoneStatus.ACTIVE, creator
        ));
    }

    private void seedApprovedWorkers(Vendor vendor, int count, User admin) {
        for (int i = 0; i < count; i++) {
            long seq = workerRepository.getNextWorkerSequence();
            Worker w = new Worker();
            w.setWorkerCode("INF-WRK-P3-" + seq + "-" + shortId());
            w.setFullName("P3 Worker " + i);
            w.setMobileNumber("9810" + String.format("%06d", seq % 1000000));
            w.setJobRole("CREW");
            w.setCurrentStatus(WorkerStatus.APPROVED);
            w.setCreatedBy(admin);
            Worker saved = workerRepository.save(w);
            workerVendorAssociationRepository.save(new WorkerVendorAssociation(saved, vendor, LocalDate.now()));
        }
    }

    private VendorEquipmentAsset saveExcavator(Vendor vendor, String code) {
        VendorEquipmentAsset eq = new VendorEquipmentAsset();
        eq.setVendor(vendor);
        eq.setEquipmentCode(code);
        eq.setEquipmentName("P3 Excavator " + code);
        eq.setEquipmentCategory("EXCAVATOR");
        eq.setOwnershipType(EquipmentOwnershipType.OWNED);
        eq.setOwnershipVerified(true);
        eq.setAvailabilityStatus(EquipmentAvailabilityStatus.AVAILABLE);
        return equipmentAssetRepository.save(eq);
    }

    private Map<String, Object> minimalTenderPayload(String sfx) {
        String deadlineIso = Instant.now().plus(14, ChronoUnit.DAYS).toString();
        return Map.ofEntries(
            Map.entry("title", "P3 Tender " + sfx),
            Map.entry("projectName", "P3 Corridor " + sfx),
            Map.entry("departmentName", "Municipal Roads"),
            Map.entry("category", "ROAD_RESURFACING"),
            Map.entry("location", "MG Road"),
            Map.entry("state", "Karnataka"),
            Map.entry("district", "Bengaluru"),
            Map.entry("pinCode", "560001"),
            Map.entry("estimatedBudget", new BigDecimal("5000000.00")),
            Map.entry("expectedDurationDays", 60),
            Map.entry("submissionDeadline", deadlineIso),
            Map.entry("evaluationPolicyType", "QCBS"),
            Map.entry("boqItems", List.of(Map.of(
                "itemNumber", "1",
                "description", "Resurfacing",
                "category", "PAVEMENT",
                "unit", "sqm",
                "requiredQuantity", 100,
                "estimatedUnitPrice", 5000,
                "mandatory", true
            ))),
            Map.entry("resourceRequirements", List.of(
                Map.of("resourceCategory", "WORKFORCE", "resourceType", "Workers", "minimumQuantity", 1, "unit", "workers", "mandatory", true),
                Map.of("resourceCategory", "EQUIPMENT", "resourceType", "Excavator", "minimumQuantity", 1, "unit", "units", "mandatory", true)
            )),
            Map.entry("evaluationCriteria", List.of(
                Map.of("criterionName", "Financial", "criterionCategory", "FINANCIAL_COMPETITIVENESS", "weight", new BigDecimal("50.00"), "scoringMethod", "LOWEST_RATIO"),
                Map.of("criterionName", "Technical", "criterionCategory", "TECHNICAL_COMPLIANCE", "weight", new BigDecimal("50.00"), "scoringMethod", "METHODOLOGY")
            ))
        );
    }

    private String submitSimpleBid(String vToken, String tenderId, String boqId, VendorEquipmentAsset eq) throws Exception {
        Map<String, Object> draft = Map.of(
            "technicalProposal", Map.ofEntries(
                Map.entry("representativeName", "Lead Engineer"),
                Map.entry("representativeContact", "+91 9800000000"),
                Map.entry("methodology", "Standard resurfacing method."),
                Map.entry("executionPlan", "Single shift."),
                Map.entry("qualityPlan", "QA log."),
                Map.entry("safetyPlan", "WorkerTrust."),
                Map.entry("relevantExperienceYears", 5),
                Map.entry("similarProjectsCount", 2),
                Map.entry("proposedDurationDays", 60),
                Map.entry("proposedStartDate", LocalDate.now().plusDays(15).toString()),
                Map.entry("proposedEndDate", LocalDate.now().plusDays(75).toString())
            ),
            "resourceCommitments", List.of(
                Map.of("resourceCategory", "WORKFORCE", "resourceType", "Workers", "proposedQuantity", 2, "unit", "workers",
                    "deploymentStart", LocalDate.now().plusDays(15).toString(), "deploymentEnd", LocalDate.now().plusDays(75).toString()),
                Map.of("resourceCategory", "EQUIPMENT", "resourceType", "Excavator", "resourceReference", eq.getEquipmentCode(),
                    "equipmentAssetId", eq.getId(), "proposedQuantity", 1, "unit", "units",
                    "deploymentStart", LocalDate.now().plusDays(15).toString(), "deploymentEnd", LocalDate.now().plusDays(75).toString())
            ),
            "financialProposal", Map.of(
                "labourCost", 100000,
                "materialCost", 200000,
                "equipmentCost", 100000,
                "transportationCost", 50000,
                "taxPercentage", 18,
                "currency", "INR",
                "boqItems", List.of(Map.of("tenderBoqItemId", boqId, "quotedUnitPrice", new BigDecimal("4000.00"), "quotedQuantity", 100))
            ),
            "declarationAccepted", true
        );

        MvcResult draftRes = mockMvc.perform(post("/api/smartbid/tenders/" + tenderId + "/bids/draft")
                .header("Authorization", "Bearer " + vToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(draft)))
            .andExpect(status().isOk())
            .andReturn();
        String bidId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(post("/api/smartbid/bids/" + bidId + "/submit")
                .header("Authorization", "Bearer " + vToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"declarationAccepted\":true,\"acknowledgedTenderVersion\":1}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("SUBMITTED"));
        return bidId;
    }
}
