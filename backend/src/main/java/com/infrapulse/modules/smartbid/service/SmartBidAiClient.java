package com.infrapulse.modules.smartbid.service;

import com.infrapulse.modules.smartbid.dto.SmartBidIntelligenceDtos.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@Service
public class SmartBidAiClient {

    private static final Logger log = LoggerFactory.getLogger(SmartBidAiClient.class);

    private final RestTemplate restTemplate;
    private final String aiServiceUrl;

    public SmartBidAiClient(
        @Value("${ai.service.url:http://localhost:8000}") String aiServiceUrl,
        @Value("${ai.service.connect-timeout-ms:5000}") int connectTimeoutMs,
        @Value("${ai.service.read-timeout-ms:30000}") int readTimeoutMs
    ) {
        this.aiServiceUrl = aiServiceUrl;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeoutMs);
        factory.setReadTimeout(readTimeoutMs);
        this.restTemplate = new RestTemplate(factory);
        com.infrapulse.observability.CorrelationIdPropagationInterceptor.attach(this.restTemplate);
    }

    @SuppressWarnings("unchecked")
    public AiInsightsReportDto analyzeBidsWithAiFallback(
        String tenderNumber,
        String tenderTitle,
        String evaluationPolicy,
        boolean financialOpened,
        List<Map<String, Object>> bidProfiles
    ) {
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("tender_number", tenderNumber);
            body.put("tender_title", tenderTitle);
            body.put("evaluation_policy", evaluationPolicy);
            body.put("financial_opened", financialOpened);
            body.put("bids", bidProfiles);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            ResponseEntity<Map> res = restTemplate.postForEntity(
                aiServiceUrl + "/api/v1/smartbid/analyze-bids",
                new HttpEntity<>(body, headers),
                Map.class
            );

            if (res.getStatusCode().is2xxSuccessful() && res.getBody() != null) {
                Map<String, Object> data = res.getBody();
                List<String> findings = toStringList(data.get("evidence_grounded_findings"));
                List<Map<String, Object>> rawItems = (List<Map<String, Object>>) data.getOrDefault("per_bid_insights", List.of());
                List<BidInsightItemDto> items = rawItems.stream().map(m -> new BidInsightItemDto(
                    String.valueOf(m.getOrDefault("bid_id", "")),
                    String.valueOf(m.getOrDefault("bid_number", "")),
                    String.valueOf(m.getOrDefault("contractor_name", "")),
                    String.valueOf(m.getOrDefault("summary", "")),
                    toStringList(m.get("strengths_cited")),
                    toStringList(m.get("gaps_or_warnings_cited")),
                    toStringList(m.get("source_references"))
                )).toList();

                return new AiInsightsReportDto(
                    String.valueOf(data.getOrDefault("source", "infrapulse-smartbid-ai-v1")),
                    String.valueOf(data.getOrDefault("provider_note", "AI-assisted procurement analysis")),
                    Boolean.TRUE.equals(data.get("manual_review_required")),
                    findings,
                    items
                );
            }
        } catch (Exception ex) {
            log.warn("SmartBid AI service fallback engaged for tender {}: {}", tenderNumber, ex.getMessage());
        }

        return deterministicFallbackInsights(tenderNumber, evaluationPolicy, financialOpened, bidProfiles);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> extractBoqFromDocument(String filename, byte[] bytes, String textContent) {
        try {
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            if (textContent != null && !textContent.isBlank()) {
                body.add("text_content", textContent);
            }
            if (bytes != null && bytes.length > 0) {
                ByteArrayResource fileResource = new ByteArrayResource(bytes) {
                    @Override
                    public String getFilename() {
                        return filename != null ? filename : "boq.csv";
                    }
                };
                body.add("file", fileResource);
            }
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            ResponseEntity<Map> res = restTemplate.postForEntity(
                aiServiceUrl + "/api/v1/smartbid/extract-tender-boq",
                new HttpEntity<>(body, headers),
                Map.class
            );
            if (res.getStatusCode().is2xxSuccessful() && res.getBody() != null) {
                return res.getBody();
            }
        } catch (Exception ex) {
            log.warn("SmartBid AI BOQ extraction unavailable ({}): {}", filename, ex.getMessage());
        }
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("extraction_status", "MANUAL_REVIEW_REQUIRED");
        fallback.put("manual_review_required", true);
        fallback.put("extracted_boq_items", List.of());
        fallback.put("warnings", List.of("AI extraction service unavailable; enter or import CSV BOQ manually."));
        return fallback;
    }

    private AiInsightsReportDto deterministicFallbackInsights(
        String tenderNumber,
        String policy,
        boolean financialOpened,
        List<Map<String, Object>> profiles
    ) {
        List<String> findings = new ArrayList<>();
        findings.add("Generated deterministic fallback insights for " + tenderNumber + " (" + policy + ") from verified bid records.");
        if (!financialOpened) {
            findings.add("Financial Envelope remains sealed pending Financial Opening.");
        }
        List<BidInsightItemDto> items = new ArrayList<>();
        for (Map<String, Object> p : profiles) {
            String bidId = String.valueOf(p.get("bid_id"));
            String bidNumber = String.valueOf(p.get("bid_number"));
            String contractor = String.valueOf(p.get("contractor_name"));
            List<String> shortages = toStringList(p.get("resource_shortages"));
            List<String> conflicts = toStringList(p.get("resource_conflicts"));
            List<String> anomalies = toStringList(p.get("anomaly_flags"));

            List<String> strengths = new ArrayList<>();
            if (shortages.isEmpty() && conflicts.isEmpty()) {
                strengths.add("No resource shortages or cross-project conflicts detected.");
            }
            if (Boolean.TRUE.equals(p.get("has_safety_plan")) && Boolean.TRUE.equals(p.get("has_quality_plan"))) {
                strengths.add("Quality and safety plans provided.");
            }
            List<String> gaps = new ArrayList<>();
            shortages.forEach(s -> gaps.add("Resource Shortfall: " + s));
            conflicts.forEach(c -> gaps.add("Conflict: " + c));
            anomalies.forEach(a -> gaps.add("Anomaly: " + a));

            items.add(new BidInsightItemDto(
                bidId,
                bidNumber,
                contractor,
                contractor + " (" + bidNumber + "): " + strengths.size() + " strength indicator(s), " + gaps.size() + " review warning(s).",
                strengths,
                gaps,
                List.of("Bid:" + bidNumber, "DeterministicValidation")
            ));
        }
        return new AiInsightsReportDto(
            "infrapulse-deterministic-fallback",
            "Fallback engine cites strictly persisted DB validation & resource records.",
            profiles.stream().anyMatch(p -> !toStringList(p.get("resource_shortages")).isEmpty() || !toStringList(p.get("anomaly_flags")).isEmpty()),
            findings,
            items
        );
    }

    private List<String> toStringList(Object obj) {
        if (obj instanceof List<?> list) {
            return list.stream().map(String::valueOf).toList();
        }
        return List.of();
    }
}
