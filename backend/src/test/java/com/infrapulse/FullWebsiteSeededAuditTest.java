package com.infrapulse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerShiftRepository;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Boots with the full 'local' profile (including all 5 DemoSeedRunners in an isolated H2 DB)
 * and sweeps every endpoint used by every sidebar tab, detail page, and Public Vision route
 * across all 5 user roles to catch 500s, LazyInitializationExceptions, and permission mismatches.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("local")
@TestPropertySource(properties = {
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "evidence.storage.local-dir=target/test-sweep-uploads/evidence",
    "server.port=0"
})
public class FullWebsiteSeededAuditTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private ProjectRepository projectRepository;
    @Autowired private VendorRepository vendorRepository;
    @Autowired private WorkZoneRepository workZoneRepository;
    @Autowired private WorkAssignmentRepository workAssignmentRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerShiftRepository workerShiftRepository;

    @Test
    void auditAllRoutesAcrossAllFiveRolesAndPublicVisionAgainstSeededDemoData() throws Exception {
        Map<String, String> roleTokens = new LinkedHashMap<>();
        roleTokens.put("PLATFORM_ADMIN", tokenFor("admin@infrapulse.gov.in"));
        roleTokens.put("PROJECT_MANAGER", tokenFor("pm@infrapulse.gov.in"));
        roleTokens.put("VENDOR", tokenFor("vendor@infrapulse.gov.in"));
        roleTokens.put("FIELD_ENGINEER", tokenFor("field@infrapulse.gov.in"));
        roleTokens.put("FINANCE_OFFICER", tokenFor("finance@infrapulse.gov.in"));

        String projectId = projectRepository.findAll().get(0).getId();
        String vendorId = vendorRepository.findAll().get(0).getId();
        String zoneId = workZoneRepository.findAll().get(0).getId();
        String assignmentId = workAssignmentRepository.findAll().get(0).getId();
        String workerId = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow().getId();
        String shiftId = workerShiftRepository.findAll().get(0).getId();

        List<String> failures = new ArrayList<>();

        // 1. Public Vision (unauthenticated — iterate ALL published projects & search queries)
        checkPublic("/api/public/v1/overview", failures);
        checkPublic("/api/public/v1/projects?search=Metro&sort=name_asc", failures);
        MvcResult pubListRes = checkPublic("/api/public/v1/projects", failures);
        JsonNode pubContent = objectMapper.readTree(pubListRes.getResponse().getContentAsString())
            .path("data").path("content");
        if (pubContent.isArray() && pubContent.size() > 0) {
            for (JsonNode pubItem : pubContent) {
                String publicId = pubItem.path("publicId").asText();
                if (publicId == null || publicId.isBlank()) {
                    publicId = pubItem.path("id").asText();
                }
                checkPublic("/api/public/v1/projects/" + publicId, failures);
                checkPublic("/api/public/v1/projects/" + publicId + "/progress", failures);
                checkPublic("/api/public/v1/projects/" + publicId + "/milestones", failures);
                checkPublic("/api/public/v1/projects/" + publicId + "/timeline", failures);
                MvcResult pubMediaRes = checkPublic("/api/public/v1/projects/" + publicId + "/media", failures);
                JsonNode mediaArray = objectMapper.readTree(pubMediaRes.getResponse().getContentAsString()).path("data");
                if (mediaArray.isArray() && mediaArray.size() > 0) {
                    String mediaCode = mediaArray.get(0).path("publicMediaCode").asText();
                    if (mediaCode != null && !mediaCode.isBlank()) {
                        checkPublic("/api/public/v1/media/" + mediaCode + "/content", failures);
                    }
                }
                checkPublic("/api/public/v1/projects/" + publicId + "/models", failures);
                checkPublic("/api/public/v1/projects/" + publicId + "/map", failures);
            }
        } else {
            failures.add("PUBLIC /api/public/v1/projects returned empty content after seed");
        }

        // 2. Authenticated Roles vs Permitted UI Views
        for (Map.Entry<String, String> entry : roleTokens.entrySet()) {
            String role = entry.getKey();
            String token = entry.getValue();

            // Profile & Common Topbar
            check(role, token, "/api/auth/me", failures);
            check(role, token, "/api/v1/nano-studio/status", failures);
            check(role, token, "/api/v1/projects", failures);
            check(role, token, "/api/v1/projects/" + projectId, failures);
            check(role, token, "/api/v1/projects/" + projectId + "/activity", failures);
            check(role, token, "/api/v1/vendors", failures);
            check(role, token, "/api/v1/vendors/" + vendorId, failures);
            check(role, token, "/api/v1/vendors/" + vendorId + "/activity", failures);

            // Command Center (allowed for all 5 roles via RoleGuard)
            check(role, token, "/api/v1/command-center/overview", failures);
            check(role, token, "/api/v1/command-center/alerts", failures);
            check(role, token, "/api/v1/command-center/preferences", failures);

            // SmartBid Procurement (visible to all 5 roles via SMARTBID_VIEW)
            check(role, token, "/api/smartbid/tenders", failures);
            check(role, token, "/api/smartbid/marketplace", failures);
            check(role, token, "/api/smartbid/dashboard/overview", failures);
            check(role, token, "/api/smartbid/dashboard/analytics", failures);
            check(role, token, "/api/smartbid/execution-baselines", failures);
            check(role, token, "/api/smartbid/audit-events", failures);

            // Intelligence Suite (allowed across all 5 roles with VIEW_PROJECTS / INTELLIGENCE_VIEW)
            check(role, token, "/api/v1/intelligence/overview?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/contracts?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/requirements?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/contracts/summary?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/defects?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/defects/summary?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/risk/assessments/latest?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/risk/alerts?projectId=" + projectId, failures);
            check(role, token, "/api/v1/intelligence/risk/dashboard?projectId=" + projectId, failures);

            // WorkerTrust core (visible to all 5 roles with exact role permissions)
            check(role, token, "/api/v1/workertrust/analytics", failures);
            check(role, token, "/api/v1/workertrust/workers", failures);
            check(role, token, "/api/v1/workertrust/workers/" + workerId, failures);
            check(role, token, "/api/v1/workertrust/site-access/attendance", failures);
            check(role, token, "/api/v1/workertrust/notifications", failures);
            check(role, token, "/api/v1/workertrust/notifications/unread-count", failures);

            if (!"VENDOR".equals(role)) {
                check(role, token, "/api/v1/workertrust/site-access/emergency-headcount", failures);
            }

            if (!"FINANCE_OFFICER".equals(role)) {
                check(role, token, "/api/v1/workertrust/workers/" + workerId + "/qr-badge", failures);
                check(role, token, "/api/v1/workertrust/incidents", failures);
                check(role, token, "/api/v1/workertrust/kyc/shifts", failures);
                check(role, token, "/api/v1/workertrust/kyc/sessions", failures);
                check(role, token, "/api/v1/workertrust/kyc/authorizations", failures);
                check(role, token, "/api/v1/workertrust/kyc/consent-notice?workerId=" + workerId, failures);
                check(role, token, "/api/v1/workertrust/workers/" + workerId + "/kyc/eligibility?projectId=" + projectId + "&workZoneId=" + zoneId + "&shiftId=" + shiftId, failures);
                check(role, token, "/api/v1/workertrust/workers/" + workerId + "/kyc/sessions", failures);
                if (!"VENDOR".equals(role)) {
                    check(role, token, "/api/v1/workertrust/kyc/health", failures);
                }
            }

            if (!"VENDOR".equals(role)) {
                // Dashboard Overview
                check(role, token, "/api/v1/dashboard/summary", failures);
                check(role, token, "/api/v1/dashboard/assignment-distribution", failures);
                check(role, token, "/api/v1/dashboard/project-progress", failures);
                check(role, token, "/api/v1/dashboard/work-zones", failures);
                check(role, token, "/api/v1/dashboard/dependency-monitoring", failures);
                check(role, token, "/api/v1/dashboard/vendor-workload", failures);
                check(role, token, "/api/v1/dashboard/recent-activity", failures);
                check(role, token, "/api/v1/dashboard/search?q=BLR", failures);

                // Milestones, Finance, Analytics, Reports, Audit
                check(role, token, "/api/v1/milestones", failures);
                if (!"FIELD_ENGINEER".equals(role)) {
                    check(role, token, "/api/v1/vendor-agreements", failures);
                    check(role, token, "/api/v1/payment-requests", failures);
                    check(role, token, "/api/v1/payments", failures);
                }
                check(role, token, "/api/v1/finance/dashboard/summary", failures);
                check(role, token, "/api/v1/analytics/dashboard/summary", failures);
                check(role, token, "/api/v1/analytics/dashboard/work-status", failures);
                check(role, token, "/api/v1/analytics/dashboard/quality", failures);
                check(role, token, "/api/v1/analytics/dashboard/corrective-actions", failures);
                check(role, token, "/api/v1/analytics/dashboard/financial", failures);
                check(role, token, "/api/v1/analytics/vendors", failures);
                check(role, token, "/api/v1/analytics/vendors/" + vendorId, failures);
                check(role, token, "/api/v1/analytics/vendors/rankings", failures);
                check(role, token, "/api/v1/analytics/projects", failures);
                check(role, token, "/api/v1/analytics/projects/" + projectId, failures);
                check(role, token, "/api/v1/analytics/projects/" + projectId + "/performance", failures);
                check(role, token, "/api/v1/analytics/scoring-configurations/active", failures);
                check(role, token, "/api/v1/reports", failures);
                check(role, token, "/api/v1/audit-events", failures);
                check(role, token, "/api/v1/audit-events/integrity", failures);
            } else {
                check(role, token, "/api/v1/vendors/me/work-assignments", failures);
                check(role, token, "/api/v1/vendors/me/corrective-actions", failures);
                check(role, token, "/api/v1/milestones/vendor/me", failures);
                check(role, token, "/api/v1/payment-requests/vendor/me", failures);
            }

            if (!"FINANCE_OFFICER".equals(role)) {
                check(role, token, "/api/v1/work-zones", failures);
                check(role, token, "/api/v1/work-zones/" + zoneId, failures);
                check(role, token, "/api/v1/work-assignments", failures);
                check(role, token, "/api/v1/work-assignments/" + assignmentId, failures);
                check(role, token, "/api/v1/work-assignments/" + assignmentId + "/evidence", failures);
                check(role, token, "/api/v1/work-assignments/" + assignmentId + "/quality-assessments", failures);
                check(role, token, "/api/v1/work-dependencies", failures);
                check(role, token, "/api/v1/quality/templates", failures);
                check(role, token, "/api/v1/ai/models", failures);
            }

            if ("PLATFORM_ADMIN".equals(role) || "PROJECT_MANAGER".equals(role) || "FIELD_ENGINEER".equals(role)) {
                check(role, token, "/api/v1/human-reviews", failures);
                check(role, token, "/api/v1/corrective-actions", failures);
            }

            if ("PLATFORM_ADMIN".equals(role) || "PROJECT_MANAGER".equals(role)) {
                check(role, token, "/api/v1/workertrust/admin/policies", failures);
                check(role, token, "/api/v1/workertrust/kyc/policy", failures);
                check(role, token, "/api/v1/public-publications/project/" + projectId, failures);
            }

            if ("PLATFORM_ADMIN".equals(role) || "FINANCE_OFFICER".equals(role)) {
                check(role, token, "/api/v1/finance/review-queue", failures);
                check(role, token, "/api/v1/workertrust/finance/workforce-records", failures);
            }

            if ("PLATFORM_ADMIN".equals(role)) {
                check(role, token, "/api/users", failures);
            }

            // Interactive preferences PUT across all 5 roles
            MvcResult prefPut = mockMvc.perform(
                put("/api/v1/command-center/preferences")
                    .header("Authorization", "Bearer " + token)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"autoRefreshEnabled\":true,\"refreshIntervalSeconds\":60,\"compactKpis\":false}")
            ).andReturn();
            if (prefPut.getResponse().getStatus() < 200 || prefPut.getResponse().getStatus() >= 300) {
                failures.add(String.format("[%s] PUT /api/v1/command-center/preferences -> HTTP %d : %s", role, prefPut.getResponse().getStatus(), snippet(prefPut)));
            }
        }

        // 3. Interactive seeded receipts, audit integrity, and negative RBAC boundary checks
        String adminToken = roleTokens.get("PLATFORM_ADMIN");
        MvcResult sessionsRes = mockMvc.perform(get("/api/v1/workertrust/kyc/sessions")
            .header("Authorization", "Bearer " + adminToken)).andReturn();
        JsonNode sessionsContent = objectMapper.readTree(sessionsRes.getResponse().getContentAsString())
            .path("data").path("content");
        if (sessionsContent.isArray() && sessionsContent.size() > 0) {
            String firstSessionId = sessionsContent.get(0).path("sessionId").asText();
            check("PLATFORM_ADMIN", adminToken, "/api/v1/workertrust/kyc/sessions/" + firstSessionId, failures);
            check("PLATFORM_ADMIN", adminToken, "/api/v1/workertrust/kyc/receipts/" + firstSessionId, failures);
        }

        MvcResult integrityRes = mockMvc.perform(get("/api/v1/audit-events/integrity")
            .header("Authorization", "Bearer " + adminToken)).andReturn();
        assertEquals(200, integrityRes.getResponse().getStatus());
        JsonNode integrityData = objectMapper.readTree(integrityRes.getResponse().getContentAsString()).path("data");
        assertEquals("VALID", integrityData.path("status").asText(), "Audit integrity must be VALID after full seed");
        assertEquals(0, integrityData.path("invalidEventsCount").asInt(-1), "Zero invalid audit chain links allowed");

        // Negative RBAC boundary enforcement
        expectForbidden("FINANCE_OFFICER", roleTokens.get("FINANCE_OFFICER"), "/api/v1/workertrust/incidents", failures);
        expectForbidden("FINANCE_OFFICER", roleTokens.get("FINANCE_OFFICER"), "/api/users", failures);
        expectForbidden("FINANCE_OFFICER", roleTokens.get("FINANCE_OFFICER"), "/api/v1/public-publications/project/" + projectId, failures);
        expectForbidden("VENDOR", roleTokens.get("VENDOR"), "/api/v1/workertrust/site-access/emergency-headcount", failures);
        expectForbidden("VENDOR", roleTokens.get("VENDOR"), "/api/v1/workertrust/kyc/health", failures);
        expectForbidden("VENDOR", roleTokens.get("VENDOR"), "/api/v1/finance/review-queue", failures);
        expectForbidden("FIELD_ENGINEER", roleTokens.get("FIELD_ENGINEER"), "/api/v1/payment-requests", failures);
        expectForbidden("FIELD_ENGINEER", roleTokens.get("FIELD_ENGINEER"), "/api/v1/payments", failures);
        expectForbidden("PROJECT_MANAGER", roleTokens.get("PROJECT_MANAGER"), "/api/users", failures);

        MvcResult vendorRiskMut = mockMvc.perform(
            post("/api/v1/intelligence/risk/evaluate?projectId=" + projectId)
                .header("Authorization", "Bearer " + roleTokens.get("VENDOR"))
        ).andReturn();
        if (vendorRiskMut.getResponse().getStatus() != 403) {
            failures.add("[VENDOR] POST /api/v1/intelligence/risk/evaluate expected 403 but got " + vendorRiskMut.getResponse().getStatus());
        }

        // 4. End-to-End Add Project -> Initialize & Publish Demonstration -> Verify Internal + Public Vision
        String createProjPayload = """
            {
              "projectName": "Mysuru Optical Smart Corridor",
              "description": "High-capacity optical ducting and smart junction spine",
              "projectType": "FIBER_OPTIC",
              "clientName": "Mysuru Urban Development Authority",
              "region": "Mysuru Ring Road",
              "state": "Karnataka",
              "district": "Mysuru",
              "primaryPincode": "570001",
              "startDate": "2026-12-19",
              "targetEndDate": "2027-06-18",
              "budget": 32000000
            }
            """;
        MvcResult createRes = mockMvc.perform(
            post("/api/v1/projects")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(createProjPayload)
        ).andReturn();
        if (createRes.getResponse().getStatus() != 201) {
            failures.add("POST /api/v1/projects failed with HTTP " + createRes.getResponse().getStatus() + ": " + snippet(createRes));
        } else {
            JsonNode createdProj = objectMapper.readTree(createRes.getResponse().getContentAsString()).path("data");
            String newProjId = createdProj.path("id").asText();
            MvcResult demoInitRes = mockMvc.perform(
                post("/api/v1/public-publications/project/" + newProjId + "/initialize-demo?publish=true")
                    .header("Authorization", "Bearer " + adminToken)
            ).andReturn();
            if (demoInitRes.getResponse().getStatus() != 201) {
                failures.add("POST initialize-demo failed with HTTP " + demoInitRes.getResponse().getStatus() + ": " + snippet(demoInitRes));
            } else {
                JsonNode demoData = objectMapper.readTree(demoInitRes.getResponse().getContentAsString()).path("data");
                String newPubCode = demoData.path("publicCode").asText();
                String mediaCode = demoData.path("mediaAssets").get(0).path("publicMediaCode").asText();
                check("PLATFORM_ADMIN", adminToken, "/api/v1/projects/" + newProjId, failures);
                checkPublic("/api/public/v1/overview", failures);
                checkPublic("/api/public/v1/projects/" + newPubCode, failures);
                checkPublic("/api/public/v1/media/" + mediaCode + "/content", failures);
            }
        }

        if (!failures.isEmpty()) {
            System.err.println("=== FULL WEBSITE SEEDED AUDIT FAILURES (" + failures.size() + ") ===");
            failures.forEach(System.err::println);
        }
        assertTrue(failures.isEmpty(), "Found " + failures.size() + " broken endpoints:\n" + String.join("\n", failures));
    }

    private String tokenFor(String email) {
        User u = userRepository.findByEmail(email).orElseThrow();
        return jwtTokenProvider.generateAccessToken(u);
    }

    private MvcResult checkPublic(String url, List<String> failures) throws Exception {
        MvcResult res = mockMvc.perform(get(url)).andReturn();
        int status = res.getResponse().getStatus();
        if (status < 200 || status >= 300) {
            failures.add(String.format("[PUBLIC] GET %s -> HTTP %d : %s", url, status, snippet(res)));
        }
        return res;
    }

    private void check(String role, String token, String url, List<String> failures) throws Exception {
        MvcResult res = mockMvc.perform(get(url).header("Authorization", "Bearer " + token)).andReturn();
        int status = res.getResponse().getStatus();
        if (status < 200 || status >= 300) {
            failures.add(String.format("[%s] GET %s -> HTTP %d : %s", role, url, status, snippet(res)));
        }
    }

    private void expectForbidden(String role, String token, String url, List<String> failures) throws Exception {
        MvcResult res = mockMvc.perform(get(url).header("Authorization", "Bearer " + token)).andReturn();
        int status = res.getResponse().getStatus();
        if (status != 403) {
            failures.add(String.format("[%s] GET %s expected 403 FORBIDDEN but got HTTP %d : %s", role, url, status, snippet(res)));
        }
    }

    private String snippet(MvcResult res) {
        try {
            String body = res.getResponse().getContentAsString();
            return body != null && body.length() > 300 ? body.substring(0, 300) : String.valueOf(body);
        } catch (Exception e) {
            return e.getMessage();
        }
    }
}
