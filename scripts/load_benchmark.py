#!/usr/bin/env python3
"""
Stage 7 Concurrent Load & Latency Benchmark + Live SSE/Telemetry Probe
Stdlib-only executable benchmark against live InfraPulse services (:8080, :8000, :8001).
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import math
import statistics
import sys
import time
import urllib.parse
import http.client
from typing import Any, Callable, Dict, List, Optional, Tuple


def percentile(sorted_vals: List[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = (len(sorted_vals) - 1) * (p / 100.0)
    lo = math.floor(idx)
    hi = math.ceil(idx)
    if lo == hi:
        return sorted_vals[int(idx)]
    frac = idx - lo
    return sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac


def http_json(
    url: str,
    method: str = "GET",
    payload: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
    timeout: float = 10.0,
) -> Tuple[int, bytes]:
    parsed = urllib.parse.urlparse(url)
    host = parsed.hostname or "127.0.0.1"
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    path = parsed.path or "/"
    if parsed.query:
        path = f"{path}?{parsed.query}"
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    req_headers = {"Accept": "application/json"}
    if payload is not None:
        req_headers["Content-Type"] = "application/json"
    if headers:
        req_headers.update(headers)
    conn = http.client.HTTPConnection(host, port, timeout=timeout)
    try:
        conn.request(method, path, body=body, headers=req_headers)
        resp = conn.getresponse()
        return resp.status, resp.read()
    except Exception:
        return 0, b""
    finally:
        conn.close()


def run_benchmark(
    name: str,
    url: str,
    headers: Optional[Dict[str, str]],
    total_requests: int,
    concurrency: int,
    expected_statuses: Tuple[int, ...] = (200,),
) -> Dict[str, Any]:
    latencies_ms: List[float] = []
    errors = 0
    status_counts: Dict[int, int] = {}

    def one_call(_idx: int) -> Tuple[int, float]:
        t0 = time.perf_counter()
        status, _ = http_json(url, headers=headers, timeout=10.0)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return status, elapsed_ms

    wall_start = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        futures = [pool.submit(one_call, i) for i in range(total_requests)]
        for fut in concurrent.futures.as_completed(futures):
            status, ms = fut.result()
            status_counts[status] = status_counts.get(status, 0) + 1
            if status in expected_statuses:
                latencies_ms.append(ms)
            else:
                errors += 1
    wall_elapsed_s = max(time.perf_counter() - wall_start, 0.001)

    sorted_lat = sorted(latencies_ms)
    return {
        "scenario": name,
        "url": url,
        "totalRequests": total_requests,
        "concurrency": concurrency,
        "successCount": len(latencies_ms),
        "errorCount": errors,
        "statusCounts": status_counts,
        "wallTimeSec": round(wall_elapsed_s, 3),
        "rps": round(len(latencies_ms) / wall_elapsed_s, 2),
        "minMs": round(min(sorted_lat), 2) if sorted_lat else 0.0,
        "avgMs": round(statistics.mean(sorted_lat), 2) if sorted_lat else 0.0,
        "p50Ms": round(percentile(sorted_lat, 50), 2),
        "p95Ms": round(percentile(sorted_lat, 95), 2),
        "p99Ms": round(percentile(sorted_lat, 99), 2),
        "maxMs": round(max(sorted_lat), 2) if sorted_lat else 0.0,
    }


def probe_sse_and_telemetry(backend_url: str, token: str) -> Dict[str, Any]:
    # 1. Probe live SSE stream initial 'connected' frame
    sse_ok = False
    sse_event = ""
    sse_status = 0
    content_type = ""
    parsed = urllib.parse.urlparse(backend_url)
    host = parsed.hostname or "127.0.0.1"
    port = parsed.port or 8080
    t0 = time.perf_counter()
    conn = http.client.HTTPConnection(host, port, timeout=8.0)
    try:
        conn.request(
            "GET",
            "/api/v1/notifications/stream",
            headers={
                "Accept": "text/event-stream",
                "Authorization": f"Bearer {token}",
            },
        )
        resp = conn.getresponse()
        sse_status = resp.status
        content_type = resp.getheader("Content-Type", "") or ""
        lines = []
        for _ in range(10):
            raw_line = resp.fp.readline().decode("utf-8", errors="ignore")
            if not raw_line:
                break
            lines.append(raw_line.rstrip("\r\n"))
            if raw_line.strip().startswith("data:") and any(
                "connected" in l for l in lines
            ):
                sse_ok = True
                break
        sse_event = " | ".join(lines)
    except Exception as ex:
        sse_status = 0
        sse_event = str(ex)
    finally:
        conn.close()
    sse_connect_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # 2. Probe sanitized client telemetry ingestion
    t1 = time.perf_counter()
    telem_status, telem_body = http_json(
        f"{backend_url}/api/v1/telemetry/client-errors",
        method="POST",
        headers={"Authorization": f"Bearer {token}"},
        payload={
            "boundary": "BENCHMARK_PROBE",
            "errorName": "SyntheticProbe",
            "message": "Stage 7 live telemetry pipeline verification",
            "route": "/command-center?check=1",
        },
        timeout=8.0,
    )
    telem_ms = round((time.perf_counter() - t1) * 1000.0, 2)

    return {
        "sseStatus": sse_status,
        "sseContentType": content_type,
        "sseConnectedFrameReceived": sse_ok,
        "sseConnectMs": sse_connect_ms,
        "sseSample": sse_event[:180],
        "telemetryStatus": telem_status,
        "telemetryLatencyMs": telem_ms,
        "telemetryResponse": telem_body.decode("utf-8", errors="ignore")[:180],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="InfraPulse AI Stage 7 Concurrent Load Benchmark")
    parser.add_argument("--backend", default="http://127.0.0.1:8080")
    parser.add_argument("--ai", default="http://127.0.0.1:8000")
    parser.add_argument("--kyc", default="http://127.0.0.1:8001")
    parser.add_argument("--requests", type=int, default=60)
    parser.add_argument("--concurrency", type=int, default=12)
    parser.add_argument("--email", default="admin@infrapulse.gov.in")
    parser.add_argument("--password", default="Admin@InfraPulse2025!")
    parser.add_argument("--json-out", default="")
    args = parser.parse_args()

    login_status, login_body = http_json(
        f"{args.backend}/api/auth/login",
        method="POST",
        payload={"email": args.email, "password": args.password},
        timeout=10.0,
    )
    if login_status != 200:
        print(f"FAIL: Admin login failed with status={login_status}", file=sys.stderr)
        return 1
    token = json.loads(login_body.decode("utf-8"))["data"]["accessToken"]
    auth_headers = {"Authorization": f"Bearer {token}"}

    # Warmup pass so JIT / Hibernate connection pool stabilize before measurement
    for warm_url, hdrs in [
        (f"{args.backend}/api/public/v1/projects", None),
        (f"{args.backend}/api/v1/command-center/overview", auth_headers),
        (f"{args.backend}/api/v1/notifications", auth_headers),
        (f"{args.ai}/ready", None),
        (f"{args.kyc}/ready", None),
    ]:
        http_json(warm_url, headers=hdrs, timeout=8.0)

    scenarios = [
        ("Public Vision Directory", f"{args.backend}/api/public/v1/projects", None),
        ("Command Center Overview", f"{args.backend}/api/v1/command-center/overview", auth_headers),
        ("SmartBid Tenders", f"{args.backend}/api/v1/smartbid/tenders", auth_headers),
        ("Persistent Notifications", f"{args.backend}/api/v1/notifications", auth_headers),
        (
            "Prometheus Scrape",
            f"{args.backend}/actuator/prometheus",
            {**auth_headers, "Accept": "text/plain; version=0.0.4, */*"},
        ),
        ("Main AI /ready", f"{args.ai}/ready", None),
        ("Worker KYC /ready", f"{args.kyc}/ready", None),
    ]

    results = [
        run_benchmark(name, url, hdrs, args.requests, args.concurrency)
        for name, url, hdrs in scenarios
    ]
    sse_telemetry = probe_sse_and_telemetry(args.backend, token)

    total_errors = sum(r["errorCount"] for r in results)
    summary = {
        "backend": args.backend,
        "requestsPerScenario": args.requests,
        "concurrency": args.concurrency,
        "results": results,
        "sseAndTelemetry": sse_telemetry,
        "totalErrors": total_errors,
    }

    print(json.dumps(summary, indent=2))
    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as fh:
            json.dump(summary, fh, indent=2)

    if total_errors > 0 or not sse_telemetry["sseConnectedFrameReceived"] or sse_telemetry["telemetryStatus"] != 202:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
