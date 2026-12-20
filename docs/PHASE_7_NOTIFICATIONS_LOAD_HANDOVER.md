# Phase 7 — Real-Time SSE Notifications, Client Error Telemetry & Load Benchmark Handover

**Branch:** `feature/infrapulse-production-readiness`  
**Phase Status:** Completed & Verified  

---

## 1. Real-Time Persistent Notification Architecture (Module 10)

### 1.1 Database Migration (`V24__platform_notifications.sql`)

Created PostgreSQL- and H2 (`MODE=PostgreSQL`)-compatible Flyway migration [`V24__platform_notifications.sql`](../backend/src/main/resources/db/migration/V24__platform_notifications.sql) introducing `platform_notifications`:

- Primary key: `id VARCHAR(36)` (UUID)
- Foreign key: `recipient_user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE`
- Event metadata: `category`, `severity`, `event_type`, `title`, `message`, `reference_type`, `reference_id`, `deep_link`
- Idempotency / deduplication constraint: `CONSTRAINT uk_platform_notif_recipient_dedupe UNIQUE (recipient_user_id, dedupe_key)`
- Read state & timestamps: `read_at TIMESTAMP WITH TIME ZONE`, `created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP`
- Indexes: `idx_platform_notif_recipient_created` `(recipient_user_id, created_at DESC)` and `idx_platform_notif_recipient_unread` `(recipient_user_id, read_at)`

### 1.2 Backend Notification Engine & SSE Broker

- **Entity / Repository / DTO**: `PlatformNotification`, `PlatformNotificationRepository`, `PlatformNotificationDto` (`com.infrapulse.modules.notifications.*`)
- **Service (`PlatformNotificationService`)**:
  - Manages per-user concurrent `SseEmitter` subscriptions (`15m` timeout, bounded at 8 connections per user) with `25s` scheduled heartbeats (`@Scheduled(fixedRate = 25000L)`).
  - Enforces transactional integrity: persists notifications inside DB transactions and schedules SSE pushes via `TransactionSynchronizationManager` `afterCommit()` so uncommitted or rolled-back transactions never leak phantom push events.
  - Enforces deduplication via `(recipientUserId, dedupeKey)` checks plus `DataIntegrityViolationException` fallback.
  - Records Micrometer delivery counters (`infrapulse.notifications.delivered` via `InfraPulseMetricsRecorder`).
- **Controller (`PlatformNotificationController`)**:
  - Authenticated REST & SSE endpoints mounted at `/api/v1/notifications` and `/api/notifications`:
    - `GET /api/v1/notifications` (`unreadOnly`, `page`, `size`)
    - `GET /api/v1/notifications/unread-count`
    - `POST /api/v1/notifications/{id}/read` (cross-user ownership check returns `403 Forbidden`)
    - `POST /api/v1/notifications/read-all`
    - `GET /api/v1/notifications/stream` (`produces = MediaType.TEXT_EVENT_STREAM_VALUE`)

### 1.3 Domain Workflow Publishers

Wired `PlatformNotificationService` via backward-compatible `@Autowired(required = false)` setters into five core operational services:

1. `SmartBidTenderService.publishTender` — broadcasts `SMARTBID_TENDER_PUBLISHED` across `VENDOR`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, and `FINANCE_OFFICER`.
2. `SmartBidEvaluationAwardService.finalizeAwardDecision` — broadcasts `SMARTBID_TENDER_AWARDED` on contract award approval.
3. `WorkAssignmentService.createAssignment` & `updateAssignmentStatus` — notifies vendor operator and assigned project manager on allocation and stage changes.
4. `HumanReviewService.recordDecision` — notifies assigned vendor operator and project manager on QA review approvals, rejections, rework, or escalations.
5. `PaymentAuthorizationService.authorizePayment` — notifies assigned vendor operator and project manager when milestone escrow authorizations are recorded.

### 1.4 Frontend Notification Drawer & Authenticated SSE Client

- Added [`notification.ts`](../frontend/src/types/notification.ts) and [`notificationService.ts`](../frontend/src/services/notificationService.ts):
  - Uses authenticated `fetch()` + `ReadableStream` SSE parsing (`parseSseEventChunks`) so JWT Bearer tokens remain strictly in `Authorization` headers rather than URL query parameters, with jittered exponential reconnect backoff (`3s` to `30s`).
- Extended [`TopNavbar.tsx`](../frontend/src/components/layout/TopNavbar.tsx):
  - Renders unified live badge count across unread persistent notifications + active Command Center operational alerts.
  - Shows live SSE connection indicator (`Live` / `Sync`), per-item mark-as-read navigation, and `Mark all read`.
  - Pauses SSE connections when operational alert indicators are toggled off in Website Settings.

