package com.infrapulse.modules.workersupport;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workersupport.entity.*;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.*;
import com.infrapulse.modules.workersupport.security.WorkerSupportTokenProvider;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerAccessSuspension;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.entity.WorkerQrCredential;
import com.infrapulse.modules.workertrust.enums.AssignmentStatus;
import com.infrapulse.modules.workertrust.enums.CredentialStatus;
import com.infrapulse.modules.workertrust.enums.SuspensionStatus;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.JwtTokenProvider;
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
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test-seeded")
class WorkerSupportPhase2IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider operatorJwtProvider;
    @Autowired private WorkerSupportTokenProvider workerJwtProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerProjectAssignmentRepository assignmentRepository;
    @Autowired private WorkerQrCredentialRepository qrCredentialRepository;
    @Autowired private WorkerAccessSuspensionRepository suspensionRepository;

    @Autowired private EssentialFacilityRepository facilityRepository;
    @Autowired private FacilityIssueReportRepository issueReportRepository;
    @Autowired private WorkerSavedFacilityRepository savedFacilityRepository;
    @Autowired private GovernmentSchemeRepository schemeRepository;
    @Autowired private GovernmentSchemeVersionRepository schemeVersionRepository;
    @Autowired private GovernmentSchemeTranslationRepository schemeTranslationRepository;
    @Autowired private WorkerSupportProfileRepository profileRepository;
    @Autowired private WorkerSchemeRecommendationRepository recommendationRepository;
    @Autowired private WorkerSchemeInteractionRepository interactionRepository;
    @Autowired private WorkerWelfareAssistantLogRepository assistantLogRepository;
    @Autowired private WorksiteWelfareChecklistRepository checklistRepository;
    @Autowired private WorkerWelfareNotificationRepository notificationRepository;

    @Test
    void scopedWorkerAuthRejectsInvalidCredentialsAndDomainSeparatesTokens() throws Exception {
        // 1. Valid worker code + formatted or 10-digit national mobile succeeds
        MvcResult loginResult = mockMvc.perform(post("/api/v1/worker-support/auth/session")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerCode", "inf-wrk-2026-000001",
                    "mobileNumber", "9845122334"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.success").value(true))
            .andExpect(jsonPath("$.data.worker.workerCode").value("INF-WRK-2026-000001"))
            .andReturn();

        JsonNode root = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String workerToken = root.path("data").path("accessToken").asText();
        assertThat(workerToken).isNotBlank();

        // Cryptographic domain separation between operator JWT and worker support JWT
        assertThat(workerJwtProvider.parseAndValidateWorkerToken(workerToken)).isPresent();
        assertThat(operatorJwtProvider.validateToken(workerToken)).isFalse();

        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        String adminToken = operatorJwtProvider.generateAccessToken(admin);
        assertThat(workerJwtProvider.parseAndValidateWorkerToken(adminToken)).isEmpty();

        // 2. Short suffix (must never match partial phone numbers), wrong mobile, unknown code, and PENDING_REVIEW worker fail cleanly
        mockMvc.perform(post("/api/v1/worker-support/auth/session")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerCode", "INF-WRK-2026-000001",
                    "mobileNumber", "22334"
                ))))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/worker-support/auth/session")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerCode", "INF-WRK-2026-000001",
                    "mobileNumber", "9000000000"
                ))))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/worker-support/auth/session")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "workerCode", "INF-WRK-2026-000003", // PENDING_REVIEW worker
                    "mobileNumber", "9655033221"
                ))))
            .andExpect(status().isUnauthorized());

        // 3. Valid QR credential login succeeds
        Worker worker2 = workerRepository.findByWorkerCode("INF-WRK-2026-000002").orElseThrow();
        WorkerQrCredential qr2 = qrCredentialRepository
            .findFirstByWorkerIdAndCredentialStatusOrderByIssuedAtDesc(worker2.getId(), CredentialStatus.ACTIVE)
            .orElseThrow();

        mockMvc.perform(post("/api/v1/worker-support/auth/qr-session")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "qrPayload", qr2.getCredentialPayload()
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.worker.workerCode").value("INF-WRK-2026-000002"));
    }

    @Test
    void workerTokenBlockedFromOperatorApisAndCrossWorkerIdorWhileHomeSupportsMultiSiteSelection() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        Worker worker2 = workerRepository.findByWorkerCode("INF-WRK-2026-000002").orElseThrow();
        String worker1Token = workerJwtProvider.generateWorkerSupportToken(worker1);

        // 1. Worker token cannot invoke enterprise portal routes or operator worker directory
        mockMvc.perform(get("/api/v1/projects")
                .header("Authorization", "Bearer " + worker1Token))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/workertrust/workers")
                .header("Authorization", "Bearer " + worker1Token))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/worker-support/workers/eligible")
                .header("Authorization", "Bearer " + worker1Token))
            .andExpect(status().isForbidden());

        // 2. Worker cannot read another worker's home (anti-IDOR)
        mockMvc.perform(get("/api/v1/worker-support/home")
                .param("workerId", worker2.getId())
                .header("Authorization", "Bearer " + worker1Token))
            .andExpect(status().isForbidden());

        // 3. Create notification for Worker 2 and ensure Worker 1 cannot mark it read
        WorkerWelfareNotification w2Notif = new WorkerWelfareNotification();
        w2Notif.setNotificationCode("WNTF-T-" + notificationRepository.getNextNotificationSequence());
        w2Notif.setWorker(worker2);
        w2Notif.setCategory(WelfareNotificationCategory.GOVT_SCHEME);
        w2Notif.setTitle("Worker 2 private welfare alert");
        w2Notif.setMessage("e-Shram benefit alert");
        w2Notif.setDedupeKey("test-w2-" + UUID.randomUUID());
        w2Notif = notificationRepository.save(w2Notif);

        try {
            mockMvc.perform(put("/api/v1/worker-support/notifications/" + w2Notif.getId() + "/read")
                    .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isForbidden());

            // 4. Create secondary project assignment for Worker 1 to test multi-site resolution and persistence
            User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
            Project project = projectRepository.findAll().get(0);
            Vendor vendor = vendorRepository.findAll().get(0);

            WorkZone secondZone = new WorkZone();
            secondZone.setId(UUID.randomUUID().toString());
            secondZone.setZoneCode("ZN-WS-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
            secondZone.setProject(project);
            secondZone.setZoneName("Chennai Metro Depot Site B");
            secondZone.setPincode("600001");
            secondZone.setLocality("Royapuram");
            secondZone.setDistrict("Chennai");
            secondZone.setState("Tamil Nadu");
            secondZone.setCenterLatitude(new BigDecimal("13.106700"));
            secondZone.setCenterLongitude(new BigDecimal("80.292100"));
            secondZone.setGeofenceRadiusMeters(400);
            secondZone.setStatus(ZoneStatus.AVAILABLE);
            secondZone.setCreatedBy(admin);
            secondZone = workZoneRepository.save(secondZone);

            WorkerProjectAssignment secondAssignment = new WorkerProjectAssignment(
                worker1, project, secondZone, vendor,
                LocalDate.now().minusDays(2), LocalDate.now().plusDays(30),
                "EXCAVATOR_OPERATOR", admin
            );
            secondAssignment.setAssignmentStatus(AssignmentStatus.ACTIVE);
            secondAssignment = assignmentRepository.save(secondAssignment);

            try {
                // Worker home returns both active sites cleanly
                mockMvc.perform(get("/api/v1/worker-support/home")
                        .header("Authorization", "Bearer " + worker1Token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.selectedSite").isNotEmpty())
                    .andExpect(jsonPath("$.data.activeSites.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)))
                    .andExpect(jsonPath("$.data.locationSourceOptions[0]").value("ASSIGNED_CONSTRUCTION_SITE"));

                // Select second construction site -> persists in worker_support_profiles
                mockMvc.perform(post("/api/v1/worker-support/home/active-site")
                        .header("Authorization", "Bearer " + worker1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                            "projectId", project.getId(),
                            "workZoneId", secondZone.getId()
                        ))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.selectedSite.workZoneId").value(secondZone.getId()))
                    .andExpect(jsonPath("$.data.selectedSite.state").value("Tamil Nadu"));

                mockMvc.perform(get("/api/v1/worker-support/home")
                        .header("Authorization", "Bearer " + worker1Token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.selectedSite.workZoneId").value(secondZone.getId()));

                // Unrelated vendor cannot access Worker 1's support home
                User otherVendorUser = new User();
                otherVendorUser.setId(UUID.randomUUID().toString());
                otherVendorUser.setFullName("Other Vendor Operator");
                otherVendorUser.setEmail("othervendor-" + UUID.randomUUID().toString().substring(0, 6) + "@test.in");
                otherVendorUser.setPasswordHash(passwordEncoder.encode("Password123!"));
                otherVendorUser.setRole(UserRole.VENDOR);
                otherVendorUser.setStatus(UserStatus.ACTIVE);
                otherVendorUser = userRepository.save(otherVendorUser);

                Vendor otherVendor = new Vendor();
                otherVendor.setId(UUID.randomUUID().toString());
                otherVendor.setVendorCode("VND-OTH-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
                otherVendor.setCompanyName("Other Builders Pvt Ltd");
                otherVendor.setContactPerson("Other Rep");
                otherVendor.setEmail(otherVendorUser.getEmail());
                otherVendor.setPhoneNumber("+919111111111");
                otherVendor.setPincode("600001");
                otherVendor.setStatus(VendorStatus.ACTIVE);
                otherVendor.setUser(otherVendorUser);
                otherVendor = vendorRepository.save(otherVendor);

                try {
                    String otherVendorToken = operatorJwtProvider.generateAccessToken(otherVendorUser);
                    mockMvc.perform(get("/api/v1/worker-support/home")
                            .param("workerId", worker1.getId())
                            .header("Authorization", "Bearer " + otherVendorToken))
                        .andExpect(status().isForbidden());
                } finally {
                    vendorRepository.deleteById(otherVendor.getId());
                    userRepository.deleteById(otherVendorUser.getId());
                }
            } finally {
                profileRepository.findByWorkerId(worker1.getId()).ifPresent(p -> {
                    p.setPreferredProject(null);
                    p.setPreferredWorkZone(null);
                    profileRepository.save(p);
                });
                assignmentRepository.deleteById(secondAssignment.getId());
                workZoneRepository.deleteById(secondZone.getId());
            }
        } finally {
            notificationRepository.deleteById(w2Notif.getId());
        }
    }

    @Test
    void liveWorkerSuspensionInvalidatesIssuedWorkerSupportTokenImmediately() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        String token = workerJwtProvider.generateWorkerSupportToken(worker1);

        // Sanity check works before suspension
        mockMvc.perform(get("/api/v1/worker-support/me")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk());

        WorkerAccessSuspension suspension = new WorkerAccessSuspension(
            worker1, "Phase 2 safety suspension test", admin, LocalDate.now().plusDays(2)
        );
        suspension.setSuspensionStatus(SuspensionStatus.ACTIVE);
        suspension = suspensionRepository.save(suspension);

        try {
            mockMvc.perform(get("/api/v1/worker-support/home")
                    .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
        } finally {
            suspensionRepository.deleteById(suspension.getId());
        }
    }

    @Test
    void allV25TablesAndSequencesPersistAndQueryCleanly() {
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        Project project = projectRepository.findAll().get(0);
        WorkZone zone = workZoneRepository.findAll().get(0);
        Vendor vendor = vendorRepository.findAll().get(0);
        Worker worker = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();

        assertThat(facilityRepository.getNextFacilitySequence()).isGreaterThanOrEqualTo(1001L);
        assertThat(issueReportRepository.getNextIssueSequence()).isGreaterThanOrEqualTo(1001L);
        assertThat(schemeRepository.getNextSchemeSequence()).isGreaterThanOrEqualTo(1001L);
        assertThat(checklistRepository.getNextChecklistSequence()).isGreaterThanOrEqualTo(1001L);
        assertThat(notificationRepository.getNextNotificationSequence()).isGreaterThanOrEqualTo(1001L);

        EssentialFacility fac = new EssentialFacility();
        fac.setFacilityCode("FAC-T-" + UUID.randomUUID().toString().substring(0, 6));
        fac.setName("Public Drinking Water Point");
        fac.setCategory(FacilityCategory.DRINKING_WATER);
        fac.setOwnershipType(FacilityOwnershipType.GOVERNMENT);
        fac.setLatitude(new BigDecimal("12.971600"));
        fac.setLongitude(new BigDecimal("77.594600"));
        fac.setDataProvider(FacilityDataProvider.ADMIN_CURATED);
        fac.setVerificationStatus(FacilityVerificationStatus.VERIFIED);
        fac.setVerifiedBy(admin);
        fac.setLastVerifiedAt(Instant.now());
        fac = facilityRepository.save(fac);

        WorkerSavedFacility saved = new WorkerSavedFacility();
        saved.setWorker(worker);
        saved.setFacility(fac);
        saved.setCustomLabel("Nearest Water Booth");
        saved = savedFacilityRepository.save(saved);

        FacilityIssueReport issue = new FacilityIssueReport();
        issue.setIssueCode("WISS-T-" + UUID.randomUUID().toString().substring(0, 6));
        issue.setFacility(fac);
        issue.setReportedByWorker(worker);
        issue.setProject(project);
        issue.setWorkZone(zone);
        issue.setIssueType(FacilityIssueType.NON_FUNCTIONAL);
        issue.setSeverity(FacilityIssueSeverity.HIGH);
        issue.setDescription("Tap valve needs maintenance");
        issue = issueReportRepository.save(issue);

        GovernmentScheme scheme = new GovernmentScheme();
        scheme.setSchemeCode("SCH-T-" + UUID.randomUUID().toString().substring(0, 6));
        scheme.setSchemeName("Test Welfare Scheme");
        scheme.setGovernmentLevel(GovernmentLevel.CENTRAL);
        scheme.setDepartmentName("Ministry of Labour & Employment");
        scheme.setCategory(SchemeCategory.UNORGANISED_WELFARE);
        scheme.setShortSummary("Verified social security registration");
        scheme.setBenefitsSummary("Accident insurance & welfare benefits");
        scheme.setEligibilitySummary("Unorganised workers aged 16-59");
        scheme.setOfficialWebsiteUrl("https://eshram.gov.in/");
        scheme.setSourceReference("https://eshram.gov.in/");
        scheme.setSchemeStatus(SchemeStatus.ACTIVE);
        scheme.setVerifiedBy(admin);
        scheme.setLastVerifiedAt(Instant.now());
        scheme = schemeRepository.save(scheme);

        GovernmentSchemeVersion version = new GovernmentSchemeVersion();
        version.setScheme(scheme);
        version.setVersionNumber(1);
        version.setSnapshotJson("{\"schemeCode\":\"" + scheme.getSchemeCode() + "\"}");
        version.setVerifiedBy(admin);
        version = schemeVersionRepository.save(version);

        GovernmentSchemeTranslation translation = new GovernmentSchemeTranslation();
        translation.setScheme(scheme);
        translation.setLanguageCode("ta");
        translation.setLocalizedName("சோதனை நலத் திட்டம்");
        translation.setLocalizedSummary("சரிபார்க்கப்பட்ட சமூக பாதுகாப்பு பதிவு");
        translation.setLocalizedBenefits("விபத்து காப்பீடு மற்றும் நல உதவிகள்");
        translation.setLocalizedEligibility("16-59 வயதுடைய அமைப்புசாரா தொழிலாளர்கள்");
        translation.setTranslationStatus(TranslationStatus.VERIFIED);
        translation = schemeTranslationRepository.save(translation);

        WorkerSchemeRecommendation rec = new WorkerSchemeRecommendation();
        rec.setWorker(worker);
        rec.setScheme(scheme);
        rec.setSchemeVersion(1);
        rec.setEligibilityTier(EligibilityTier.POTENTIALLY_ELIGIBLE);
        rec.setRuleExplanation("Active unorganised construction worker assignment matched.");
        rec = recommendationRepository.save(rec);

        WorkerSchemeInteraction inter = new WorkerSchemeInteraction();
        inter.setWorker(worker);
        inter.setScheme(scheme);
        inter.setInteractionType(SchemeInteractionType.VIEWED);
        inter = interactionRepository.save(inter);

        WorkerWelfareAssistantLog assistantLog = new WorkerWelfareAssistantLog();
        assistantLog.setWorker(worker);
        assistantLog.setLanguageCode("en");
        assistantLog.setQueryText("Where is drinking water?");
        assistantLog.setDetectedIntent("FIND_DRINKING_WATER");
        assistantLog.setGroundingMode(AssistantGroundingMode.SPRING_DETERMINISTIC_FALLBACK);
        assistantLog.setResponseText("Verified drinking water points are available nearby.");
        assistantLog = assistantLogRepository.save(assistantLog);

        WorksiteWelfareChecklist checklist = new WorksiteWelfareChecklist();
        checklist.setChecklistCode("WCHK-T-" + UUID.randomUUID().toString().substring(0, 6));
        checklist.setProject(project);
        checklist.setWorkZone(zone);
        checklist.setVendor(vendor);
        checklist.setAssessedBy(admin);
        checklist.setDrinkingWaterStatus(WelfareProvisionStatus.AVAILABLE_VERIFIED);
        checklist.setSanitationStatus(WelfareProvisionStatus.AVAILABLE_VERIFIED);
        checklist.setShadedRestAreaAvailable(true);
        checklist.setFirstAidKitAvailable(true);
        checklist.setNearbyGovtHospitalPosted(true);
        checklist.setCscWelfareNoticePosted(true);
        checklist.setOverallComplianceStatus(WelfareComplianceStatus.COMPLIANT);
        checklist = checklistRepository.save(checklist);

        assertThat(facilityRepository.findById(fac.getId())).isPresent();
        assertThat(savedFacilityRepository.findByWorkerIdOrderBySavedAtDesc(worker.getId())).hasSize(1);
        assertThat(schemeRepository.findById(scheme.getId())).isPresent();
        assertThat(schemeVersionRepository.findBySchemeIdOrderByVersionNumberDesc(scheme.getId())).hasSize(1);
        assertThat(schemeTranslationRepository.findBySchemeIdAndLanguageCode(scheme.getId(), "ta")).isPresent();
        assertThat(recommendationRepository.findByWorkerIdOrderByEvaluatedAtDesc(worker.getId())).hasSize(1);
        assertThat(interactionRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId())).hasSize(1);
        assertThat(assistantLogRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId(), org.springframework.data.domain.PageRequest.of(0, 5))).isNotEmpty();
        assertThat(checklistRepository.findByProjectIdOrderByAssessedAtDesc(project.getId())).isNotEmpty();

        // Clean up test rows so seeded audit stays spotless
        checklistRepository.deleteById(checklist.getId());
        assistantLogRepository.deleteById(assistantLog.getId());
        interactionRepository.deleteById(inter.getId());
        recommendationRepository.deleteById(rec.getId());
        schemeTranslationRepository.deleteById(translation.getId());
        schemeVersionRepository.deleteById(version.getId());
        schemeRepository.deleteById(scheme.getId());
        issueReportRepository.deleteById(issue.getId());
        savedFacilityRepository.deleteById(saved.getId());
        facilityRepository.deleteById(fac.getId());
    }
}
