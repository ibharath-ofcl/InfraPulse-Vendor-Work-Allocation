package com.infrapulse.modules.workersupport;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeRepository;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeVersionRepository;
import com.infrapulse.modules.workersupport.repository.WorkerSchemeInteractionRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportTokenProvider;
import com.infrapulse.modules.workersupport.service.OfficialSchemeUrlValidator;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test-seeded")
class WorkerSupportPhase5IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private WorkerSupportTokenProvider workerJwtProvider;
    @Autowired private JwtTokenProvider operatorJwtProvider;
    @Autowired private UserRepository userRepository;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private GovernmentSchemeRepository schemeRepository;
    @Autowired private GovernmentSchemeVersionRepository versionRepository;
    @Autowired private WorkerSchemeInteractionRepository interactionRepository;
    @Autowired private OfficialSchemeUrlValidator urlValidator;

    @Test
    void schemeCatalogueSeedCoversCentralStateCategoriesWithValidHttpsAndFilters() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        // 1. Seeded schemes all enforce HTTPS official URLs
        var allSchemes = schemeRepository.findAll();
        assertThat(allSchemes.size()).isGreaterThanOrEqualTo(15);
        allSchemes.forEach(s -> {
            assertThat(s.getOfficialWebsiteUrl()).startsWith("https://");
            if (s.getOfficialApplicationUrl() != null) {
                assertThat(s.getOfficialApplicationUrl()).startsWith("https://");
            }
        });

        // 2. Filter TN + CENTRAL applicability (excludes KA/MH-only schemes)
        MvcResult tnResult = mockMvc.perform(get("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + workerToken)
                .param("stateCode", "TN")
                .param("languageCode", "ta"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.success").value(true))
            .andExpect(jsonPath("$.data.selectedLanguage").value("ta"))
            .andExpect(jsonPath("$.data.activeCount").isNumber())
            .andReturn();

        JsonNode tnSchemes = objectMapper.readTree(tnResult.getResponse().getContentAsString())
            .path("data").path("schemes");
        assertThat(tnSchemes.size()).isGreaterThanOrEqualTo(12);
        for (JsonNode s : tnSchemes) {
            if ("STATE".equals(s.path("governmentLevel").asText())) {
                assertThat(s.path("stateCode").asText()).isEqualTo("TN");
            }
        }

        // Verify verified Tamil localization returned cleanly for flagship scheme without silent fake fallback
        boolean foundTaLocalized = false;
        boolean foundHonestFallback = false;
        for (JsonNode s : tnSchemes) {
            if ("ta".equals(s.path("resolvedLanguage").asText()) && !s.path("localizedFallbackUsed").asBoolean()) {
                foundTaLocalized = true;
            }
            if ("en".equals(s.path("resolvedLanguage").asText()) && s.path("localizedFallbackUsed").asBoolean()) {
                foundHonestFallback = true;
            }
        }
        assertThat(foundTaLocalized).isTrue();
        assertThat(foundHonestFallback).isTrue();

        // 3. Category + search filtering
        mockMvc.perform(get("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + workerToken)
                .param("category", "HOUSING")
                .param("search", "PMAY"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.schemes[0].officialWebsiteUrl").value("https://pmaymis.gov.in/"));
    }

    @Test
    void workerSchemeInteractionsValidateRedirectHostsAndBookmarkToggle() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);
        var scheme = schemeRepository.findAll().stream()
            .filter(s -> s.getOfficialWebsiteUrl().contains("eshram.gov.in"))
            .findFirst()
            .orElseThrow();

        // 1. Bookmark scheme
        mockMvc.perform(post("/api/v1/worker-support/schemes/{schemeId}/interactions", scheme.getId())
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "interactionType", "BOOKMARKED",
                    "notes", "Save for site camp enrollment"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.interactionType").value("BOOKMARKED"));

        mockMvc.perform(get("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + workerToken)
                .param("bookmarkedOnly", "true"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.schemes[0].id").value(scheme.getId()))
            .andExpect(jsonPath("$.data.schemes[0].bookmarkedByWorker").value(true));

        // 2. Phishing / untrusted redirect URL rejected cleanly
        mockMvc.perform(post("/api/v1/worker-support/schemes/{schemeId}/interactions", scheme.getId())
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "interactionType", "REDIRECTED_OFFICIAL_PORTAL",
                    "officialUrlVisited", "https://phishing-eshram-fake.example.com/claim"
                ))))
            .andExpect(status().isBadRequest());

        // 3. Verified redirect succeeds and resolves canonical official HTTPS URL
        mockMvc.perform(post("/api/v1/worker-support/schemes/{schemeId}/interactions", scheme.getId())
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "interactionType", "REDIRECTED_OFFICIAL_PORTAL"
                ))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.officialUrlVisited").value(scheme.getOfficialApplicationUrl()));

        // 4. Worker can toggle off bookmark cleanly in append-only interaction log
        mockMvc.perform(post("/api/v1/worker-support/schemes/{schemeId}/interactions", scheme.getId())
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "interactionType", "BOOKMARKED",
                    "notes", "UNBOOKMARKED"
                ))))
            .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/worker-support/schemes/{schemeId}", scheme.getId())
                .header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.bookmarkedByWorker").value(false))
            .andExpect(jsonPath("$.data.totalRedirectCount").value(1));
    }

    @Test
    void adminPublishesVersionedSchemesWithStrictHttpsValidationWhileNonAdminForbidden() throws Exception {
        User admin = userRepository.findByEmail("admin@infrapulse.gov.in").orElseThrow();
        String adminToken = operatorJwtProvider.generateAccessToken(admin);

        User vendor = userRepository.findByEmail("vendor@infrapulse.gov.in").orElseThrow();
        String vendorToken = operatorJwtProvider.generateAccessToken(vendor);

        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        // 1. Unit validator rejects insecure protocols and localhost SSRF URLs
        assertThatThrownBy(() -> urlValidator.normalizeAndValidateRequiredHttpsUrl("http://labour.gov.in/", "officialWebsiteUrl"))
            .hasMessageContaining("https://");
        assertThatThrownBy(() -> urlValidator.normalizeAndValidateRequiredHttpsUrl("https://localhost:8080/test", "officialWebsiteUrl"))
            .hasMessageContaining("localhost");

        Map<String, Object> createPayload = Map.ofEntries(
            Map.entry("schemeName", "Phase 5 Verified Construction Toolkit Subsidy"),
            Map.entry("governmentLevel", "STATE"),
            Map.entry("stateCode", "TN"),
            Map.entry("stateName", "Tamil Nadu"),
            Map.entry("departmentName", "Labour Welfare Department"),
            Map.entry("category", "CONSTRUCTION_WELFARE"),
            Map.entry("shortSummary", "Verified test toolkit subsidy."),
            Map.entry("benefitsSummary", "Reimburses safety boots and masonry toolkit."),
            Map.entry("financialAssistanceSummary", "Up to INR 3,000 per verified worker."),
            Map.entry("eligibilitySummary", "Active TNCWWB cardholder."),
            Map.entry("requiredDocuments", List.of("TNCWWB Card", "Bank Passbook")),
            Map.entry("applicationSteps", List.of("Apply on portal")),
            Map.entry("officialWebsiteUrl", "https://tnuwwb.tn.gov.in/toolkit-verified"),
            Map.entry("applicationMode", "ONLINE_PORTAL"),
            Map.entry("schemeStatus", "ACTIVE"),
            Map.entry("sourceReference", "Official TN Circular 2026")
        );

        // 2. Vendor & Worker cannot publish schemes (RBAC)
        mockMvc.perform(post("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + vendorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createPayload)))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createPayload)))
            .andExpect(status().isForbidden());

        // 3. Reject HTTP URL on API boundary
        Map<String, Object> insecurePayload = new java.util.HashMap<>(createPayload);
        insecurePayload.put("officialWebsiteUrl", "http://tnuwwb.tn.gov.in/insecure");
        mockMvc.perform(post("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(insecurePayload)))
            .andExpect(status().isBadRequest());

        // 4. Admin creates v1, transitions lifecycle to PAUSED (v2), then NEEDS_VERIFICATION -> ACTIVE (v3, v4)
        MvcResult createdRes = mockMvc.perform(post("/api/v1/worker-support/schemes")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createPayload)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.data.currentVersion").value(1))
            .andExpect(jsonPath("$.data.schemeStatus").value("ACTIVE"))
            .andReturn();

        String schemeId = objectMapper.readTree(createdRes.getResponse().getContentAsString())
            .path("data").path("id").asText();

        mockMvc.perform(patch("/api/v1/worker-support/schemes/{schemeId}/status", schemeId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "targetStatus", "PAUSED",
                    "changeSummary", "Budget window under annual revision"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.schemeStatus").value("PAUSED"))
            .andExpect(jsonPath("$.data.currentVersion").value(2))
            .andExpect(jsonPath("$.data.verificationWarning").value(true));

        mockMvc.perform(patch("/api/v1/worker-support/schemes/{schemeId}/status", schemeId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "targetStatus", "ACTIVE",
                    "changeSummary", "Confirmed open in latest government gazette"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.schemeStatus").value("ACTIVE"))
            .andExpect(jsonPath("$.data.currentVersion").value(3));

        // 5. Immutable version history records all 3 snapshots
        mockMvc.perform(get("/api/v1/worker-support/schemes/{schemeId}/versions", schemeId)
                .header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(3))
            .andExpect(jsonPath("$.data[0].versionNumber").value(3))
            .andExpect(jsonPath("$.data[2].versionNumber").value(1));

        // Cleanup synthetic record created in test (child versions first)
        versionRepository.deleteAll(versionRepository.findBySchemeIdOrderByVersionNumberDesc(schemeId));
        schemeRepository.deleteById(schemeId);
    }
}
