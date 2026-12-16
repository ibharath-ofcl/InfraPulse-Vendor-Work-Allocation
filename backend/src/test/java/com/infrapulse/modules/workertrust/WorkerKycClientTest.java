package com.infrapulse.modules.workertrust;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.workertrust.client.WorkerKycClient;
import com.infrapulse.modules.workertrust.dto.PythonKycVerifyResult;
import com.infrapulse.modules.workertrust.enums.KycDocumentCategory;
import com.infrapulse.modules.workertrust.enums.KycStageStatus;
import com.infrapulse.modules.workertrust.enums.LivenessChallengeType;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class WorkerKycClientTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void verifyParsesPythonResponseAndSendsInternalSecretHeader() {
        RestTemplate rt = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(rt).build();

        String jsonResponse = """
            {
              "session_id": "sess-1",
              "worker_id": "wrk-1",
              "worker_code": "INF-WRK-2026-000001",
              "overall_status": "PASSED",
              "model_version": "worker-kyc-cpu-v1.0",
              "policy_version": "WT-KYC-2026-V1",
              "cpu_only_mode": true,
              "processing_duration_ms": 142,
              "temporary_files_retained": false,
              "manual_review_recommended": false,
              "failure_or_review_reasons": [],
              "enhancement": { "status": "PASSED", "backend_used": "OPENCV_CLAHE_SHARPEN" },
              "ocr": {
                "status": "PASSED",
                "backend_used": "EASYOCR",
                "document_type": "PAN",
                "masked_document_reference": "XXXXXX123F",
                "confidence": 0.91
              },
              "face_match": {
                "status": "PASSED",
                "match_tier": "STRONG_MATCH",
                "similarity_score": 0.87,
                "threshold_used": 0.62,
                "weak_threshold_used": 0.48,
                "id_faces_detected": 1,
                "live_faces_detected": 1,
                "model_name": "FaceNet-VGGFace2",
                "model_version": "facenet-pytorch-1.0",
                "model_available": true,
                "raw_embeddings_retained": false
              },
              "liveness": {
                "status": "PASSED",
                "challenge_id": "INF-CHL-123",
                "challenge_type": "BLINK",
                "frames_received": 2,
                "frames_analyzed": 2,
                "liveness_score": 0.81,
                "threshold_used": 0.55,
                "duplicate_frames_detected": false,
                "liveness_method": "CHALLENGE_POSE_BLINK_SEQUENCE"
              }
            }
            """;

        server.expect(requestTo("http://localhost:8000/internal/worker-kyc/verify"))
            .andExpect(method(HttpMethod.POST))
            .andExpect(header("X-Worker-KYC-Secret", "test-secret"))
            .andRespond(withSuccess(jsonResponse, MediaType.APPLICATION_JSON));

        WorkerKycClient client = new WorkerKycClient(objectMapper, rt, true, "http://localhost:8000", "test-secret");
        PythonKycVerifyResult res = client.verify(
            "sess-1",
            "wrk-1",
            "INF-WRK-2026-000001",
            KycDocumentCategory.PAN,
            "INF-CHL-123",
            LivenessChallengeType.BLINK,
            "Ramesh Kumar",
            new WorkerKycClient.ImagePayload("id.jpg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00}),
            List.of(new WorkerKycClient.ImagePayload("f1.jpg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x00}))
        );

        server.verify();
        assertTrue(res.serviceAvailable());
        assertEquals(200, res.httpStatus());
        assertEquals(KycStageStatus.PASSED, res.overallStatus());
        assertEquals("XXXXXX123F", res.maskedDocumentReference());
        assertEquals(0.87, res.faceMatchScore());
        assertEquals(0.81, res.livenessScore());
        assertEquals("OPENCV_CLAHE_SHARPEN", res.enhancementBackend());
        assertFalse(res.rawEmbeddingsRetained());
    }

    @Test
    void serviceUnavailableReturnsControlledManualFallbackWithoutThrowing() {
        RestTemplate rt = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(rt).build();

        server.expect(requestTo("http://localhost:8000/internal/worker-kyc/verify"))
            .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE).body("Model warming up"));

        WorkerKycClient client = new WorkerKycClient(objectMapper, rt, true, "http://localhost:8000", "test-secret");
        PythonKycVerifyResult res = client.verify(
            "sess-2", "wrk-1", "INF-WRK-2026-000001", KycDocumentCategory.GOVT_ID,
            "INF-CHL-999", LivenessChallengeType.TURN_LEFT, null,
            new WorkerKycClient.ImagePayload("id.jpg", new byte[]{1, 2, 3, 4}),
            List.of()
        );

        server.verify();
        assertFalse(res.serviceAvailable());
        assertEquals(503, res.httpStatus());
        assertTrue(res.manualReviewRecommended());
        assertEquals(KycStageStatus.REQUIRES_MANUAL_REVIEW, res.overallStatus());
    }

    @Test
    void disabledClientShortCircuitsToManualFallback() {
        WorkerKycClient client = new WorkerKycClient(objectMapper, new RestTemplate(), false, "http://localhost:8000", "test-secret");
        PythonKycVerifyResult res = client.verify(
            "sess-3", "wrk-1", "INF-WRK-2026-000001", KycDocumentCategory.GOVT_ID,
            "INF-CHL-999", LivenessChallengeType.LOOK_CENTER, null,
            new WorkerKycClient.ImagePayload("id.jpg", new byte[]{1, 2, 3}),
            List.of()
        );

        assertFalse(res.serviceAvailable());
        assertEquals(503, res.httpStatus());
        assertTrue(res.manualReviewRecommended());
    }
}