---

## 2. Sanitized Frontend Client Error Telemetry (Module 13)

- Added `ClientTelemetryController` (`POST /api/v1/telemetry/client-errors`) requiring authentication, bounding request payload sizes, redacting Bearer tokens / JWTs / email addresses / query strings, logging structured `[corr=...]` warnings, and incrementing Micrometer counter `infrapulse.frontend.client.errors` (`202 Accepted`).
- Added [`clientTelemetryService.ts`](../frontend/src/services/clientTelemetryService.ts) with matching client-side sanitization (`sanitizeClientErrorPayload`) and wired it lazily (non-blocking) into [`ErrorBoundary.tsx`](../frontend/src/components/common/ErrorBoundary.tsx).

---

## 3. Live Concurrent Load Benchmark & Verification Results (Module 17)

Executed [`scripts/load_benchmark.py`](../scripts/load_benchmark.py) against a live running InfraPulse stack (`:8080` backend JAR with H2 PostgreSQL mode + `:8000` `infrapulse-ai-service` + `:8001` `infrapulse-worker-kyc`) at **60 requests per scenario / concurrency 12 (420 HTTP benchmark requests + live SSE & telemetry probes)**:

| Scenario | Requests | Errors | RPS | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Public Vision Directory (`GET /api/public/v1/projects`) | 60 | 0 | 318.26 | 34.86 | 34.69 | 56.61 | 70.80 |
| Command Center Overview (`GET /api/v1/command-center/overview`) | 60 | 0 | 170.04 | 65.35 | 62.99 | 99.33 | 112.62 |
| SmartBid Tenders (`GET /api/v1/smartbid/tenders`) | 60 | 0 | 1449.20 | 7.49 | 6.99 | 11.83 | 17.39 |
| Persistent Notifications (`GET /api/v1/notifications`) | 60 | 0 | 1975.04 | 5.59 | 3.48 | 14.71 | 21.46 |
| Prometheus Scrape (`GET /actuator/prometheus` w/ `Accept: text/plain`) | 60 | 0 | 742.74 | 15.45 | 13.36 | 32.52 | 65.68 |
| Main AI Readiness (`GET :8000/ready`) | 60 | 0 | 3038.40 | 3.54 | 3.34 | 5.00 | 5.84 |
| Worker KYC Readiness (`GET :8001/ready`) | 60 | 0 | 2034.22 | 5.52 | 4.02 | 13.07 | 13.47 |

- **Live SSE Notification Stream (`GET /api/v1/notifications/stream`)**: HTTP `200`, `Content-Type: text/event-stream`, initial `event:connected` frame received in `8.52 ms`.
- **Client Telemetry (`POST /api/v1/telemetry/client-errors`)**: HTTP `202 Accepted` in `9.63 ms`.
- **Issue Discovered & Fixed During Benchmarking**: Initial Prometheus scrape benchmark returned HTTP `500` when the load generator sent `Accept: application/json` against `PrometheusMetricsEndpoint` (`produces = "text/plain; version=0.0.4; charset=utf-8"`). Updating Prometheus scrape probes to request `text/plain; version=0.0.4, */*` eliminated errors (`60/60` `200 OK`); also removed parentheses from `local-h2` `spring.application.name` so Logback log lines format `[corr=...]` cleanly without Logback pattern grouping conflicts.
- Added reference k6 script [`scripts/k6_load_test.js`](../scripts/k6_load_test.js) for staged cloud CI/staging soak runs (`p(95)<500ms`, `rate<0.01`).

---

## 4. Stage 7 Automated Verification Summary

- **Spring Boot Backend (`mvn -f backend/pom.xml test -B`)**: **246 run, 0 failures, 0 errors, 1 skipped** (`FlywayPostgresMigrationIntegrationTest` conditionally skipped when Docker daemon is unavailable).
  - Includes `Stage7NotificationsAndTelemetryIntegrationTest` (`2 passed`: notification persistence, dedupe, cross-user IDOR `403`, SSE async stream dispatch, client error telemetry metric & validation) and updated `FlywaySqlMigrationIntegrityTest` (`3 passed`, `V1`–`V24`).
- **Frontend (`verify-release-readiness.sh --skip-maven`)**: **`29` test files passed (`234` tests passed)** including `stage7NotificationsTelemetry.test.tsx`, `tsc --noEmit` (`0` errors), and `vite build` (`2747` modules).
- **AI Service & Worker KYC (`pytest ai-service/tests -v`)**: **`42 passed`** (`0` failures).
