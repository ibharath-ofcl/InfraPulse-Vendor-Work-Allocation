package com.infrapulse.modules.nanostudio.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * Coordinates Google Gemini "Nano Banana" image synthesis & remediation requests.
 * Calls the Gemini API natively when GEMINI_API_KEY (or a session key override)
 * is available, and falls back deterministically to curated engineering presets otherwise.
 */
@Service
public class NanoStudioService {

    private static final String DEFAULT_MODEL = "gemini-2.5-flash-image";
    private static final Set<String> ALLOWED_MODELS = Set.of(
        "gemini-2.5-flash-image",
        "gemini-3-pro-image-preview",
        "gemini-2.0-flash-preview-image-generation"
    );

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String configuredApiKey;

    public NanoStudioService(
        ObjectMapper objectMapper,
        @Value("${GEMINI_API_KEY:}") String configuredApiKey
    ) {
        this.objectMapper = objectMapper;
        this.configuredApiKey = configuredApiKey != null ? configuredApiKey.trim() : "";
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .build();
    }

    public record NanoStudioStatus(
        boolean liveGeminiKeyConfigured,
        String defaultModel,
        List<String> supportedModels,
        String capabilitySummary
    ) {}

    public record NanoStudioGenerateRequest(
        String prompt,
        String model,
        String aspectRatio,
        String studioMode,
        String projectCode,
        String workType,
        String sourceImageBase64,
        String sourceMimeType,
        String apiKeyOverride
    ) {}

    public record NanoStudioGenerateResult(
        String mode,
        String modelUsed,
        String promptUsed,
        String presetKey,
        String imageDataUrl,
        String summary,
        boolean liveGenerated
    ) {}

    public NanoStudioStatus getStatus() {
        return new NanoStudioStatus(
            !configuredApiKey.isEmpty(),
            DEFAULT_MODEL,
            List.of("gemini-2.5-flash-image", "gemini-3-pro-image-preview"),
            "Text-to-blueprint synthesis, localized site remediation editing, and layered engineering visualization"
        );
    }

