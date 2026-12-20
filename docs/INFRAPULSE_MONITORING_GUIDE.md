# InfraPulse AI — Monitoring, Metrics, Correlation & Telemetry Guide

## 1. Observability Topology

InfraPulse AI exposes Prometheus-compatible telemetry and correlated structured logs across all three backend/AI runtime processes plus sanitized client boundary reporting:

| Component | Endpoint / Mechanism | Access Control | Key Output |
|---|---|---|---|
| **Spring Boot Backend** (`:8080`) | `/actuator/prometheus`, `/actuator/metrics` | `ROLE_PLATFORM_ADMIN` only (`SecurityConfig.java`) | Prometheus text exposition (`PrometheusMetricsEndpoint.java`) |
| **Spring Boot Health** (`:8080`) | `/actuator/health`, `/actuator/info` | Public (`permitAll`) | DB, disk, and service liveness probes |
| **Main AI Service** (`:8000`) | `GET /metrics`, `GET /ready` | Internal VPC / scrape target | `infrapulse_ai_uptime_seconds`, `infrapulse_ai_http_requests_total`, `infrapulse_ai_http_request_duration_seconds_*` (`service="infrapulse-ai-service"`) |
| **Worker KYC Service** (`:8001`) | `GET /metrics`, `GET /ready` | Internal VPC / scrape target | Same metrics tagged with `service="infrapulse-worker-kyc"` plus runtime gauges |
| **React Frontend Boundary** | `POST /api/v1/telemetry/client-errors` | Authenticated (`@AuthenticationPrincipal`) | Sanitized error name/route/boundary counters (`ClientTelemetryController.java`) |

---

## 2. Custom Domain Metrics (`InfraPulseMetricsRecorder`)

All domain metrics are registered on Micrometer and exported at `/actuator/prometheus` in Prometheus text format (`text/plain; version=0.0.4; charset=utf-8`):

- `infrapulse.auth.login.attempts` (tagged by `outcome`) -> exported as `infrapulse_auth_login_attempts_total`
- `infrapulse.ai.async.jobs` + `infrapulse.ai.async.duration` (tagged by `outcome`) — async AI job counts & execution durations
- `infrapulse.workerkyc.verifications` + `infrapulse.workerkyc.duration` (tagged by `status`) — WorkerTrust Video KYC attempt counts & latency
- `infrapulse.audit.events` (tagged by `category`, `outcome`) — append-only SHA-256 audit ledger writes
- `infrapulse.notifications.delivered` (tagged by `channel`, `category`) — Stage 7 persistent DB + real-time SSE deliveries
- `infrapulse.frontend.client.errors` (tagged by `boundary`) — Stage 7 sanitized React ErrorBoundary incident reports

---

## 3. End-to-End Request Correlation (`X-Correlation-ID`)

1. Incoming backend HTTP requests pass through `CorrelationIdFilter` (binds MDC `correlationId` and echoes `X-Correlation-ID` response header).
2. Async Spring task execution via `aiTaskExecutor` (`AsyncConfig.java`) copies both `MDC` and `SecurityContext` across threads.
3. Outbound Spring `RestTemplate` calls to `:8000` and `:8001` automatically inject `X-Correlation-ID` via `CorrelationIdPropagationInterceptor`.
4. FastAPI `install_observability()` middleware (`ai-service/app/core/observability.py`) binds `ContextVar` `correlation_id`, injects it into Python log records (`CorrelationContextFilter`), and echoes `X-Correlation-ID` on every response.
5. Backend Logback configuration (`backend/src/main/resources/logback-spring.xml`) prints every line with `[${APP_NAME}] [corr=%X{correlationId:-none}]`.

---

## 4. Client Error Telemetry Sanitization Rules

`ErrorBoundary.tsx` triggers lazy, zero-throw telemetry via `frontend/src/services/clientTelemetryService.ts`:
- Telemetry is skipped when no authenticated in-memory access token exists (`!getInMemoryToken()`).
- Both client-side `sanitizeClientErrorPayload` and server-side `ClientTelemetryController` strip query strings from routes and redact `Bearer <token>`, `eyJ...` JWT strings, and email addresses before logging warnings or incrementing `infrapulse.frontend.client.errors`.
- Note: Prometheus clients scraping `/actuator/prometheus` must send an acceptable `Accept` header (e.g., `text/plain; version=0.0.4` or `*/*`) alongside a `PLATFORM_ADMIN` Bearer token in `/etc/prometheus/backend_scrape_token` (configured in `monitoring/prometheus/prometheus.yml`).

---

## 5. Alert Rules (`monitoring/prometheus/alerts.yml`)

| Rule ID | Alert Name | Expression Threshold | Window | Severity |
|---|---|---|---|---|
| `ALT-ERR-01` | `HighBackend5xxRate` | `http_server_requests_seconds_count{status=~"5.."}` > 2% of requests | `2m` | `critical` |
| `ALT-DB-01` | `HikariPoolSaturation` | `hikaricp_connections_active / hikaricp_connections_max > 0.85` | `3m` | `warning` |
| `ALT-MEM-01` | `HighJvmHeapUsage` | `jvm_memory_used_bytes{area="heap"} / jvm_memory_max_bytes{area="heap"} > 0.85` | `5m` | `critical` |
| `ALT-AI-01` | `AiServiceDown` | `up{job=~"infrapulse-ai-service\|infrapulse-worker-kyc"} == 0` | `1m` | `critical` |
