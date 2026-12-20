import asyncio
import io
import time
import zlib

import httpx
from fastapi.testclient import TestClient

from app.core.config import clear_ai_settings_cache, get_ai_settings
from app.core.runtime import shutdown_inference_executor
from app.main import app as default_ai_app, create_ai_app
from app.worker_kyc.config import clear_settings_cache as clear_kyc_settings_cache
from app.worker_kyc.main import create_worker_kyc_app
from tests.test_vision import create_test_image


def _build_pdf_with_text(text: str, *, compress: bool = True) -> bytes:
    """Create a valid minimal single-page PDF containing a genuine BT...ET text stream."""
    lines = text.splitlines() or [text]
    stream_cmds = ["BT", "/F1 11 Tf", "50 750 Td"]
    for idx, line in enumerate(lines):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if idx > 0:
            stream_cmds.append("0 -14 Td")
        stream_cmds.append(f"({escaped}) Tj")
    stream_cmds.append("ET")
    content_bytes = "\n".join(stream_cmds).encode("utf-8")

    if compress:
        encoded = zlib.compress(content_bytes)
        stream_dict = f"<< /Length {len(encoded)} /Filter /FlateDecode >>".encode("ascii")
        stream_payload = encoded
    else:
        stream_dict = f"<< /Length {len(content_bytes)} >>".encode("ascii")
        stream_payload = content_bytes

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> /Contents 4 0 R >>\nendobj\n",
        b"4 0 obj\n" + stream_dict + b"\nstream\n" + stream_payload + b"\nendstream\nendobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    for obj in objects:
        out.extend(obj)
    out.extend(b"%%EOF\n")
    return bytes(out)


def _build_scanned_image_only_pdf() -> bytes:
    """Build a minimal PDF with an embedded /Image XObject and zero BT...ET text operators."""
    fake_img_stream = bytes([0xFF, 0xD8, 0xFF, 0xE0]) + b"\x11\x22\x33\x44" * 16
    return (
        b"%PDF-1.4\n"
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R >>\nendobj\n"
        b"4 0 obj\n<< /Type /XObject /Subtype /Image /Width 100 /Height 100 /Length "
        + str(len(fake_img_stream)).encode("ascii")
        + b" >>\nstream\n"
        + fake_img_stream
        + b"\nendstream\nendobj\n%%EOF\n"
    )


def test_cors_hardened_and_env_knobs_respected(monkeypatch):
    try:
        # 1. Production strips wildcard '*' cleanly
        monkeypatch.setenv("ENVIRONMENT", "production")
        monkeypatch.setenv("CORS_ALLOWED_ORIGINS", "*, https://infrapulse.gov.in , http://backend:8080")
        monkeypatch.setenv("AI_SERVICE_WORKERS", "4")
        monkeypatch.setenv("MAX_IMAGE_UPLOAD_BYTES", "5242880")
        monkeypatch.setenv("INFERENCE_TIMEOUT_SECONDS", "12")
        clear_ai_settings_cache()

        settings = get_ai_settings()
        assert settings.workers == 4
        assert settings.max_image_upload_bytes == 5242880
        assert settings.inference_timeout_seconds == 12.0
        assert "*" not in settings.cors_allowed_origins
        assert settings.cors_allowed_origins == ("https://infrapulse.gov.in", "http://backend:8080")
        assert settings.cors_allow_credentials is True

        prod_app = create_ai_app()
        with TestClient(prod_app) as client:
            ok_preflight = client.options(
                "/health",
                headers={
                    "Origin": "https://infrapulse.gov.in",
                    "Access-Control-Request-Method": "GET",
                },
            )
            assert ok_preflight.headers.get("access-control-allow-origin") == "https://infrapulse.gov.in"
            bad_preflight = client.options(
                "/health",
                headers={
                    "Origin": "https://evil.example.com",
                    "Access-Control-Request-Method": "GET",
                },
            )
            assert "access-control-allow-origin" not in bad_preflight.headers

        # 2. Explicit '*' in development never combines with allow_credentials=True
        monkeypatch.setenv("ENVIRONMENT", "development")
        monkeypatch.setenv("CORS_ALLOWED_ORIGINS", "*")
        clear_ai_settings_cache()
        dev_settings = get_ai_settings()
        assert dev_settings.cors_allowed_origins == ("*",)
        assert dev_settings.cors_allow_credentials is False
    finally:
        clear_ai_settings_cache()
        shutdown_inference_executor()


