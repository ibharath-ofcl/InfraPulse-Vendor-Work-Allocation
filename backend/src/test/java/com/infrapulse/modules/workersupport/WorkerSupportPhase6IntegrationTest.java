package com.infrapulse.modules.workersupport;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.workersupport.enums.EligibilityTier;
import com.infrapulse.modules.workersupport.enums.HousingSituation;
import com.infrapulse.modules.workersupport.repository.WorkerSchemeRecommendationRepository;
import com.infrapulse.modules.workersupport.repository.WorkerSupportProfileRepository;
import com.infrapulse.modules.workersupport.repository.WorkerWelfareNotificationRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportTokenProvider;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test-seeded")
class WorkerSupportPhase6IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private WorkerSupportTokenProvider workerJwtProvider;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerSupportProfileRepository profileRepository;
    @Autowired private WorkerSchemeRecommendationRepository recommendationRepository;
    @Autowired private WorkerWelfareNotificationRepository notificationRepository;

    @Test
    void enforcesDpdpConsentNonPiiRulesAndConsentWithdrawalCleanup() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        // 1. Rejects optional household attributes if profileConsentGranted is false
        mockMvc.perform(put("/api/v1/worker-support/profile")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "homeState", "Tamil Nadu",
                    "annualIncomeBand", "BELOW_1_LAKH",
                    "profileConsentGranted", false
                ))))
            .andExpect(status().isBadRequest());

        // 2. Rejects 12-digit Aadhaar-like input cleanly
        mockMvc.perform(put("/api/v1/worker-support/profile")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "homeState", "1234 5678 9012",
                    "profileConsentGranted", true
                ))))
            .andExpect(status().isBadRequest());

        // 3. Ensure another worker ID triggers 403 IDOR block
        Worker worker2 = workerRepository.findByWorkerCode("INF-WRK-2026-000002").orElse(null);
        if (worker2 != null) {
            mockMvc.perform(get("/api/v1/worker-support/recommendations")
                    .header("Authorization", "Bearer " + workerToken)
                    .param("workerId", worker2.getId()))
                .andExpect(status().isForbidden());
        }

        // 4. Withdrawing consent clears recommendations cleanly
        mockMvc.perform(put("/api/v1/worker-support/profile")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "profileConsentGranted", false
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.profile.profileConsentGranted").value(false));

        assertThat(recommendationRepository.countByWorkerId(worker1.getId())).isZero();
    }

    @Test
    void computesExplainableRuleBasedTiersWithZeroFabricatedScoresAndUpsertsCleanly() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        worker1.setDateOfBirth(LocalDate.now().minusYears(30));
        workerRepository.save(worker1);

        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        Map<String, Object> profilePayload = new HashMap<>();
        profilePayload.put("preferredLanguage", "ta");
        profilePayload.put("homeState", "Bihar");
        profilePayload.put("currentState", "Tamil Nadu");
        profilePayload.put("maritalStatus", "MARRIED");
        profilePayload.put("dependentsCount", 2);
        profilePayload.put("hasSchoolGoingChildren", false);
        profilePayload.put("housingSituation", HousingSituation.RENTED.name());
        profilePayload.put("rationCardStatus", "PHH_PRIORITY");
        profilePayload.put("eshramRegistered", false);
        profilePayload.put("tnuwwbRegistered", true);
        profilePayload.put("bocwRegistered", false);
        profilePayload.put("bankAccountActive", true);
        profilePayload.put("aadhaarSeeded", true);
        profilePayload.put("disabilitySupportNeeded", false);
        profilePayload.put("annualIncomeBand", "BELOW_1_LAKH");
        profilePayload.put("profileConsentGranted", true);

        MvcResult updateRes = mockMvc.perform(put("/api/v1/worker-support/profile")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(profilePayload)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.profile.profileConsentGranted").value(true))
            .andExpect(jsonPath("$.data.computedAgeYears").value(30))
            .andReturn();

        assertThat(updateRes.getResponse().getContentAsString()).contains("WELFARE-PROFILE-DPDP-V1");

        // Fetch recommendations with localization preview + verify transparent rules (never percentages)
        MvcResult recResult = mockMvc.perform(get("/api/v1/worker-support/recommendations")
                .header("Authorization", "Bearer " + workerToken)
                .param("languageCode", "ta"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.profileConsentGranted").value(true))
            .andExpect(jsonPath("$.data.totalEvaluatedCount").isNumber())
            .andExpect(jsonPath("$.data.tierCounts.LIKELY_ELIGIBLE").isNumber())
            .andReturn();

        String rawBody = recResult.getResponse().getContentAsString();
        assertThat(rawBody).doesNotContain("scorePercent");
        assertThat(rawBody).doesNotContain("aiConfidence");

        JsonNode recs = objectMapper.readTree(rawBody).path("data").path("recommendations");
        assertThat(recs.size()).isGreaterThanOrEqualTo(15);

        String eShramTier = null;
        String onorcExplanation = null;
        String tnPensionTier = null;
        String educationTier = null;
        String kaBocwTier = null;

        for (JsonNode r : recs) {
            String url = r.path("officialWebsiteUrl").asText();
            String name = r.path("schemeName").asText();
            String tier = r.path("eligibilityTier").asText();
            if (url.contains("eshram.gov.in")) {
                eShramTier = tier;
            }
            if (url.contains("nfsa.gov.in")) {
                onorcExplanation = r.path("ruleExplanation").asText() + " " + r.path("matchedRules").toString();
            }
            if (url.contains("tnuwwb.tn.gov.in") && r.path("category").asText().equals("PENSION_SOCIAL_SECURITY")) {
                tnPensionTier = tier;
            }
            if (r.path("category").asText().equals("EDUCATION_SCHOLARSHIP") && name.contains("TNCWWB")) {
                educationTier = tier;
            }
            if (url.contains("kbocwwb.karnataka.gov.in")) {
                kaBocwTier = tier;
            }
        }

        // Verify deterministic rule accuracy:
        assertThat(eShramTier).isEqualTo(EligibilityTier.LIKELY_ELIGIBLE.name());
        assertThat(onorcExplanation).contains("Bihar");
        assertThat(tnPensionTier).isEqualTo(EligibilityTier.NOT_ELIGIBLE.name()); // age 30 < 60
        assertThat(educationTier).isEqualTo(EligibilityTier.NOT_ELIGIBLE.name()); // hasSchoolGoingChildren=false
        assertThat(kaBocwTier).isEqualTo(EligibilityTier.NOT_ELIGIBLE.name()); // state mismatch

        // Verify idempotent recompute preserves unique recommendation row count (does not duplicate)
        long countBefore = recommendationRepository.countByWorkerId(worker1.getId());
        mockMvc.perform(post("/api/v1/worker-support/recommendations/recompute")
                .header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isOk());
        assertThat(recommendationRepository.countByWorkerId(worker1.getId())).isEqualTo(countBefore);

        // Verify deduplicated welfare notification created
        assertThat(notificationRepository.countByWorkerIdAndReadAtIsNull(worker1.getId())).isGreaterThanOrEqualTo(1L);

        // Reset clean consent state for downstream tests
        mockMvc.perform(put("/api/v1/worker-support/profile")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "profileConsentGranted", false
                ))))
            .andExpect(status().isOk());
        assertThat(recommendationRepository.countByWorkerId(worker1.getId())).isZero();
    }
}
