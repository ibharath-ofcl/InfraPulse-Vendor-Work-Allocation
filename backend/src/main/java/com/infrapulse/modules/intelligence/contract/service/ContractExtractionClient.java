package com.infrapulse.modules.intelligence.contract.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;

@Component
public class ContractExtractionClient {

    private static final Logger log = LoggerFactory.getLogger(ContractExtractionClient.class);

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final String aiServiceUrl;

    public ContractExtractionClient(
            ObjectMapper objectMapper,
            @Value("${ai.service.url:http://localhost:8000}") String aiServiceUrl,
            @Value("${ai.service.connect-timeout-ms:5000}") int connectTimeout,
            @Value("${ai.service.read-timeout-ms:30000}") int readTimeout) {
        this.objectMapper = objectMapper;
        this.aiServiceUrl = aiServiceUrl.replaceAll("/+$", "");

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeout);
        factory.setReadTimeout(readTimeout);
        this.restTemplate = new RestTemplate(factory);
        com.infrapulse.observability.CorrelationIdPropagationInterceptor.attach(this.restTemplate);
    }

    public static class RawExtractedRequirement {
        public String workPackage;
        public String title;
        public String description;
        public String category;
        public String acceptanceCriteria;
        public String measurementUnit;
        public String requiredValue;
        public String permittedTolerance;
        public boolean mandatory = true;
        public boolean requiresHumanInspection = true;
        public boolean requiresPhysicalMeasurement = false;
        public String verificationMethod;
    }

    public static class ExtractionClientResult {
        public String status;
        public String detectedContractType;
        public int totalExtracted;
        public String previewText;
        public String extractionMethod;
        public boolean manualReviewRequired;
        public List<String> warnings = new ArrayList<>();
        public List<RawExtractedRequirement> requirements = new ArrayList<>();
    }

    public ExtractionClientResult extractRequirements(byte[] documentBytes, String fileName, String textFallback) {
        String targetUrl = aiServiceUrl + "/api/v1/intelligence/extract-contract-requirements";
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            if (documentBytes != null && documentBytes.length > 0) {
                body.add("file", new ByteArrayResource(documentBytes) {
                    @Override
                    public String getFilename() {
                        return fileName != null ? fileName : "contract.pdf";
                    }
                });
            } else if (textFallback != null) {
                body.add("text_content", textFallback);
            }

            HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);
            ResponseEntity<String> response = restTemplate.postForEntity(targetUrl, requestEntity, String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                JsonNode root = objectMapper.readTree(response.getBody());
                ExtractionClientResult result = new ExtractionClientResult();
                result.status = root.path("status").asText("SUCCESS");
                result.detectedContractType = root.path("detected_contract_type").asText("CIVIL_INFRASTRUCTURE");
                result.totalExtracted = root.path("total_requirements_extracted").asInt(0);
                result.previewText = root.path("extracted_text_preview").asText("");
                result.extractionMethod = root.path("extraction_method").asText("PLAIN_TEXT");
                result.manualReviewRequired = root.path("manual_review_required").asBoolean(false);
                JsonNode warningsNode = root.path("warnings");
                if (warningsNode.isArray()) {
                    warningsNode.forEach(w -> result.warnings.add(w.asText()));
                }

                JsonNode reqs = root.path("requirements");
                if (reqs.isArray()) {
                    for (JsonNode n : reqs) {
                        RawExtractedRequirement r = new RawExtractedRequirement();
                        r.workPackage = n.path("work_package").asText("General Civil");
                        r.title = n.path("title").asText("Standard Contract Specification");
                        r.description = n.path("description").asText("");
                        r.category = n.path("category").asText("SPECIFICATION");
                        r.acceptanceCriteria = n.path("acceptance_criteria").asText("");
                        r.measurementUnit = n.path("measurement_unit").asText(null);
                        r.requiredValue = n.path("required_value").asText(null);
                        r.permittedTolerance = n.path("permitted_tolerance").asText(null);
                        r.mandatory = n.path("mandatory").asBoolean(true);
                        r.requiresHumanInspection = n.path("requires_human_inspection").asBoolean(true);
                        r.requiresPhysicalMeasurement = n.path("requires_physical_measurement").asBoolean(false);
                        r.verificationMethod = n.path("verification_method").asText("PHOTO_EVIDENCE");
                        result.requirements.add(r);
                    }
                }
                return result;
            }
        } catch (Exception e) {
            log.warn("AI service document extraction call failed or timed out: {}. Routing document {} to manual review.", e.getMessage(), fileName);
        }

        // Honest fail-closed manual review response when AI service is unreachable or errored
        return manualReviewFallback(textFallback, fileName);
    }

    private ExtractionClientResult manualReviewFallback(String text, String fileName) {
        ExtractionClientResult fallback = new ExtractionClientResult();
        fallback.status = "MANUAL_REVIEW_REQUIRED";
        fallback.detectedContractType = "UNVERIFIED_OFFLINE_FALLBACK";
        fallback.extractionMethod = "AI_SERVICE_UNAVAILABLE";
        fallback.manualReviewRequired = true;
        fallback.previewText = (text != null && !text.isBlank())
                ? text.substring(0, Math.min(200, text.length()))
                : ("Uploaded file (" + (fileName != null ? fileName : "document") + ") pending manual requirement review.");
        fallback.warnings.add("AI document extraction service unavailable or timed out; no requirements auto-generated. Review document manually.");
        fallback.totalExtracted = 0;
        return fallback;
    }
}