def test_upload_size_limits_enforced_from_env(monkeypatch):
    try:
        monkeypatch.setenv("MAX_IMAGE_UPLOAD_BYTES", "2048")
        monkeypatch.setenv("MAX_DOCUMENT_UPLOAD_BYTES", "2048")
        clear_ai_settings_cache()

        small_but_over_limit_img = create_test_image(800, 600, pattern="clear")
        assert len(small_but_over_limit_img) > 2048

        with TestClient(default_ai_app) as client:
            res_img = client.post(
                "/api/v1/inference/image-quality",
                files={"file": ("big.jpg", io.BytesIO(small_but_over_limit_img), "image/jpeg")},
            )
            assert res_img.status_code == 413
            assert "2048 byte" in res_img.json()["detail"]

            oversized_doc = ("Clause 1.1: Asphalt thickness 50 mm.\n" * 200).encode("utf-8")
            assert len(oversized_doc) > 2048
            res_contract = client.post(
                "/api/v1/intelligence/extract-contract-requirements",
                files={"file": ("big.txt", io.BytesIO(oversized_doc), "text/plain")},
            )
            assert res_contract.status_code == 413

            res_boq = client.post(
                "/api/v1/smartbid/extract-tender-boq",
                files={"file": ("big.csv", io.BytesIO(oversized_doc), "text/csv")},
            )
            assert res_boq.status_code == 413

        # Worker KYC respects 1MB cap override too
        monkeypatch.setenv("WORKER_KYC_MAX_IMAGE_SIZE_MB", "1")
        monkeypatch.setenv("WORKER_KYC_REQUIRE_SECRET", "false")
        clear_kyc_settings_cache()
        kyc_app = create_worker_kyc_app()
        over_1mb = b"\x89PNG\r\n\x1a\n" + (b"\x00" * (1024 * 1024 + 256))
        with TestClient(kyc_app) as kyc_client:
            res_kyc = kyc_client.post(
                "/internal/worker-kyc/verify",
                data={
                    "session_id": "S-BIG",
                    "worker_id": "w1",
                    "worker_code": "INF-WRK-2026-1",
                    "document_type": "PAN",
                    "challenge_id": "c1",
                    "challenge_type": "LOOK_CENTER",
                },
                files=[
                    ("id_image", ("big_id.png", io.BytesIO(over_1mb), "image/png")),
                    ("selfie_frames", ("f1.png", io.BytesIO(b"tiny"), "image/png")),
                ],
            )
            assert res_kyc.status_code == 413
    finally:
        clear_ai_settings_cache()
        clear_kyc_settings_cache()


