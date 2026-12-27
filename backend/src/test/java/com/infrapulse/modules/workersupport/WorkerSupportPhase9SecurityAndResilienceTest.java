package com.infrapulse.modules.workersupport;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.enums.ProjectType;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workersupport.entity.EssentialFacility;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.*;
import com.infrapulse.modules.workersupport.security.WorkerSupportTokenProvider;
import com.infrapulse.modules.workersupport.service.OsmSpatialClient;
import com.infrapulse.modules.workersupport.service.WorkerSupportAiClient;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerAccessSuspension;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.AssignmentStatus;
import com.infrapulse.modules.workertrust.enums.SuspensionStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerAccessSuspensionRepository;
import com.infrapulse.modules.workertrust.repository.WorkerProjectAssignmentRepository;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.AuthRateLimitFilter;
import com.infrapulse.security.JwtTokenProvider;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Phase 9 verification suite covering:
 * - Cross-portal RBAC isolation between Worker Support tokens and all 5 enterprise portals
 * - Strict anti-IDOR protection across workers, vendors, project managers, and finance officers
 * - Live suspension/archival revocation of issued worker JWTs
 * - PII minimization across Worker Support APIs (zero Aadhaar/password/biometric leakage)
 * - Assistant rate-limit enforcement + malformed external Overpass/Nominatim/OSRM/AI fallback resilience
 * - Warm API P95 latency verification across primary Worker Support workflows
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test-seeded")
class WorkerSupportPhase9SecurityAndResilienceTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider operatorJwtProvider;
    @Autowired private WorkerSupportTokenProvider workerJwtProvider;
    @Autowired private AuthRateLimitFilter authRateLimitFilter;
    @Autowired private PasswordEncoder passwordEncoder;

    @Autowired private OsmSpatialClient osmSpatialClient;
    @Autowired private WorkerSupportAiClient workerSupportAiClient;

    @Autowired private UserRepository userRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerVendorAssociationRepository associationRepository;
    @Autowired private WorkerProjectAssignmentRepository assignmentRepository;
    @Autowired private WorkerAccessSuspensionRepository suspensionRepository;

    @Autowired private EssentialFacilityRepository facilityRepository;
    @Autowired private GovernmentSchemeRepository schemeRepository;
    @Autowired private WorksiteWelfareChecklistRepository checklistRepository;
    @Autowired private WorkerWelfareAssistantLogRepository assistantLogRepository;

    @Test
    void workerTokenIsolatedFromAllEnterpriseOperatorAndAdminPortals() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        // Enterprise & Notification routes must block ROLE_WORKER_SUPPORT (no 500 NPEs)
        for (String getEndpoint : List.of(
            "/api/v1/projects",
            "/api/v1/notifications",
            "/api/v1/notifications/unread-count",
            "/api/v1/workertrust/workers",
            "/api/v1/smartbid/tenders",
            "/api/v1/smartbid/marketplace",
            "/api/v1/analytics/dashboard/summary",
            "/api/users",
            "/api/v1/worker-support/workers/eligible",
            "/api/v1/worker-support/issues",
            "/api/v1/worker-support/checklists"
        )) {
            mockMvc.perform(get(getEndpoint)
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isForbidden());
        }

        // Enterprise user-identity endpoint must not resolve WorkerSupportPrincipal as UserPrincipal
        mockMvc.perform(get("/api/auth/me")
                .header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isUnauthorized());

        // Operator/Admin write routes blocked for workers
        mockMvc.perform(post("/api/v1/worker-support/facilities")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/worker-support/checklists")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isForbidden());

        // Unauthenticated and forged bearer tokens rejected cleanly across Worker Support routes
        for (String route : List.of(
            "/api/v1/worker-support/me",
            "/api/v1/worker-support/home",
            "/api/v1/worker-support/facilities",
            "/api/v1/worker-support/schemes",
            "/api/v1/worker-support/recommendations",
            "/api/v1/worker-support/workers/eligible"
        )) {
            mockMvc.perform(get(route))
                .andExpect(status().isUnauthorized());
            mockMvc.perform(get(route)
                    .header("Authorization", "Bearer tampered.invalid.jwt"))
                .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void enforcesCrossWorkerVendorPmAndFinanceIdorAndPreventsPiiLeakage() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        User seededPm = userRepository.findByEmail("pm@infrapulse.gov.in").orElseThrow();
        User financeUser = userRepository.findByEmail("finance@infrapulse.gov.in").orElseThrow();

        String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();

        // Isolated PM + Project + Zone + Vendor2 + Worker2 (zero overlap with seeded PM or seeded vendor)
        User isolatedPm = new User();
        isolatedPm.setId(UUID.randomUUID().toString());
        isolatedPm.setFullName("Isolated PM " + suffix);
        isolatedPm.setEmail("iso-pm-" + suffix.toLowerCase() + "@test.in");
        isolatedPm.setPasswordHash(passwordEncoder.encode("Password123!"));
        isolatedPm.setRole(UserRole.PROJECT_MANAGER);
        isolatedPm.setStatus(UserStatus.ACTIVE);
        isolatedPm = userRepository.save(isolatedPm);

        User isolatedVendorUser = new User();
        isolatedVendorUser.setId(UUID.randomUUID().toString());
        isolatedVendorUser.setFullName("Isolated Vendor " + suffix);
        isolatedVendorUser.setEmail("iso-vnd-" + suffix.toLowerCase() + "@test.in");
        isolatedVendorUser.setPasswordHash(passwordEncoder.encode("Password123!"));
        isolatedVendorUser.setRole(UserRole.VENDOR);
        isolatedVendorUser.setStatus(UserStatus.ACTIVE);
        isolatedVendorUser = userRepository.save(isolatedVendorUser);

        Vendor isolatedVendor = new Vendor();
        isolatedVendor.setId(UUID.randomUUID().toString());
        isolatedVendor.setVendorCode("VND-ISO-" + suffix);
        isolatedVendor.setCompanyName("Isolated Infra Builders " + suffix);
        isolatedVendor.setContactPerson("Isolated Rep");
        isolatedVendor.setEmail(isolatedVendorUser.getEmail());
        isolatedVendor.setPhoneNumber("+919333344444");
        isolatedVendor.setPincode("560001");
        isolatedVendor.setStatus(VendorStatus.ACTIVE);
        isolatedVendor.setUser(isolatedVendorUser);
        isolatedVendor = vendorRepository.save(isolatedVendor);

        Project isolatedProject = new Project(
            UUID.randomUUID().toString(),
            "PRJ-ISO-" + suffix,
            "Isolated Corridor Project " + suffix,
            "Test project for strict RBAC/IDOR checks",
            ProjectType.ROAD_INFRASTRUCTURE,
            "Highways Dept",
            "South",
            "Karnataka",
            "Bengaluru",
            "560001",
            LocalDate.now().minusDays(5),
            LocalDate.now().plusDays(60),
            new BigDecimal("1000000.00"),
            ProjectStatus.ACTIVE,
            isolatedPm,
            admin
        );
        isolatedProject = projectRepository.save(isolatedProject);

        WorkZone isolatedZone = new WorkZone();
        isolatedZone.setId(UUID.randomUUID().toString());
        isolatedZone.setZoneCode("ZN-ISO-" + suffix);
        isolatedZone.setProject(isolatedProject);
        isolatedZone.setZoneName("Isolated Bengaluru Zone");
        isolatedZone.setPincode("560001");
        isolatedZone.setLocality("MG Road");
        isolatedZone.setDistrict("Bengaluru");
        isolatedZone.setState("Karnataka");
        isolatedZone.setCenterLatitude(new BigDecimal("12.975600"));
        isolatedZone.setCenterLongitude(new BigDecimal("77.606600"));
        isolatedZone.setGeofenceRadiusMeters(300);
        isolatedZone.setStatus(ZoneStatus.AVAILABLE);
        isolatedZone.setCreatedBy(admin);
        isolatedZone = workZoneRepository.save(isolatedZone);

        Worker isolatedWorker = new Worker("INF-WRK-ISO-" + suffix, "Isolated Worker", "9777788888", "MASON");
        isolatedWorker.setCurrentStatus(WorkerStatus.APPROVED);
        isolatedWorker.setCreatedBy(admin);
        isolatedWorker = workerRepository.save(isolatedWorker);

        WorkerVendorAssociation isoAssoc = new WorkerVendorAssociation(isolatedWorker, isolatedVendor, LocalDate.now().minusDays(5));
        isoAssoc = associationRepository.save(isoAssoc);

        WorkerProjectAssignment isoAssignment = new WorkerProjectAssignment(
            isolatedWorker, isolatedProject, isolatedZone, isolatedVendor,
            LocalDate.now().minusDays(5), LocalDate.now().plusDays(30),
            "MASON", admin
        );
        isoAssignment.setAssignmentStatus(AssignmentStatus.ACTIVE);
        isoAssignment = assignmentRepository.save(isoAssignment);

        EssentialFacility seededFacility = facilityRepository.findAll().stream().findFirst().orElseThrow();

        try {
            String worker1Token = workerJwtProvider.generateWorkerSupportToken(worker1);
            String isoVendorToken = operatorJwtProvider.generateAccessToken(isolatedVendorUser);
            String seededPmToken = operatorJwtProvider.generateAccessToken(seededPm);
            String financeToken = operatorJwtProvider.generateAccessToken(financeUser);

            // 1. Cross-worker IDOR blocked across every worker-scoped endpoint
            for (String path : List.of(
                "/api/v1/worker-support/me",
                "/api/v1/worker-support/home",
                "/api/v1/worker-support/notifications",
                "/api/v1/worker-support/profile",
                "/api/v1/worker-support/recommendations",
                "/api/v1/worker-support/saved-facilities",
                "/api/v1/worker-support/issues/my",
                "/api/v1/worker-support/schemes/interactions/my",
                "/api/v1/worker-support/assistant/history"
            )) {
                mockMvc.perform(get(path)
                        .param("workerId", isolatedWorker.getId())
                        .header("Authorization", "Bearer " + worker1Token))
                    .andExpect(status().isForbidden());
            }

            mockMvc.perform(put("/api/v1/worker-support/profile")
                    .param("workerId", isolatedWorker.getId())
                    .header("Authorization", "Bearer " + worker1Token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("preferredLanguage", "kn", "profileConsentGranted", false))))
                .andExpect(status().isForbidden());

            mockMvc.perform(post("/api/v1/worker-support/recommendations/recompute")
                    .param("workerId", isolatedWorker.getId())
                    .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isForbidden());

            mockMvc.perform(post("/api/v1/worker-support/home/active-site")
                    .header("Authorization", "Bearer " + worker1Token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "projectId", isolatedProject.getId(),
                        "workZoneId", isolatedZone.getId()
                    ))))
                .andExpect(status().isBadRequest());

            // Worker1 cannot tag an issue report against another worker's unassigned project/zone
            mockMvc.perform(post("/api/v1/worker-support/facilities/" + seededFacility.getId() + "/issues")
                    .header("Authorization", "Bearer " + worker1Token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "projectId", isolatedProject.getId(),
                        "issueType", "OTHER",
                        "severity", "LOW",
                        "description", "Cross-project spoof test"
                    ))))
                .andExpect(status().isForbidden());

            // 2. Vendor isolation: isoVendor sees isolatedWorker in /workers/eligible, never worker1, and cannot read worker1
            mockMvc.perform(get("/api/v1/worker-support/workers/eligible")
                    .header("Authorization", "Bearer " + isoVendorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].workerId", Matchers.hasItem(isolatedWorker.getId())))
                .andExpect(jsonPath("$.data[*].workerId", Matchers.not(Matchers.hasItem(worker1.getId()))));

            mockMvc.perform(get("/api/v1/worker-support/home")
                    .param("workerId", worker1.getId())
                    .header("Authorization", "Bearer " + isoVendorToken))
                .andExpect(status().isForbidden());

            // 3. PM isolation: seeded PM cannot inspect isolatedWorker or isolatedProject checklists
            mockMvc.perform(get("/api/v1/worker-support/home")
                    .param("workerId", isolatedWorker.getId())
                    .header("Authorization", "Bearer " + seededPmToken))
                .andExpect(status().isForbidden());

            mockMvc.perform(get("/api/v1/worker-support/checklists")
                    .param("projectId", isolatedProject.getId())
                    .header("Authorization", "Bearer " + seededPmToken))
                .andExpect(status().isForbidden());

            mockMvc.perform(post("/api/v1/worker-support/checklists")
                    .header("Authorization", "Bearer " + seededPmToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "projectId", isolatedProject.getId(),
                        "workZoneId", isolatedZone.getId(),
                        "drinkingWaterStatus", "AVAILABLE_VERIFIED",
                        "sanitationStatus", "AVAILABLE_VERIFIED",
                        "shadedRestAreaAvailable", true,
                        "firstAidKitAvailable", true,
                        "nearbyGovtHospitalPosted", true,
                        "cscWelfareNoticePosted", true
                    ))))
                .andExpect(status().isForbidden());

            // 4. Finance Officer: read-only access allowed; all mutations blocked with 403
            mockMvc.perform(get("/api/v1/worker-support/issues")
                    .header("Authorization", "Bearer " + financeToken))
                .andExpect(status().isOk());

            mockMvc.perform(post("/api/v1/worker-support/facilities")
                    .header("Authorization", "Bearer " + financeToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of(
                        "name", "Finance Unauthorized Facility",
                        "category", "FOOD",
                        "latitude", 13.08,
                        "longitude", 80.21
                    ))))
                .andExpect(status().isForbidden());

            mockMvc.perform(patch("/api/v1/worker-support/facilities/" + seededFacility.getId() + "/verify")
                    .header("Authorization", "Bearer " + financeToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("verificationStatus", "VERIFIED"))))
                .andExpect(status().isForbidden());

            // 5. Privacy / PII sanitization assertions across Worker Support payloads
            MvcResult homeRes = mockMvc.perform(get("/api/v1/worker-support/home")
                    .header("Authorization", "Bearer " + worker1Token))
                .andExpect(status().isOk())
                .andReturn();
            String homeBody = homeRes.getResponse().getContentAsString();
            assertThat(homeBody).doesNotContain(worker1.getMobileNumber());
            assertThat(homeBody).doesNotContain("passwordHash");
            assertThat(homeBody).doesNotContain("faceEmbedding");
            assertThat(homeBody).doesNotContain("aadhaarNumber");
        } finally {
            assignmentRepository.deleteById(isoAssignment.getId());
            associationRepository.deleteById(isoAssoc.getId());
            workerRepository.deleteById(isolatedWorker.getId());
            workZoneRepository.deleteById(isolatedZone.getId());
            projectRepository.deleteById(isolatedProject.getId());
            vendorRepository.deleteById(isolatedVendor.getId());
            userRepository.deleteById(isolatedVendorUser.getId());
            userRepository.deleteById(isolatedPm.getId());
        }
    }

    @Test
    void activeWorkerTokenRevokedImmediatelyOnArchivalOrSuspension() throws Exception {
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Worker worker = new Worker("INF-WRK-REV-" + suffix, "Revocation Check Worker", "9555512345", "HELPER");
        worker.setCurrentStatus(WorkerStatus.APPROVED);
        worker.setCreatedBy(admin);
        worker = workerRepository.save(worker);

        try {
            String token = workerJwtProvider.generateWorkerSupportToken(worker);
            mockMvc.perform(get("/api/v1/worker-support/me")
                    .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

            // Suspend worker live
            WorkerAccessSuspension suspension = new WorkerAccessSuspension(
                worker, "Phase 9 revocation check", admin, LocalDate.now().plusDays(1)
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

            // Re-verify active, then archive -> immediately revoked
            mockMvc.perform(get("/api/v1/worker-support/me")
                    .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

            worker.setArchived(true);
            worker.setArchivedAt(Instant.now());
            worker = workerRepository.save(worker);

            mockMvc.perform(get("/api/v1/worker-support/home")
                    .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
        } finally {
            workerRepository.deleteById(worker.getId());
        }
    }

    @Test
    void rateLimitsAssistantAndResistsMalformedExternalApiFailures() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);
        EssentialFacility fac = facilityRepository.findAll().stream().findFirst().orElseThrow();

        // 1. Malformed HTML 502 error from Overpass, Nominatim, OSRM, and AI Service degrades safely without 500
        osmSpatialClient.clearCooldownCacheForTests();
        var origOsmFactory = osmSpatialClient.getRestTemplate().getRequestFactory();
        var origAiFactory = workerSupportAiClient.getRestTemplate().getRequestFactory();
        MockRestServiceServer mockOsm = MockRestServiceServer.createServer(osmSpatialClient.getRestTemplate());
        MockRestServiceServer mockAi = MockRestServiceServer.createServer(workerSupportAiClient.getRestTemplate());

        try {
            mockOsm.expect(once(), requestTo("https://overpass-api.de/api/interpreter"))
                .andRespond(withStatus(HttpStatus.BAD_GATEWAY).body("<html>502 Bad Gateway</html>").contentType(MediaType.TEXT_HTML));

            mockMvc.perform(get("/api/v1/worker-support/facilities")
                    .param("lat", "13.085000")
                    .param("lng", "80.210100")
                    .param("radiusKm", "5")
                    .param("syncOsm", "true")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.dataSourceStatus").value("OSM_UNAVAILABLE_FALLBACK"));

            mockOsm.reset();
            mockOsm.expect(once(), requestTo(Matchers.startsWith("https://nominatim.openstreetmap.org/search")))
                .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR).body("not json").contentType(MediaType.TEXT_PLAIN));

            mockMvc.perform(get("/api/v1/worker-support/locations/search")
                    .param("q", "Chennai")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk());

            mockOsm.reset();
            mockOsm.expect(once(), requestTo(Matchers.startsWith("https://router.project-osrm.org/route/v1/foot/")))
                .andRespond(withStatus(HttpStatus.GATEWAY_TIMEOUT).body("timeout").contentType(MediaType.TEXT_PLAIN));

            mockMvc.perform(get("/api/v1/worker-support/facilities/" + fac.getId() + "/directions")
                    .param("originLat", "13.085000")
                    .param("originLng", "80.210100")
                    .param("travelMode", "WALKING")
                    .header("Authorization", "Bearer " + workerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.routeStatus").value("HAVERSINE_STRAIGHT_LINE_FALLBACK"))
                .andExpect(jsonPath("$.data.durationSeconds").value(Matchers.nullValue()));

            // 2. Enforce AuthRateLimitFilter on /api/v1/worker-support/assistant/query + AI HTML 500 fallback
            mockAi.expect(once(), requestTo("http://localhost:8000/api/v1/worker-support/assistant/query"))
                .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR).body("<html>500</html>").contentType(MediaType.TEXT_HTML));
            mockAi.expect(once(), requestTo("http://localhost:8000/api/v1/worker-support/assistant/query"))
                .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR).body("<html>500</html>").contentType(MediaType.TEXT_HTML));

            authRateLimitFilter.setLimitOverrideForTests(2);
            String queryBody = objectMapper.writeValueAsString(Map.of(
                "queryText", "Emergency medical helpline near construction site",
                "languageCode", "en"
            ));

            for (int i = 0; i < 2; i++) {
                mockMvc.perform(post("/api/v1/worker-support/assistant/query")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(queryBody))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.groundingMode").value(AssistantGroundingMode.SPRING_DETERMINISTIC_FALLBACK.name()));
            }

            // 3rd request within window must be blocked with HTTP 429 Too Many Requests + Retry-After header
            MvcResult limited = mockMvc.perform(post("/api/v1/worker-support/assistant/query")
                    .header("Authorization", "Bearer " + workerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(queryBody))
                .andExpect(status().isTooManyRequests())
                .andReturn();
            assertThat(limited.getResponse().getHeader("Retry-After")).isNotBlank();
        } finally {
            osmSpatialClient.getRestTemplate().setRequestFactory(origOsmFactory);
            workerSupportAiClient.getRestTemplate().setRequestFactory(origAiFactory);
            authRateLimitFilter.resetBuckets();
            osmSpatialClient.clearCooldownCacheForTests();
        }
    }

    @Test
    void meetsWarmApiLatencyBudgetsAcrossCoreWorkerSupportEndpoints() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);
        String adminToken = operatorJwtProvider.generateAccessToken(admin);

        assertThat(schemeRepository.count()).isGreaterThanOrEqualTo(15L);

        // Warmup call
        mockMvc.perform(get("/api/v1/worker-support/home").header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/worker-support/workers/eligible").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());

        List<Long> durationsMs = new ArrayList<>();
        String[] workerGetRoutes = {
            "/api/v1/worker-support/home",
            "/api/v1/worker-support/facilities?radiusKm=10",
            "/api/v1/worker-support/schemes?languageCode=ta",
            "/api/v1/worker-support/recommendations?languageCode=te"
        };

        for (int round = 0; round < 3; round++) {
            for (String route : workerGetRoutes) {
                long start = System.nanoTime();
                mockMvc.perform(get(route).header("Authorization", "Bearer " + workerToken))
                    .andExpect(status().isOk());
                durationsMs.add((System.nanoTime() - start) / 1_000_000L);
            }
            long startAdmin = System.nanoTime();
            mockMvc.perform(get("/api/v1/worker-support/workers/eligible").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
            durationsMs.add((System.nanoTime() - startAdmin) / 1_000_000L);

            long startChk = System.nanoTime();
            mockMvc.perform(get("/api/v1/worker-support/checklists").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
            durationsMs.add((System.nanoTime() - startChk) / 1_000_000L);
        }

        Collections.sort(durationsMs);
        int p95Index = Math.max(0, (int) Math.ceil(durationsMs.size() * 0.95) - 1);
        long p95Ms = durationsMs.get(p95Index);
        assertThat(p95Ms).as("Expected warm Worker Support P95 latency < 500ms, was %sms (%s)", p95Ms, durationsMs)
            .isLessThan(500L);
    }
}
