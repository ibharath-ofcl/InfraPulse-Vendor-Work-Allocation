package com.infrapulse.modules.nanostudio;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.nanostudio.service.NanoStudioService;
import com.infrapulse.modules.nanostudio.service.NanoStudioService.NanoStudioGenerateRequest;
import com.infrapulse.modules.nanostudio.service.NanoStudioService.NanoStudioGenerateResult;
import com.infrapulse.modules.nanostudio.service.NanoStudioService.NanoStudioStatus;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class NanoStudioServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void returnsUnconfiguredStatusWhenNoKeySet() {
        NanoStudioService service = new NanoStudioService(objectMapper, "");
        NanoStudioStatus status = service.getStatus();

        assertThat(status.liveGeminiKeyConfigured()).isFalse();
        assertThat(status.defaultModel()).isEqualTo("gemini-2.5-flash-image");
        assertThat(status.supportedModels()).contains("gemini-2.5-flash-image", "gemini-3-pro-image-preview");
    }

    @Test
    void rejectsEmptyPrompt() {
        NanoStudioService service = new NanoStudioService(objectMapper, "");
        NanoStudioGenerateRequest req = new NanoStudioGenerateRequest(
            "   ",
            "gemini-2.5-flash-image",
            "16:9",
            "REMEDIATION",
            "PRJ-CHE-101",
            "TRENCHING",
            null,
            null,
            null
        );

        assertThatThrownBy(() -> service.generateVisual(req))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("visual prompt is required");
    }

    @Test
    void fallsBackToCuratedEngineeringAssetDeterministically() {
        NanoStudioService service = new NanoStudioService(objectMapper, "");
        NanoStudioGenerateRequest req = new NanoStudioGenerateRequest(
            "Show compliant arterial road resurfacing asphalt patch",
            "invalid-model-name",
            "16:9",
            "BLUEPRINT",
            "PRJ-BLR-101",
            "ROAD_RESURFACING",
            null,
            null,
            null
        );

        NanoStudioGenerateResult result = service.generateVisual(req);
        assertThat(result.liveGenerated()).isFalse();
        assertThat(result.mode()).isEqualTo("CURATED_STUDIO_ASSET");
        assertThat(result.modelUsed()).isEqualTo("gemini-2.5-flash-image");
        assertThat(result.presetKey()).isEqualTo("ROAD_COMPLIANT");
        assertThat(result.promptUsed()).contains("PRJ-BLR-101").contains("ROAD RESURFACING");
    }
}