def test_async_offloading_keeps_event_loop_responsive_and_enforces_timeout(monkeypatch):
    import app.api.inference as inference_api
    import app.api.intelligence as intelligence_api
    import app.api.smartbid as smartbid_api

    img_bytes = create_test_image(640, 480, pattern="clear")
    original_full_analysis = inference_api.run_full_analysis

    def slow_analysis(content: bytes, evidence_id=None):
        time.sleep(0.25)
        return original_full_analysis(content, evidence_id=evidence_id)

    try:
        clear_ai_settings_cache()
        monkeypatch.setattr(inference_api, "run_full_analysis", slow_analysis)

        async def _verify_concurrent_nonblocking():
            transport = httpx.ASGITransport(app=default_ai_app)
            async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as async_client:
                slow_task = asyncio.create_task(
                    async_client.post(
                        "/api/v1/inference/analyze",
                        files={"file": ("clear.jpg", img_bytes, "image/jpeg")},
                    )
                )
                await asyncio.sleep(0.03)
                health_start = time.monotonic()
                health_res = await async_client.get("/health")
                health_elapsed = time.monotonic() - health_start
                analyze_res = await slow_task
                return health_res, health_elapsed, analyze_res

        health_res, health_elapsed, analyze_res = asyncio.run(_verify_concurrent_nonblocking())
        assert health_res.status_code == 200
        assert health_elapsed < 0.15, f"Event loop blocked! /health took {health_elapsed:.3f}s"
        assert analyze_res.status_code == 200

        # Now enforce INFERENCE_TIMEOUT_SECONDS -> 504 across inference, intelligence, smartbid
        monkeypatch.setenv("INFERENCE_TIMEOUT_SECONDS", "0.08")
        clear_ai_settings_cache()
        monkeypatch.setattr(
            intelligence_api,
            "evaluate_defect_recurrence",
            lambda req: (time.sleep(0.25), None)[1],
        )
        monkeypatch.setattr(
            smartbid_api,
            "analyze_bids_grounded",
            lambda req: (time.sleep(0.25), None)[1],
        )

        with TestClient(default_ai_app) as client:
            r_inf = client.post(
                "/api/v1/inference/analyze",
                files={"file": ("clear.jpg", io.BytesIO(img_bytes), "image/jpeg")},
            )
            assert r_inf.status_code == 504

            r_intel = client.post(
                "/api/v1/intelligence/compare-defects",
                json={"reference_category": "POTHOLE", "candidates": []},
            )
            assert r_intel.status_code == 504

            r_bid = client.post(
                "/api/v1/smartbid/analyze-bids",
                json={
                    "tender_number": "TND-1",
                    "tender_title": "Road Work",
                    "evaluation_policy": "L1",
                    "financial_opened": False,
                    "bids": [],
                },
            )
            assert r_bid.status_code == 504
    finally:
        clear_ai_settings_cache()
        shutdown_inference_executor()