    public NanoStudioGenerateResult generateVisual(NanoStudioGenerateRequest req) {
        if (req.prompt() == null || req.prompt().trim().isEmpty()) {
            throw new IllegalArgumentException("A visual prompt is required for Nano Banana generation.");
        }

        String resolvedModel = ALLOWED_MODELS.contains(req.model()) ? req.model() : DEFAULT_MODEL;
        String safePrompt = req.prompt().trim();
        String enrichedPrompt = buildInfrastructurePrompt(safePrompt, req.projectCode(), req.workType(), req.studioMode(), req.aspectRatio());
        String effectiveKey = (req.apiKeyOverride() != null && !req.apiKeyOverride().trim().isEmpty())
            ? req.apiKeyOverride().trim()
            : configuredApiKey;

        String presetKey = inferPresetKey(safePrompt, req.workType(), req.studioMode());

        if (effectiveKey.isEmpty()) {
            return new NanoStudioGenerateResult(
                "CURATED_STUDIO_ASSET",
                resolvedModel,
                enrichedPrompt,
                presetKey,
                null,
                "Generated specification preview using curated Nano Banana engineering pack (" + presetKey + "). Provide GEMINI_API_KEY for live multimodal image synthesis.",
                false
            );
        }

        try {
            Map<String, Object> payload = buildGeminiPayload(enrichedPrompt, req.sourceImageBase64(), req.sourceMimeType());
            String jsonBody = objectMapper.writeValueAsString(payload);
            String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + resolvedModel + ":generateContent";

            HttpRequest httpReq = HttpRequest.newBuilder()
                .uri(URI.create(endpoint))
                .timeout(Duration.ofSeconds(45))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", effectiveKey)
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                .build();

            HttpResponse<String> response = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("Gemini API returned HTTP " + response.statusCode() + ": " + extractApiError(response.body()));
            }

            return parseGeminiResponse(response.body(), resolvedModel, enrichedPrompt, presetKey);
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Nano Banana live request failed: " + e.getMessage(), e);
        }
    }

    private Map<String, Object> buildGeminiPayload(String prompt, String sourceBase64, String sourceMimeType) {
        List<Map<String, Object>> parts = new ArrayList<>();
        if (sourceBase64 != null && !sourceBase64.isBlank()) {
            String cleanBase64 = sourceBase64.contains(",") ? sourceBase64.substring(sourceBase64.indexOf(',') + 1) : sourceBase64;
            String mime = (sourceMimeType != null && !sourceMimeType.isBlank()) ? sourceMimeType : "image/jpeg";
            parts.add(Map.of(
                "inlineData", Map.of(
                    "mimeType", mime,
                    "data", cleanBase64
                )
            ));
        }
        parts.add(Map.of("text", prompt));

        Map<String, Object> generationConfig = Map.of(
            "responseModalities", List.of("TEXT", "IMAGE")
        );

        return Map.of(
            "contents", List.of(Map.of("parts", parts)),
            "generationConfig", generationConfig
        );
    }

    private NanoStudioGenerateResult parseGeminiResponse(
        String rawBody,
        String modelUsed,
        String promptUsed,
        String presetKey
    ) throws Exception {
        JsonNode root = objectMapper.readTree(rawBody);
        JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
        String imageDataUrl = null;
        StringBuilder summary = new StringBuilder();

        if (parts.isArray()) {
            for (JsonNode part : parts) {
                if (part.has("inlineData")) {
                    String data = part.path("inlineData").path("data").asText("");
                    String mime = part.path("inlineData").path("mimeType").asText("image/png");
                    if (!data.isEmpty() && imageDataUrl == null) {
                        imageDataUrl = "data:" + mime + ";base64," + data;
                    }
                } else if (part.has("text")) {
                    summary.append(part.path("text").asText("")).append(" ");
                }
            }
        }

        if (imageDataUrl == null) {
            throw new IllegalStateException("Gemini Nano Banana responded without an inline image artifact.");
        }

        String finalSummary = summary.toString().trim();
        if (finalSummary.isEmpty()) {
            finalSummary = "Live visual synthesized via Google Gemini (" + modelUsed + ").";
        }

        return new NanoStudioGenerateResult(
            "LIVE_NANO_BANANA",
            modelUsed,
            promptUsed,
            presetKey,
            imageDataUrl,
            finalSummary,
            true
        );
    }

    private String extractApiError(String body) {
        try {
            JsonNode err = objectMapper.readTree(body).path("error").path("message");
            if (!err.isMissingNode() && !err.asText().isBlank()) {
                return err.asText();
            }
        } catch (Exception ignored) {
        }
        return "Request rejected by upstream Gemini endpoint.";
    }

    private String buildInfrastructurePrompt(
        String userPrompt,
        String projectCode,
        String workType,
        String studioMode,
        String aspectRatio
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append(userPrompt);
        if (projectCode != null && !projectCode.isBlank()) {
            sb.append(" | Project corridor: ").append(projectCode.trim());
        }
        if (workType != null && !workType.isBlank()) {
            sb.append(" | Activity: ").append(workType.trim().replace("_", " "));
        }
        if (studioMode != null && !studioMode.isBlank()) {
            sb.append(" | Mode: ").append(studioMode.trim());
        }
        if (aspectRatio != null && !aspectRatio.isBlank()) {
            sb.append(" | Framing aspect ratio: ").append(aspectRatio.trim());
        }
        sb.append(" | Style: high-clarity municipal engineering visual, crisp technical detail, daylight accuracy.");
        return sb.toString();
    }

    private String inferPresetKey(String prompt, String workType, String studioMode) {
        String combined = (prompt + " " + Objects.toString(workType, "") + " " + Objects.toString(studioMode, "")).toLowerCase();
        if (combined.contains("road") || combined.contains("asphalt") || combined.contains("resurfacing") || combined.contains("paving")) {
            return "ROAD_COMPLIANT";
        }
        if (combined.contains("blueprint") || combined.contains("cutaway") || combined.contains("corridor") || combined.contains("isometric")) {
            return "CORRIDOR_BLUEPRINT";
        }
        if (combined.contains("before") || combined.contains("defect") || combined.contains("violation")) {
            return "TRENCH_BEFORE";
        }
        return "TRENCH_COMPLIANT";
    }
}
