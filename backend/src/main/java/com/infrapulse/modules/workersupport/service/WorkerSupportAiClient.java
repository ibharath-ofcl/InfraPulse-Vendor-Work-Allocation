package com.infrapulse.modules.workersupport.service;

import com.infrapulse.modules.workersupport.dto.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.*;

/**
 * HTTP client connecting Spring Boot Worker Support to the FastAPI grounded
 * Welfare Assistant endpoint on ai-service, returning empty on unavailability so
 * WorkerSupportAssistantService seamlessly engages deterministic fallback.
 */
@Service
public class WorkerSupportAiClient {

    private static final Logger log = LoggerFactory.getLogger(WorkerSupportAiClient.class);

    private final RestTemplate restTemplate;
    private final String aiServiceUrl;

    public WorkerSupportAiClient(
        @Value("${ai.service.url:http://localhost:8000}") String aiServiceUrl,
        @Value("${ai.service.assistant-connect-timeout-ms:2500}") int connectTimeoutMs,
        @Value("${ai.service.assistant-read-timeout-ms:8000}") int readTimeoutMs
    ) {
        this.aiServiceUrl = aiServiceUrl;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeoutMs);
        factory.setReadTimeout(readTimeoutMs);
        this.restTemplate = new RestTemplate(factory);
        com.infrapulse.observability.CorrelationIdPropagationInterceptor.attach(this.restTemplate);
    }

    public RestTemplate getRestTemplate() {
        return restTemplate;
    }

    @SuppressWarnings("unchecked")
    public Optional<AiAssistantRawResult> queryGroundedAssistant(
        String queryText,
        String languageCode,
        String workerFirstName,
        String assignedSiteLabel,
        String assignedSiteState,
        List<FacilityDto> facilities,
        List<GovernmentSchemeDto> schemes,
        Map<String, SchemeRecommendationDto> recommendationBySchemeId
    ) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("query_text", queryText);
            payload.put("language_code", languageCode);
            payload.put("worker_first_name", workerFirstName);
            payload.put("assigned_site_label", assignedSiteLabel);
            payload.put("assigned_site_state", assignedSiteState);
            payload.put("facilities", facilities.stream().limit(20).map(this::toFacilityPayload).toList());
            payload.put("schemes", schemes.stream().limit(20).map(s -> toSchemePayload(s, recommendationBySchemeId.get(s.id()))).toList());

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            ResponseEntity<Map> response = restTemplate.postForEntity(
                aiServiceUrl + "/api/v1/worker-support/assistant/query",
                new HttpEntity<>(payload, headers),
                Map.class
            );

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                Map<String, Object> body = response.getBody();
                String answerText = asString(body.get("answer_text"));
                if (answerText == null || answerText.isBlank()) {
                    return Optional.empty();
                }

                List<AssistantSuggestedActionDto> actions = new ArrayList<>();
                Object rawActions = body.get("suggested_actions");
                if (rawActions instanceof List<?> list) {
                    for (Object item : list) {
                        if (item instanceof Map<?, ?> m) {
                            actions.add(new AssistantSuggestedActionDto(
                                asString(m.get("label")),
                                asString(m.get("action_type")),
                                asString(m.get("target"))
                            ));
                        }
                    }
                }

                return Optional.of(new AiAssistantRawResult(
                    Optional.ofNullable(asString(body.get("detected_intent"))).orElse("GENERAL_WELFARE_OVERVIEW"),
                    Optional.ofNullable(asString(body.get("language_code"))).orElse(languageCode),
                    answerText,
                    toStringList(body.get("cited_facility_ids")),
                    toStringList(body.get("cited_scheme_ids")),
                    actions,
                    toStringList(body.get("follow_up_prompts")),
                    asString(body.get("grounding_disclaimer"))
                ));
            }
        } catch (Exception ex) {
            log.warn("Welfare AI service unavailable; engaging deterministic Spring fallback: {}", ex.getMessage());
        }
        return Optional.empty();
    }

    private Map<String, Object> toFacilityPayload(FacilityDto f) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", f.id());
        m.put("facility_code", f.facilityCode());
        m.put("name", f.name());
        m.put("category", f.category().name());
        m.put("ownership_type", f.ownershipType().name());
        m.put("locality", f.locality());
        m.put("district", f.district());
        m.put("distance_km", f.distanceKm());
        m.put("price_range_label", f.priceRangeLabel());
        m.put("verification_status", f.verificationStatus().name());
        m.put("operating_hours", f.operatingHours());
        m.put("contact_phone", f.contactPhone());
        m.put("emergency_phone", f.emergencyPhone());
        m.put("availability_confirmed_by_provider", f.availabilityConfirmedByProvider());
        return m;
    }

    private Map<String, Object> toSchemePayload(GovernmentSchemeDto s, SchemeRecommendationDto rec) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.id());
        m.put("scheme_code", s.schemeCode());
        m.put("scheme_name", s.schemeName());
        m.put("government_level", s.governmentLevel().name());
        m.put("state_name", s.stateName());
        m.put("category", s.category().name());
        m.put("short_summary", s.shortSummary());
        m.put("financial_assistance_summary", s.financialAssistanceSummary());
        m.put("eligibility_summary", s.eligibilitySummary());
        m.put("required_documents", s.requiredDocuments());
        m.put("official_website_url", s.officialWebsiteUrl());
        m.put("helpline_number", s.helplineNumber());
        m.put("scheme_status", s.schemeStatus().name());
        if (rec != null) {
            m.put("eligibility_tier", rec.eligibilityTier().name());
            m.put("rule_explanation", rec.ruleExplanation());
        }
        return m;
    }

    private String asString(Object val) {
        return val != null ? String.valueOf(val) : null;
    }

    private List<String> toStringList(Object val) {
        if (!(val instanceof List<?> raw)) {
            return List.of();
        }
        return raw.stream().filter(Objects::nonNull).map(String::valueOf).toList();
    }

    public record AiAssistantRawResult(
        String detectedIntent,
        String languageCode,
        String answerText,
        List<String> citedFacilityIds,
        List<String> citedSchemeIds,
        List<AssistantSuggestedActionDto> suggestedActions,
        List<String> followUpPrompts,
        String groundingDisclaimer
    ) {}
}
