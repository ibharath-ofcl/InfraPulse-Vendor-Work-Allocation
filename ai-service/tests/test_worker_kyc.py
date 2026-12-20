import io
import os
import tempfile
import time
from typing import List, Optional
import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.main import app as unified_app
from app.worker_kyc.config import clear_settings_cache, get_worker_kyc_settings
from app.worker_kyc.main import create_worker_kyc_app
from app.worker_kyc.schemas.responses import FaceMatchTier, StageStatus
from app.worker_kyc.services.face import DetectedFaceRegion
from app.worker_kyc.services.liveness import FramePoseObservation
from app.worker_kyc.utils.privacy import (
    mask_document_reference,
    mask_name_summary,
    scrub_sensitive_text,
)


def _encode_png_bytes(width: int = 420, height: int = 300, seed: int = 1, blur: bool = False) -> bytes:
    rng = np.random.default_rng(seed)
    img = rng.integers(55, 200, size=(height, width, 3), dtype=np.uint8)
    # Draw distinct sharp geometric features so Laplacian variance and L1 diversity stay realistic
    cv2.rectangle(img, (20, 20), (width - 20, height - 20), (220, 220, 220), 3)
    cv2.circle(img, (width // 2 + (seed % 9) * 3, height // 2), 42, (35, 110, 210), -1)
    cv2.putText(img, f"FRAME-{seed}", (40, height - 40), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
    if blur:
        img = cv2.GaussianBlur(img, (21, 21), 8)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


class _FakeFaceDetector:
    def __init__(self, id_count: int = 1, live_count: int = 1):
        self.id_count = id_count
        self.live_count = live_count
        self.calls = 0

    def detect(self, image_bgr: np.ndarray) -> List[DetectedFaceRegion]:
        self.calls += 1
        # First call in verify_face_match is ID image, second is live image
        count = self.id_count if self.calls % 2 == 1 else self.live_count
        crop = np.full((160, 160, 3), 120 if self.calls % 2 == 1 else 130, dtype=np.uint8)
        return [
            DetectedFaceRegion((10 + i * 50, 10, 80, 80), 0.98, crop)
            for i in range(count)
        ]


class _FakeRecognizer:
    def __init__(self, same_person: bool = True, similarity_mode: str = "STRONG"):
        self.same_person = same_person
        self.similarity_mode = similarity_mode
        self.calls = 0

    def embed(self, crop_bgr: np.ndarray) -> np.ndarray:
        self.calls += 1
        base = np.array([1.0, 0.25, 0.1, 0.05], dtype=np.float32)
        if self.calls % 2 == 1:
            return base
        if self.similarity_mode == "STRONG" and self.same_person:
            return np.array([0.99, 0.26, 0.11, 0.05], dtype=np.float32)
        if self.similarity_mode == "WEAK":
            return np.array([-0.15, 1.0, 0.0, 0.0], dtype=np.float32)
        return np.array([-1.0, -0.25, -0.1, -0.05], dtype=np.float32)


class _FakeOcrReader:
    def __init__(self, detections):
        self._detections = detections

    def readtext(self, image, detail=1):
        return self._detections


class _FakePoseObserver:
    def __init__(self, sequence: List[Optional[FramePoseObservation]]):
        self.sequence = sequence
        self.idx = 0

    def observe(self, frame_bgr: np.ndarray) -> Optional[FramePoseObservation]:
        item = self.sequence[self.idx % len(self.sequence)]
        self.idx += 1
        return item


def _build_multipart_payload(
    *,
    num_frames: int = 3,
    duplicate_frames: bool = False,
    blur_id: bool = False,
    doc_type: str = "PAN",
    challenge_type: str = "BLINK",
):
    id_bytes = _encode_png_bytes(520, 340, seed=10, blur=blur_id)
    frames = []
    for idx in range(num_frames):
        seed = 20 if duplicate_frames else 20 + idx * 4
        frame_bytes = _encode_png_bytes(420, 320, seed=seed)
        frames.append(("selfie_frames", (f"frame_{idx}.png", io.BytesIO(frame_bytes), "image/png")))
    files = [("id_image", ("id_card.png", io.BytesIO(id_bytes), "image/png"))] + frames
    data = {
        "session_id": "KYC-SESS-TEST-001",
        "worker_id": "wrk-001",
        "worker_code": "INF-WRK-2026-100001",
        "document_type": doc_type,
        "challenge_id": "CHAL-001",
        "challenge_type": challenge_type,
    }
    return data, files


def test_standalone_health_and_readiness(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_ENABLED", "true")
    monkeypatch.setenv("WORKER_KYC_CPU_ONLY", "true")
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    clear_settings_cache()

    app = create_worker_kyc_app()
    with TestClient(app) as client:
        res_health = client.get("/health")
        assert res_health.status_code == 200
        h = res_health.json()
        assert h["status"] == "UP"
        assert h["cpu_only"] is True
        assert h["temp_retention_seconds"] == 0

        res_ready = client.get("/ready")
        assert res_ready.status_code == 200
        assert res_ready.json()["ready"] is True


def test_mounted_router_and_secret_authentication(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_SERVICE_SECRET", "unit-test-secret-xyz")
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "true")
    clear_settings_cache()

    data, files = _build_multipart_payload()
    with TestClient(unified_app) as client:
        # Unauthorized request without secret header must be rejected
        res_unauth = client.post("/internal/worker-kyc/verify", data=data, files=files)
        assert res_unauth.status_code == 401

        # Authorized internal request succeeds cleanly
        data2, files2 = _build_multipart_payload()
        res_ok = client.post(
            "/internal/worker-kyc/verify",
            data=data2,
            files=files2,
            headers={"X-Worker-KYC-Secret": "unit-test-secret-xyz"},
        )
        assert res_ok.status_code == 200
        body = res_ok.json()
        assert body["worker_code"] == "INF-WRK-2026-100001"
        assert body["overall_status"] == StageStatus.REQUIRES_MANUAL_REVIEW.value  # models unavailable fail closed


def test_privacy_masking_helpers():
    assert mask_document_reference("1234 5678 9012", "AADHAAR_OFFLINE") == "XXXX-XXXX-9012"
    assert mask_document_reference("ABCDE1234F", "PAN") == "XX***234F"
    assert mask_name_summary("Ramesh Kumar") == "R***** K****"
    scrubbed = scrub_sensitive_text("Aadhaar 1234 5678 9012 and PAN ABCDE1234F detected")
    assert "5678" not in scrubbed
    assert "ABCDE" not in scrubbed
    assert "9012" in scrubbed


def test_invalid_id_image_rejected(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    clear_settings_cache()
    app = create_worker_kyc_app()

    with TestClient(app) as client:
        small_bytes = _encode_png_bytes(100, 100, seed=1)
        data = {
            "session_id": "S-SMALL",
            "worker_id": "w1",
            "worker_code": "INF-WRK-2026-1",
            "document_type": "PAN",
            "challenge_id": "c1",
            "challenge_type": "LOOK_CENTER",
        }
        frame_bytes = _encode_png_bytes(320, 240, seed=2)
        res = client.post(
            "/internal/worker-kyc/verify",
            data=data,
            files=[
                ("id_image", ("tiny.png", io.BytesIO(small_bytes), "image/png")),
                ("selfie_frames", ("f1.png", io.BytesIO(frame_bytes), "image/png")),
            ],
        )
        assert res.status_code == 400
        assert "below required minimum" in res.json()["detail"]

        # Spoofed MIME / non-image bytes rejected cleanly
        res_bad = client.post(
            "/internal/worker-kyc/verify",
            data=data,
            files=[
                ("id_image", ("exploit.png", io.BytesIO(b"%PDF-1.7 bogus"), "image/png")),
                ("selfie_frames", ("f1.png", io.BytesIO(frame_bytes), "image/png")),
            ],
        )
        assert res_bad.status_code == 400
        assert "signature" in res_bad.json()["detail"].lower()


def test_end_to_end_pipeline_passes_and_masks_pii(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    monkeypatch.setenv("WORKER_KYC_ENABLE_ESRGAN", "false")
    clear_settings_cache()
    app = create_worker_kyc_app()

    with TestClient(app) as client:
        orch = app.state.worker_kyc_orchestrator
        orch.ocr_service.inject_reader_for_testing(
            _FakeOcrReader([
                (None, "INCOME TAX DEPARTMENT", 0.95),
                (None, "Name", 0.92),
                (None, "Suresh Verma", 0.91),
                (None, "ABCDE1234F", 0.96),
            ])
        )
        orch.face_service.inject_engines_for_testing(
            _FakeFaceDetector(1, 1), _FakeRecognizer(same_person=True, similarity_mode="STRONG")
        )
        orch.liveness_service.inject_pose_observer_for_testing(
            _FakePoseObserver([
                FramePoseObservation(ear_avg=0.29, yaw_deg=1.0, pitch_deg=0.5, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.14, yaw_deg=2.0, pitch_deg=1.0, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.31, yaw_deg=-2.0, pitch_deg=0.0, roll_deg=0.0),
            ])
        )

        data, files = _build_multipart_payload(doc_type="PAN", challenge_type="BLINK")
        res = client.post("/internal/worker-kyc/verify", data=data, files=files)
        assert res.status_code == 200
        body = res.json()

        assert body["overall_status"] == "PASSED"
        assert body["ocr"]["status"] == "PASSED"
        assert body["ocr"]["masked_document_reference"] == "XX***234F"
        assert "ABCDE" not in str(body)
        assert body["ocr"]["government_db_verified"] is False
        assert body["face_match"]["match_tier"] == FaceMatchTier.STRONG_MATCH.value
        assert body["face_match"]["raw_embeddings_retained"] is False
        assert body["liveness"]["status"] == "PASSED"
        assert body["liveness"]["blink_detected"] is True
        assert body["temporary_files_retained"] is False


def test_face_mismatch_missing_and_multiple_faces(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    clear_settings_cache()
    app = create_worker_kyc_app()

    with TestClient(app) as client:
        orch = app.state.worker_kyc_orchestrator
        orch.ocr_service.inject_reader_for_testing(_FakeOcrReader([(None, "1234 5678 9012", 0.94)]))
        orch.liveness_service.inject_pose_observer_for_testing(
            _FakePoseObserver([
                FramePoseObservation(ear_avg=0.3, yaw_deg=0.0, pitch_deg=0.0, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.3, yaw_deg=-15.0, pitch_deg=1.0, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.3, yaw_deg=-18.0, pitch_deg=0.5, roll_deg=0.0),
            ])
        )

        # 1. Face mismatch
        orch.face_service.inject_engines_for_testing(
            _FakeFaceDetector(1, 1), _FakeRecognizer(same_person=False, similarity_mode="NO")
        )
        d1, f1 = _build_multipart_payload(doc_type="AADHAAR_OFFLINE", challenge_type="TURN_LEFT")
        r1 = client.post("/internal/worker-kyc/verify", data=d1, files=f1)
        assert r1.status_code == 200
        b1 = r1.json()
        assert b1["overall_status"] == "FAILED"
        assert b1["face_match"]["match_tier"] == "NO_MATCH"
        assert b1["ocr"]["masked_document_reference"] == "XXXX-XXXX-9012"

        # 2. Missing face on ID card
        orch.face_service.inject_engines_for_testing(_FakeFaceDetector(0, 1), _FakeRecognizer())
        d2, f2 = _build_multipart_payload(doc_type="AADHAAR_OFFLINE", challenge_type="TURN_LEFT")
        r2 = client.post("/internal/worker-kyc/verify", data=d2, files=f2)
        assert r2.status_code == 200
        assert r2.json()["face_match"]["status"] == "FAILED"
        assert r2.json()["face_match"]["id_faces_detected"] == 0

        # 3. Multiple faces in live frame rejected cleanly (never silently picks face[0])
        orch.face_service.inject_engines_for_testing(_FakeFaceDetector(1, 2), _FakeRecognizer())
        d3, f3 = _build_multipart_payload(doc_type="AADHAAR_OFFLINE", challenge_type="TURN_LEFT")
        r3 = client.post("/internal/worker-kyc/verify", data=d3, files=f3)
        assert r3.status_code == 200
        assert r3.json()["face_match"]["status"] == "FAILED"
        assert r3.json()["face_match"]["live_faces_detected"] == 2
        assert r3.json()["overall_status"] == "FAILED"


def test_liveness_failure_single_frame_replay_and_inconclusive_fallback(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    clear_settings_cache()
    app = create_worker_kyc_app()

    with TestClient(app) as client:
        orch = app.state.worker_kyc_orchestrator
        orch.face_service.inject_engines_for_testing(_FakeFaceDetector(1, 1), _FakeRecognizer(same_person=True))
        orch.ocr_service.inject_reader_for_testing(_FakeOcrReader([(None, "ABCDE1234F", 0.94)]))

        # 1. Liveness without MediaPipe -> CPU frame diversity only -> INCONCLUSIVE (honest manual fallback)
        d_fb, f_fb = _build_multipart_payload(num_frames=3, duplicate_frames=False, challenge_type="BLINK")
        r_fb = client.post("/internal/worker-kyc/verify", data=d_fb, files=f_fb)
        assert r_fb.status_code == 200
        assert r_fb.json()["liveness"]["status"] == "INCONCLUSIVE"
        assert r_fb.json()["overall_status"] == "INCONCLUSIVE"

        # 2. Duplicate frozen frames -> replay suspected FAILED
        d_rep, f_rep = _build_multipart_payload(num_frames=3, duplicate_frames=True, challenge_type="BLINK")
        r_rep = client.post("/internal/worker-kyc/verify", data=d_rep, files=f_rep)
        assert r_rep.status_code == 200
        assert r_rep.json()["liveness"]["status"] == "FAILED"
        assert r_rep.json()["liveness"]["duplicate_frames_detected"] is True

        # 3. Single static frame rejected as INCONCLUSIVE
        d_one, f_one = _build_multipart_payload(num_frames=1, challenge_type="LOOK_CENTER")
        r_one = client.post("/internal/worker-kyc/verify", data=d_one, files=f_one)
        assert r_one.status_code == 200
        assert r_one.json()["liveness"]["status"] == "INCONCLUSIVE"

        # 4. Wrong movement challenge fails liveness
        orch.liveness_service.inject_pose_observer_for_testing(
            _FakePoseObserver([
                FramePoseObservation(ear_avg=0.31, yaw_deg=0.0, pitch_deg=0.0, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.30, yaw_deg=1.0, pitch_deg=0.0, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.31, yaw_deg=-1.0, pitch_deg=0.0, roll_deg=0.0),
            ])
        )
        d_fail, f_fail = _build_multipart_payload(num_frames=3, challenge_type="TURN_RIGHT")
        r_fail = client.post("/internal/worker-kyc/verify", data=d_fail, files=f_fail)
        assert r_fail.status_code == 200
        assert r_fail.json()["liveness"]["status"] == "FAILED"


def test_cpu_enhancement_fallback_and_bypass(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    monkeypatch.setenv("WORKER_KYC_ENABLE_ESRGAN", "true")
    clear_settings_cache()
    app = create_worker_kyc_app()

    with TestClient(app) as client:
        # Blurry soft ID card triggers CPU CLAHE + unsharp enhancement fallback cleanly when ESRGAN absent
        d_blur, f_blur = _build_multipart_payload(blur_id=True)
        r_blur = client.post("/internal/worker-kyc/verify", data=d_blur, files=f_blur)
        assert r_blur.status_code == 200
        enh = r_blur.json()["enhancement"]
        assert enh["backend_used"] == "CPU_CLAHE_UNSHARP_FALLBACK"
        assert enh["esrgan_applied"] is False
        assert enh["sharpness_after"] >= enh["sharpness_before"]


def test_timeout_handling_and_temp_cleanup(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    monkeypatch.setenv("WORKER_KYC_PROCESSING_TIMEOUT_SECONDS", "0.05")
    # Force minimum float timeout by patching settings on orchestrator directly below
    clear_settings_cache()
    app = create_worker_kyc_app()

    with TestClient(app) as client:
        orch = app.state.worker_kyc_orchestrator
        object.__setattr__(orch.settings, "processing_timeout_seconds", 0.05)

        def _slow_enhance(img):
            time.sleep(0.25)
            raise RuntimeError("Should time out first")

        monkeypatch.setattr(orch.enhancement_service, "process_id_image", _slow_enhance)

        before_dirs = {d for d in os.listdir(tempfile.gettempdir()) if d.startswith("worker_kyc_")}
        d_to, f_to = _build_multipart_payload()
        res_to = client.post("/internal/worker-kyc/verify", data=d_to, files=f_to)
        assert res_to.status_code == 504
        assert "timed out" in res_to.json()["detail"].lower()

        after_dirs = {d for d in os.listdir(tempfile.gettempdir()) if d.startswith("worker_kyc_")}
        # Assert no leaked temporary image folders remain even immediately on timeout
        assert after_dirs == before_dirs


def test_weak_face_match_routes_to_manual_review_and_disabled_returns_503(monkeypatch):
    monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
    clear_settings_cache()
    app = create_worker_kyc_app()

    with TestClient(app) as client:
        orch = app.state.worker_kyc_orchestrator
        orch.ocr_service.inject_reader_for_testing(_FakeOcrReader([(None, "ABCDE1234F", 0.94)]))
        orch.liveness_service.inject_pose_observer_for_testing(
            _FakePoseObserver([
                FramePoseObservation(ear_avg=0.30, yaw_deg=1.0, pitch_deg=0.0, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.14, yaw_deg=1.5, pitch_deg=0.5, roll_deg=0.0),
                FramePoseObservation(ear_avg=0.31, yaw_deg=0.5, pitch_deg=0.0, roll_deg=0.0),
            ])
        )
        # Weak match between [0.48, 0.62) must route to manual review rather than hard fail/pass
        orch.face_service.inject_engines_for_testing(
            _FakeFaceDetector(1, 1), _FakeRecognizer(same_person=False, similarity_mode="WEAK")
        )
        d_wk, f_wk = _build_multipart_payload(challenge_type="BLINK")
        r_wk = client.post("/internal/worker-kyc/verify", data=d_wk, files=f_wk)
        assert r_wk.status_code == 200
        bw = r_wk.json()
        assert bw["face_match"]["match_tier"] == FaceMatchTier.WEAK_MATCH.value
        assert bw["face_match"]["status"] == StageStatus.REQUIRES_MANUAL_REVIEW.value
        assert bw["overall_status"] == StageStatus.REQUIRES_MANUAL_REVIEW.value
        assert bw["manual_review_recommended"] is True

    # Disabled service check returns controlled 503
    monkeypatch.setenv("WORKER_KYC_ENABLED", "false")
    clear_settings_cache()
    disabled_app = create_worker_kyc_app()
    with TestClient(disabled_app) as disabled_client:
        assert disabled_client.get("/ready").status_code == 503
        d_dis, f_dis = _build_multipart_payload()
        assert disabled_client.post("/internal/worker-kyc/verify", data=d_dis, files=f_dis).status_code == 503
