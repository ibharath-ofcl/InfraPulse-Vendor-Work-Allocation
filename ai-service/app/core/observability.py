from contextvars import ContextVar
import logging
import re
import threading
import time
from typing import Callable, Dict, Optional, Tuple
import uuid

from fastapi import FastAPI, Request
from fastapi.responses import PlainTextResponse

CORRELATION_HEADER = "X-Correlation-ID"
_SAFE_CORR_RE = re.compile(r"^[A-Za-z0-9._\-]{1,64}$")
_correlation_id_ctx: ContextVar[str] = ContextVar("correlation_id", default="-")


def get_correlation_id() -> str:
    return _correlation_id_ctx.get()


def normalize_correlation_id(candidate: Optional[str]) -> str:
    if candidate:
        stripped = candidate.strip()
        if _SAFE_CORR_RE.match(stripped):
            return stripped
    return f"ai-{uuid.uuid4().hex[:16]}"


class CorrelationContextFilter(logging.Filter):
    """Injects the active request's correlation_id onto every Python LogRecord."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.correlation_id = get_correlation_id()
        return True


def _sanitize_label(val: str) -> str:
    return val.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")


def _normalize_path(raw_path: str) -> str:
    if raw_path.startswith("/api/v1/models/") and raw_path != "/api/v1/models":
        return "/api/v1/models/{model_id}"
    return raw_path


class AiPrometheusRegistry:
    """Thread-safe Prometheus text exposition collector for FastAPI AI microservices."""

    def __init__(self, service_name: str, extra_gauges_fn: Optional[Callable[[], Dict[str, float]]] = None):
        self.service_name = service_name
        self.started_at = time.monotonic()
        self.extra_gauges_fn = extra_gauges_fn
        self._lock = threading.Lock()
        self._request_counts: Dict[Tuple[str, str, str], int] = {}
        self._request_duration_sum: Dict[Tuple[str, str, str], float] = {}

    def observe(self, method: str, path: str, status_code: int, duration_seconds: float) -> None:
        key = (method.upper(), _normalize_path(path), str(status_code))
        with self._lock:
            self._request_counts[key] = self._request_counts.get(key, 0) + 1
            self._request_duration_sum[key] = self._request_duration_sum.get(key, 0.0) + max(0.0, duration_seconds)

    def render(self) -> str:
        svc = _sanitize_label(self.service_name)
        lines = [
            "# HELP infrapulse_ai_uptime_seconds Process uptime in seconds",
            "# TYPE infrapulse_ai_uptime_seconds gauge",
            f'infrapulse_ai_uptime_seconds{{service="{svc}"}} {time.monotonic() - self.started_at:.3f}',
            "# HELP infrapulse_ai_http_requests_total Total HTTP requests served by AI service",
            "# TYPE infrapulse_ai_http_requests_total counter",
        ]

        with self._lock:
            counts_snapshot = dict(self._request_counts)
            durations_snapshot = dict(self._request_duration_sum)

        for (method, path, status_code), count in sorted(counts_snapshot.items()):
            labels = (
                f'service="{svc}",method="{_sanitize_label(method)}",'
                f'path="{_sanitize_label(path)}",status="{_sanitize_label(status_code)}"'
            )
            lines.append(f"infrapulse_ai_http_requests_total{{{labels}}} {count}")

        lines.extend([
            "# HELP infrapulse_ai_http_request_duration_seconds Total HTTP latency and count",
            "# TYPE infrapulse_ai_http_request_duration_seconds summary",
        ])
        for (method, path, status_code), count in sorted(counts_snapshot.items()):
            labels = (
                f'service="{svc}",method="{_sanitize_label(method)}",'
                f'path="{_sanitize_label(path)}",status="{_sanitize_label(status_code)}"'
            )
            total_dur = durations_snapshot.get((method, path, status_code), 0.0)
            lines.append(f"infrapulse_ai_http_request_duration_seconds_count{{{labels}}} {count}")
            lines.append(f"infrapulse_ai_http_request_duration_seconds_sum{{{labels}}} {total_dur:.6f}")

        if self.extra_gauges_fn is not None:
            try:
                for gauge_name, gauge_val in sorted(self.extra_gauges_fn().items()):
                    clean_name = re.sub(r"[^a-zA-Z0-9_:]", "_", gauge_name)
                    lines.extend([
                        f"# HELP {clean_name} Runtime gauge for {svc}",
                        f"# TYPE {clean_name} gauge",
                        f'{clean_name}{{service="{svc}"}} {float(gauge_val):.3f}',
                    ])
            except Exception:
                pass

        return "\n".join(lines) + "\n"


def install_observability(
    service_app: FastAPI,
    service_name: str,
    extra_gauges_fn: Optional[Callable[[], Dict[str, float]]] = None,
) -> AiPrometheusRegistry:
    """Install X-Correlation-ID middleware and Prometheus /metrics endpoint cleanly."""
    registry = AiPrometheusRegistry(service_name, extra_gauges_fn=extra_gauges_fn)
    service_app.state.prometheus_registry = registry

    corr_filter = CorrelationContextFilter()
    root_logger = logging.getLogger("infrapulse")
    if not any(isinstance(f, CorrelationContextFilter) for f in root_logger.filters):
        root_logger.addFilter(corr_filter)

    @service_app.middleware("http")
    async def observability_middleware(request: Request, call_next):
        corr_id = normalize_correlation_id(request.headers.get(CORRELATION_HEADER))
        token = _correlation_id_ctx.set(corr_id)
        started = time.perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            response.headers[CORRELATION_HEADER] = corr_id
            return response
        finally:
            elapsed = time.perf_counter() - started
            if request.url.path != "/metrics":
                registry.observe(request.method, request.url.path, status_code, elapsed)
            _correlation_id_ctx.reset(token)

    @service_app.get("/metrics", include_in_schema=False)
    def get_prometheus_metrics() -> PlainTextResponse:
        return PlainTextResponse(
            content=registry.render(),
            media_type="text/plain; version=0.0.4; charset=utf-8",
        )

    return registry
