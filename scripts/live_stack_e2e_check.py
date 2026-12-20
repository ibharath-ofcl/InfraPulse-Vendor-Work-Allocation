#!/usr/bin/env python3
"""
InfraPulse AI — Live Full-Stack Observability, RBAC, Correlation & API E2E Check.
Uses Python stdlib http.client directly against localhost ports (bypassing any HTTP proxy).
"""

import http.client
import json
import os
import sys
from typing import Any, Dict, Optional, Tuple


def request(
    host: str,
    port: int,
    method: str,
    path: str,
    *,
    headers: Optional[Dict[str, str]] = None,
    body_json: Optional[Dict[str, Any]] = None,
    timeout: float = 10.0,
) -> Tuple[int, Dict[str, str], str]:
    conn = http.client.HTTPConnection(host, port, timeout=timeout)
    req_headers = dict(headers or {})
    payload = None
    if body_json is not None:
        payload = json.dumps(body_json).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/json")
    try:
        conn.request(method, path, body=payload, headers=req_headers)
        resp = conn.getresponse()
        raw = resp.read().decode("utf-8", errors="replace")
        resp_headers = {k.lower(): v for k, v in resp.getheaders()}
        return resp.status, resp_headers, raw
    finally:
        conn.close()


def login(email: str, password: str, corr_id: str) -> str:
    status, headers, raw = request(
        "127.0.0.1",
        8080,
        "POST",
        "/api/auth/login",
        headers={"X-Correlation-ID": corr_id},
        body_json={"email": email, "password": password},
    )
    assert status == 200, f"Login failed for {email}: HTTP {status} -> {raw}"
    assert headers.get("x-correlation-id") == corr_id, (
        f"Expected X-Correlation-ID {corr_id}, got {headers.get('x-correlation-id')}"
    )
    data = json.loads(raw)
    inner = data.get("data") if isinstance(data.get("data"), dict) else data
    token = inner.get("accessToken") if isinstance(inner, dict) else None
    assert token, f"Missing accessToken for {email} in response: {raw[:200]}"
    return token


def main() -> int:
    admin_email = os.getenv("E2E_ADMIN_EMAIL", "admin@infrapulse.gov.in")
    admin_password = os.getenv("E2E_ADMIN_PASSWORD", "Admin@InfraPulse2025!")
    demo_password = os.getenv("E2E_DEMO_PASSWORD", "Password123!")

    # 1. AI Vision (:8000) & WorkerKYC (:8001) readiness, /metrics, and correlation ID
    for port, svc_label in [(8000, "infrapulse-ai-service"), (8001, "infrapulse-worker-kyc")]:
        corr = f"live-s6-{port}"
        st, hdrs, raw = request("127.0.0.1", port, "GET", "/ready", headers={"X-Correlation-ID": corr})
        assert st == 200, f":{port}/ready returned {st}: {raw}"
        assert hdrs.get("x-correlation-id") == corr, f":{port} missed correlation echo"
        ready_json = json.loads(raw)
        assert ready_json.get("ready") is True, f":{port}/ready not ready: {ready_json}"

        st_m, _, raw_m = request("127.0.0.1", port, "GET", "/metrics")
        assert st_m == 200, f":{port}/metrics returned {st_m}"
        assert f'service="{svc_label}"' in raw_m, f":{port}/metrics missing service label {svc_label}"
        print(f"[PASS] :{port} /ready and /metrics ({svc_label})")

    # 2. Backend (:8080) Actuator security + Prometheus scrape
    st_ah, _, _ = request("127.0.0.1", 8080, "GET", "/actuator/health")
    assert st_ah == 200, f"/actuator/health failed: {st_ah}"

    st_anon, _, _ = request("127.0.0.1", 8080, "GET", "/actuator/prometheus")
    assert st_anon == 401, f"Expected 401 for anon /actuator/prometheus, got {st_anon}"

    vendor_token = login("vendor@infrapulse.gov.in", demo_password, "live-s6-vendor")
    st_vprom, _, _ = request(
        "127.0.0.1", 8080, "GET", "/actuator/prometheus",
        headers={"Authorization": f"Bearer {vendor_token}"},
    )
    assert st_vprom == 403, f"Expected 403 for VENDOR /actuator/prometheus, got {st_vprom}"

    admin_token = login(admin_email, admin_password, "live-s6-admin")
    st_aprom, hdr_aprom, raw_aprom = request(
        "127.0.0.1",
        8080,
        "GET",
        "/actuator/prometheus",
        headers={"Authorization": f"Bearer {admin_token}", "X-Correlation-ID": "live-prom-01"},
    )
    assert st_aprom == 200, f"Expected 200 for ADMIN /actuator/prometheus, got {st_aprom}"
    assert hdr_aprom.get("x-correlation-id") == "live-prom-01"
    assert "infrapulse_auth_login_attempts_total" in raw_aprom
    print("[PASS] Backend /actuator/prometheus RBAC (401 anon / 403 VENDOR / 200 ADMIN)")

    # 3. Verify all remaining portal logins + WorkerKYC health relay via backend -> :8001
    for role_email in [
        "pm@infrapulse.gov.in",
        "field@infrapulse.gov.in",
        "finance@infrapulse.gov.in",
    ]:
        login(role_email, demo_password, f"live-s6-{role_email.split('@')[0]}")
    print("[PASS] All 5 portal role credentials authenticated with X-Correlation-ID")

    st_kyc_health, _, raw_kyc = request(
        "127.0.0.1",
        8080,
        "GET",
        "/api/v1/workertrust/kyc/health",
        headers={"Authorization": f"Bearer {admin_token}", "X-Correlation-ID": "live-s6-kyc-relay"},
    )
    assert st_kyc_health == 200, f"WorkerKYC health relay failed: {st_kyc_health} {raw_kyc}"
    kyc_json = json.loads(raw_kyc)
    kyc_data = kyc_json.get("data") if isinstance(kyc_json.get("data"), dict) else kyc_json
    assert kyc_data.get("available") is True, f"Backend could not reach WorkerKYC :8001: {kyc_json}"
    print("[PASS] Spring Boot (:8080) -> WorkerKYC (:8001) authenticated relay & health")

    # 4. Verify Command Center, SmartBid & Public Vision APIs
    for path in ["/api/v1/command-center/overview", "/api/v1/smartbid/tenders", "/api/public/v1/projects"]:
        st, _, _ = request(
            "127.0.0.1",
            8080,
            "GET",
            path,
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert st == 200, f"GET {path} failed with HTTP {st}"
    print("[PASS] Command Center, SmartBid & Public Vision APIs responding cleanly")

    # 5. Frontend Vite preview (:3000) & /api + /ai-api proxies
    st_fe, _, raw_fe = request("127.0.0.1", 3000, "GET", "/")
    assert st_fe == 200 and "InfraPulse" in raw_fe, f"Frontend :3000 root failed ({st_fe})"
    st_fe_api, _, _ = request("127.0.0.1", 3000, "GET", "/api/public/v1/projects")
    assert st_fe_api == 200, f"Frontend :3000 /api proxy failed ({st_fe_api})"
    st_fe_ai, _, raw_fe_ai = request("127.0.0.1", 3000, "GET", "/ai-api/ready")
    assert st_fe_ai == 200 and json.loads(raw_fe_ai).get("ready") is True, (
        f"Frontend :3000 /ai-api proxy failed ({st_fe_ai})"
    )
    print("[PASS] Frontend (:3000) serving bundle with working /api and /ai-api proxies")

    return 0


if __name__ == "__main__":
    sys.exit(main())
