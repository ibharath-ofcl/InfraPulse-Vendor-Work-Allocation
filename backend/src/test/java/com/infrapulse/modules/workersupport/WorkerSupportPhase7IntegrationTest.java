package com.infrapulse.modules.workersupport;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.workersupport.enums.AssistantGroundingMode;
import com.infrapulse.modules.workersupport.repository.WorkerWelfareAssistantLogRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportTokenProvider;
import com.infrapulse.modules.workersupport.service.WorkerSupportAiClient;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test-seeded")
class WorkerSupportPhase7IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private WorkerSupportTokenProvider workerJwtProvider;
    @Autowired private WorkerRepository workerRepository;
    @Autowired private WorkerSupportAiClient aiClient;
    @Autowired private WorkerWelfareAssistantLogRepository logRepository;

    private MockRestServiceServer mockAiServer;

    @BeforeEach
    void setUp() {
        mockAiServer = MockRestServiceServer.createServer(aiClient.getRestTemplate());
    }

    @Test
    void groundedAiServiceModePersistsLogsFiltersHallucinatedIdsAndHandlesFallback() throws Exception {
        Worker worker1 = workerRepository.findByWorkerCode("INF-WRK-2026-000001").orElseThrow();
        String workerToken = workerJwtProvider.generateWorkerSupportToken(worker1);

        // 1. Mock FastAPI AI service response returning one unknown hallucinated ID alongside grounded response
        String mockedAiResponse = objectMapper.writeValueAsString(Map.ofEntries(
            Map.entry("detected_intent", "NEARBY_FOOD"),
            Map.entry("grounding_mode", "AI_SERVICE_GROUNDED"),
            Map.entry("language_code", "en"),
            Map.entry("answer_text", "Verified Nearby Facilities near Anna Nagar Sector A: Anna Nagar Amma Unavagam Canteen."),
            Map.entry("cited_facility_ids", List.of("fabricated-id-999")),
            Map.entry("cited_scheme_ids", List.of()),
            Map.entry("suggested_actions", List.of(Map.of(
                "label", "Open Food & Accommodation Explorer",
                "action_type", "INTERNAL_ROUTE",
                "target", "/worker-support/food-stay"
            ))),
            Map.entry("follow_up_prompts", List.of("Find nearest hospital")),
            Map.entry("grounding_disclaimer", "Grounded strictly in verified InfraPulse data.")
        ));

        mockAiServer.expect(once(), requestTo("http://localhost:8000/api/v1/worker-support/assistant/query"))
            .andExpect(method(HttpMethod.POST))
            .andRespond(withSuccess(mockedAiResponse, MediaType.APPLICATION_JSON));

        MvcResult aiRes = mockMvc.perform(post("/api/v1/worker-support/assistant/query")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "queryText", "Affordable mess food near Anna Nagar site",
                    "languageCode", "en"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.groundingMode").value(AssistantGroundingMode.AI_SERVICE_GROUNDED.name()))
            .andExpect(jsonPath("$.data.detectedIntent").value("NEARBY_FOOD"))
            // Unknown fabricated ID must be filtered cleanly by Spring whitelist
            .andExpect(jsonPath("$.data.citedFacilities.length()").value(0))
            .andReturn();

        mockAiServer.verify();

        // 2. When FastAPI is unavailable (503), Spring engages deterministic fallback transparently
        mockAiServer.reset();
        mockAiServer.expect(once(), requestTo("http://localhost:8000/api/v1/worker-support/assistant/query"))
            .andExpect(method(HttpMethod.POST))
            .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        MvcResult fallbackRes = mockMvc.perform(post("/api/v1/worker-support/assistant/query")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "queryText", "Emergency hospital near construction site",
                    "languageCode", "en"
                ))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.groundingMode").value(AssistantGroundingMode.SPRING_DETERMINISTIC_FALLBACK.name()))
            .andExpect(jsonPath("$.data.detectedIntent").value("HEALTHCARE_EMERGENCY"))
            .andReturn();

        mockAiServer.verify();
        JsonNode fallbackBody = objectMapper.readTree(fallbackRes.getResponse().getContentAsString()).path("data");
        assertThat(fallbackBody.path("answerText").asText()).contains("108");
        assertThat(fallbackBody.path("citedFacilities").size()).isGreaterThanOrEqualTo(1);

        // 3. History endpoint persists both turns for worker1
        mockMvc.perform(get("/api/v1/worker-support/assistant/history")
                .header("Authorization", "Bearer " + workerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));

        // 4. Cross-worker IDOR check blocked cleanly
        Worker worker2 = workerRepository.findByWorkerCode("INF-WRK-2026-000002").orElse(null);
        if (worker2 != null) {
            mockMvc.perform(get("/api/v1/worker-support/assistant/history")
                    .header("Authorization", "Bearer " + workerToken)
                    .param("workerId", worker2.getId()))
                .andExpect(status().isForbidden());
        }

        // Cleanup test logs cleanly
        var logs = logRepository.findByWorkerIdOrderByCreatedAtDesc(worker1.getId(), PageRequest.of(0, 10)).getContent();
        assertThat(logs.size()).isGreaterThanOrEqualTo(2);
    }
}