def test_real_pdf_text_extraction_and_honest_scanned_pdf_fallback():
    compressed_contract_pdf = _build_pdf_with_text(
        "Section 1.2: Minimum asphalt thickness must be 50 mm.\n"
        "Clause 3.1: Minimum trench depth must be 1.5 meter.\n"
        "Clause 4.0: Retroreflective barricade install mandatory.",
        compress=True,
    )
    uncompressed_boq_pdf = _build_pdf_with_text(
        "ItemNumber,Description,Category,Unit,Quantity,EstimatedUnitPrice\n"
        "1,Earth excavation,EARTHWORK,Cubic metre,500,320.00\n"
        "2,Bituminous surfacing,PAVEMENT,Square metre,2000,780.00",
        compress=False,
    )
    scanned_pdf = _build_scanned_image_only_pdf()
    encrypted_pdf = (
        b"%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        b"trailer << /Root 1 0 R /Encrypt 5 0 R >>\n%%EOF\n"
    )

    with TestClient(default_ai_app) as client:
        # 1. Compressed FlateDecode contract PDF -> real requirements extracted
        res_contract = client.post(
            "/api/v1/intelligence/extract-contract-requirements",
            files={"file": ("specs.pdf", io.BytesIO(compressed_contract_pdf), "application/pdf")},
        )
        assert res_contract.status_code == 200
        c_body = res_contract.json()
        assert c_body["status"] == "SUCCESS"
        assert c_body["manual_review_required"] is False
        assert c_body["extraction_method"] in {"PDF_TEXT_STREAM_PARSER", "PYPDF_TEXT_LAYER"}
        assert c_body["total_requirements_extracted"] >= 3
        titles = " ".join(r["title"] for r in c_body["requirements"])
        assert "Asphalt" in titles
        assert "Trench" in titles

        # 2. Text-layer SmartBid BOQ PDF -> real BOQ items extracted
        res_boq = client.post(
            "/api/v1/smartbid/extract-tender-boq",
            files={"file": ("boq.pdf", io.BytesIO(uncompressed_boq_pdf), "application/pdf")},
        )
        assert res_boq.status_code == 200
        b_body = res_boq.json()
        assert b_body["extraction_status"] == "EXTRACTED"
        assert b_body["manual_review_required"] is False
        assert len(b_body["extracted_boq_items"]) == 2
        assert b_body["extracted_boq_items"][0]["description"] == "Earth excavation"

        # 3. Scanned/image-only PDF -> honest MANUAL_REVIEW_REQUIRED, 0 fabricated rows
        res_scan_contract = client.post(
            "/api/v1/intelligence/extract-contract-requirements",
            files={"file": ("scanned.pdf", io.BytesIO(scanned_pdf), "application/pdf")},
        )
        assert res_scan_contract.status_code == 200
        sc_body = res_scan_contract.json()
        assert sc_body["status"] == "MANUAL_REVIEW_REQUIRED"
        assert sc_body["manual_review_required"] is True
        assert sc_body["total_requirements_extracted"] == 0
        assert sc_body["requirements"] == []
        assert any("image" in w.lower() or "scanned" in w.lower() for w in sc_body["warnings"])

        res_scan_boq = client.post(
            "/api/v1/smartbid/extract-tender-boq",
            files={"file": ("scanned_boq.pdf", io.BytesIO(scanned_pdf), "application/pdf")},
        )
        assert res_scan_boq.status_code == 200
        assert res_scan_boq.json()["extraction_status"] == "MANUAL_REVIEW_REQUIRED"
        assert res_scan_boq.json()["extracted_boq_items"] == []

        # 4. Encrypted PDF -> honest ENCRYPTED_PDF + MANUAL_REVIEW_REQUIRED
        res_enc = client.post(
            "/api/v1/intelligence/extract-contract-requirements",
            files={"file": ("locked.pdf", io.BytesIO(encrypted_pdf), "application/pdf")},
        )
        assert res_enc.status_code == 200
        assert res_enc.json()["status"] == "MANUAL_REVIEW_REQUIRED"
        assert res_enc.json()["extraction_method"] == "ENCRYPTED_PDF"
        assert res_enc.json()["requirements"] == []


def test_readiness_and_worker_kyc_telemetry_endpoints(monkeypatch):
    try:
        clear_ai_settings_cache()
        clear_kyc_settings_cache()

        with TestClient(default_ai_app) as ai_client:
            ready = ai_client.get("/ready")
            assert ready.status_code == 200
            r_json = ready.json()
            assert r_json["ready"] is True
            assert r_json["neural_weights_loaded"] is False
            assert r_json["inference_mode"] == "CPU_OPENCV_HEURISTIC_AND_REGEX_NO_NN_WEIGHTS"
            assert r_json["pdf_text_extraction"] == "ENABLED_OFFLINE_STREAM_PARSER"
            assert r_json["worker_kyc_mounted"] is True
            assert r_json["runtime_config"]["workers_configured"] >= 1
            assert r_json["worker_kyc"]["inference_mode"] == "FALLBACK_MANUAL_REVIEW_ONLY"
            assert len(r_json["worker_kyc"]["degraded_components"]) >= 1

        kyc_app = create_worker_kyc_app()
        with TestClient(kyc_app) as kyc_client:
            res_ready = kyc_client.get("/ready")
            assert res_ready.status_code == 200
            data = res_ready.json()
            assert data["ready"] is True
            assert data["liveness_model_loaded"] is False
            assert data["inference_mode"] == "FALLBACK_MANUAL_REVIEW_ONLY"
            assert any(c.startswith("FACE_MATCH:") for c in data["degraded_components"])
            assert any(c.startswith("LIVENESS:") for c in data["degraded_components"])
    finally:
        clear_ai_settings_cache()
        clear_kyc_settings_cache()
