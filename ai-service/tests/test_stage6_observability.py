from fastapi.testclient import TestClient

from app.main import create_ai_app
from app.worker_kyc.main import create_worker_kyc_app


def test_ai_service_correlation_id_and_prometheus_metrics():
    app = create_ai_app()
    with TestClient(app) as client:
        res_corr = client.get("/health", headers={"X-Correlation-ID": "trace-s6-ai-01"})
        assert res_corr.status_code == 200
        assert res_corr.headers.get("X-Correlation-ID") == "trace-s6-ai-01"

        # Unsafe correlation ID replaced cleanly with safe generated ID
        res_unsafe = client.get("/health", headers={"X-Correlation-ID": "bad\nheader/inject"})
        assert res_unsafe.status_code == 200
        generated_id = res_unsafe.headers.get("X-Correlation-ID")
        assert generated_id is not None and generated_id.startswith("ai-")

        metrics = client.get("/metrics")
        assert metrics.status_code == 200
        body = metrics.text
        assert "# TYPE infrapulse_ai_http_requests_total counter" in body
        assert 'service="infrapulse-ai-service"' in body
        assert "infrapulse_ai_workers_configured" in body
        assert "infrapulse_ai_threadpool_max_workers" in body


def test_worker_kyc_correlation_id_and_prometheus_metrics():
    kyc_app = create_worker_kyc_app()
    with TestClient(kyc_app) as client:
        res = client.get("/ready", headers={"X-Correlation-ID": "trace-s6-kyc-02"})
        assert res.status_code == 200
        assert res.headers.get("X-Correlation-ID") == "trace-s6-kyc-02"

        metrics = client.get("/metrics")
        assert metrics.status_code == 200
        body = metrics.text
        assert 'service="infrapulse-worker-kyc"' in body
        assert "infrapulse_worker_kyc_degraded_components" in body
        assert "infrapulse_worker_kyc_liveness_model_loaded" in body
