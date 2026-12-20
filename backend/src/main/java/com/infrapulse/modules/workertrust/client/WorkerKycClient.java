package com.infrapulse.modules.workertrust.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.workertrust.dto.PythonKycHealthDto;
import com.infrapulse.modules.workertrust.dto.PythonKycVerifyResult;
import com.infrapulse.modules.workertrust.enums.KycDocumentCategory;
import com.infrapulse.modules.workertrust.enums.KycStageStatus;
import com.infrapulse.modules.workertrust.enums.LivenessChallengeType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;

@Component
public class WorkerKycClient {

    private static final Logger log = LoggerFactory.getLogger(WorkerKycClient.class);

    public record ImagePayload(String filename, byte[] bytes) {}

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;
    private final boolean enabled;
    private final String serviceUrl;
    private final String serviceSecret;

    @Autowired
    public WorkerKycClient(
        ObjectMapper objectMapper,
        @Value("${worker-kyc.enabled:true}") boolean enabled,
        @Value("${worker-kyc.service-url:http://localhost:8001}") String serviceUrl,
        @Value("${worker-kyc.service-secret:}") String serviceSecret,
        @Value("${worker-kyc.processing-timeout-seconds:60}") int timeoutSeconds,
        Environment environment
    ) {
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.serviceUrl = serviceUrl != null ? serviceUrl.replaceAll("/+$", "") : "http://localhost:8001";
        this.serviceSecret = serviceSecret != null ? serviceSecret.trim() : "";

        boolean strictProfile = environment != null && environment.acceptsProfiles(Profiles.of("prod", "staging"));
        if (this.enabled && strictProfile && this.serviceSecret.isBlank()) {
            throw new IllegalStateException(
                "WORKER_KYC_SERVICE_SECRET must be configured in prod/staging profiles when worker-kyc is enabled."
            );
        }

        int timeoutMs = Math.max(2000, timeoutSeconds * 1000);
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Math.min(5000, timeoutMs));
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
        com.infrapulse.observability.CorrelationIdPropagationInterceptor.attach(this.restTemplate);
    }

    public WorkerKycClient(
        ObjectMapper objectMapper,
        RestTemplate restTemplate,
        boolean enabled,
        String serviceUrl,
        String serviceSecret
    ) {
        this.objectMapper = objectMapper;
        this.restTemplate = restTemplate;
        this.enabled = enabled;
        this.serviceUrl = serviceUrl != null ? serviceUrl.replaceAll("/+$", "") : "http://localhost:8001";
        this.serviceSecret = serviceSecret != null ? serviceSecret : "";
    }

    public RestTemplate getRestTemplate() {
        return restTemplate;
    }

    public PythonKycHealthDto checkHealth() {
        if (!enabled) {
            return new PythonKycHealthDto(
                false, "DISABLED", "infrapulse-worker-kyc", "disabled",
                false, true, false, "NONE", false, "NONE", false, "NONE", false,
                "Worker KYC engine disabled by configuration"
            );
        }
        String url = serviceUrl + "/internal/worker-kyc/health";
        try {
            ResponseEntity<String> response = restTemplate.getForEntity(url, String.class);
            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
                return unavailableHealth("HTTP " + response.getStatusCode().value());
            }
            JsonNode root = objectMapper.readTree(response.getBody());
            return new PythonKycHealthDto(
                true,
                root.path("status").asText("UP"),
                root.path("service").asText("infrapulse-worker-kyc"),
                root.path("version").asText("unknown"),
                root.path("enabled").asBoolean(true),
                root.path("cpu_only").asBoolean(true),
                root.path("esrgan_enabled").asBoolean(false),
                root.path("ocr_backend").asText("UNKNOWN"),
                root.path("ocr_ready").asBoolean(false),
                root.path("face_backend").asText("UNKNOWN"),
                root.path("face_ready").asBoolean(false),
                root.path("liveness_backend").asText("UNKNOWN"),
                root.path("liveness_ready").asBoolean(false),
                "Healthy"
            );
        } catch (Exception ex) {
            return unavailableHealth(ex.getMessage());
        }
    }

    public PythonKycVerifyResult verify(
        String sessionId,
        String workerId,
        String workerCode,
        KycDocumentCategory documentType,
        String challengeId,
        LivenessChallengeType challengeType,
        String expectedWorkerName,
        ImagePayload idImage,
        List<ImagePayload> selfieFrames
    ) {
        if (!enabled) {
            return PythonKycVerifyResult.serviceUnavailable(
                "Automated Video KYC integration is disabled by policy; manual verification fallback required.",
                HttpStatus.SERVICE_UNAVAILABLE.value()
            );
        }

        String targetUrl = serviceUrl + "/internal/worker-kyc/verify";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        headers.set("X-Worker-KYC-Secret", serviceSecret);

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("session_id", sessionId);
        body.add("worker_id", workerId);
        body.add("worker_code", workerCode);
        body.add("document_type", (documentType != null ? documentType : KycDocumentCategory.GOVT_ID).name());
        body.add("challenge_id", challengeId);
        body.add("challenge_type", (challengeType != null ? challengeType : LivenessChallengeType.LOOK_CENTER).name());
        if (expectedWorkerName != null && !expectedWorkerName.isBlank()) {
            body.add("expected_worker_name", expectedWorkerName.trim());
        }

        body.add("id_image", toByteArrayResource(idImage.bytes(), idImage.filename(), "id_image.jpg"));
        for (int i = 0; i < selfieFrames.size(); i++) {
            ImagePayload frame = selfieFrames.get(i);
            body.add("selfie_frames", toByteArrayResource(frame.bytes(), frame.filename(), "frame_" + i + ".jpg"));
        }

        HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);
        long startMs = System.currentTimeMillis();

        try {
            ResponseEntity<String> response = restTemplate.postForEntity(targetUrl, requestEntity, String.class);
            if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
                return PythonKycVerifyResult.serviceUnavailable(
                    "Worker KYC service returned non-2xx status: " + response.getStatusCode().value(),
                    response.getStatusCode().value()
                );
            }
            return parseVerifyResponse(response.getBody(), response.getStatusCode().value(), System.currentTimeMillis() - startMs);
        } catch (HttpStatusCodeException ex) {
            int code = ex.getStatusCode().value();
            log.warn("Worker KYC engine HTTP error status={} session={}", code, sessionId);
            return PythonKycVerifyResult.serviceUnavailable(
                "Automated Video KYC engine returned HTTP " + code + "; supervisor manual verification fallback available.",
                code
            );
        } catch (ResourceAccessException ex) {
            log.warn("Worker KYC engine unreachable session={} reason={}", sessionId, ex.getMessage());
            return PythonKycVerifyResult.serviceUnavailable(
                "Automated Video KYC engine unreachable or timed out; supervisor manual verification fallback available.",
                HttpStatus.SERVICE_UNAVAILABLE.value()
            );
        } catch (Exception ex) {
            log.warn("Worker KYC response parsing error session={} reason={}", sessionId, ex.getMessage());
            return PythonKycVerifyResult.serviceUnavailable(
                "Unable to parse automated Video KYC engine response; manual review required.",
                HttpStatus.BAD_GATEWAY.value()
            );
        }
    }

    private PythonKycVerifyResult parseVerifyResponse(String json, int httpStatus, long fallbackDurationMs) throws Exception {
        JsonNode root = objectMapper.readTree(json);
        KycStageStatus overallStatus = parseStageStatus(root.path("overall_status").asText("REQUIRES_MANUAL_REVIEW"));
        String modelVersion = root.path("model_version").asText("worker-kyc-cpu-v1");
        String policyVersion = root.path("policy_version").asText("WT-KYC-2026-V1");
        boolean cpuOnlyMode = root.path("cpu_only_mode").asBoolean(true);
        long durationMs = root.path("processing_duration_ms").asLong(fallbackDurationMs);
        boolean manualReviewRec = root.path("manual_review_recommended").asBoolean(false);

        List<String> reasons = new ArrayList<>();
        JsonNode reasonsNode = root.path("failure_or_review_reasons");
        if (reasonsNode.isArray()) {
            for (JsonNode r : reasonsNode) {
                if (r.isTextual() && !r.asText().isBlank()) {
                    reasons.add(r.asText());
                }
            }
        }

        JsonNode enhancement = root.path("enhancement");
        String enhancementBackend = enhancement.path("backend_used").asText("OPENCV_BICUBIC");

        JsonNode ocr = root.path("ocr");
        KycStageStatus ocrStatus = parseStageStatus(ocr.path("status").asText("REQUIRES_MANUAL_REVIEW"));
        String maskedDocRef = textOrNull(ocr.path("masked_document_reference"));
        Double ocrConfidence = doubleOrNull(ocr.path("confidence"));

        JsonNode faceMatch = root.path("face_match");
        KycStageStatus faceMatchStatus = parseStageStatus(faceMatch.path("status").asText("REQUIRES_MANUAL_REVIEW"));
        String faceMatchTier = faceMatch.path("match_tier").asText("UNABLE_TO_DETERMINE");
        Double faceMatchScore = doubleOrNull(faceMatch.path("similarity_score"));
        boolean rawEmbeddingsRetained = faceMatch.path("raw_embeddings_retained").asBoolean(false);

        JsonNode liveness = root.path("liveness");
        KycStageStatus livenessStatus = parseStageStatus(liveness.path("status").asText("REQUIRES_MANUAL_REVIEW"));
        Double livenessScore = doubleOrNull(liveness.path("liveness_score"));
        String livenessMethod = liveness.path("liveness_method").asText("CHALLENGE_FRAME_SEQUENCE");
        boolean duplicateFrames = liveness.path("duplicate_frames_detected").asBoolean(false);

        return new PythonKycVerifyResult(
            true,
            httpStatus,
            null,
            overallStatus,
            modelVersion,
            policyVersion,
            cpuOnlyMode,
            durationMs,
            manualReviewRec,
            reasons,
            enhancementBackend,
            ocrStatus,
            maskedDocRef,
            ocrConfidence,
            faceMatchStatus,
            faceMatchTier,
            faceMatchScore,
            rawEmbeddingsRetained,
            livenessStatus,
            livenessScore,
            livenessMethod,
            duplicateFrames
        );
    }

    private ByteArrayResource toByteArrayResource(byte[] bytes, String filename, String defaultName) {
        String effectiveName = (filename != null && !filename.isBlank()) ? filename : defaultName;
        return new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return effectiveName;
            }
        };
    }

    private KycStageStatus parseStageStatus(String raw) {
        if (raw == null || raw.isBlank()) {
            return KycStageStatus.REQUIRES_MANUAL_REVIEW;
        }
        try {
            return KycStageStatus.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            return KycStageStatus.REQUIRES_MANUAL_REVIEW;
        }
    }

    private Double doubleOrNull(JsonNode node) {
        return (node != null && node.isNumber()) ? node.asDouble() : null;
    }

    private String textOrNull(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }
        String text = node.asText();
        return text.isBlank() ? null : text;
    }

    private PythonKycHealthDto unavailableHealth(String errorMessage) {
        return new PythonKycHealthDto(
            false, "UNAVAILABLE", "infrapulse-worker-kyc", "unavailable",
            enabled, true, false, "UNAVAILABLE", false, "UNAVAILABLE", false, "UNAVAILABLE", false,
            errorMessage != null ? errorMessage : "Worker KYC service unreachable"
        );
    }
}
