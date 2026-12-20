# InfraPulse AI — Comprehensive System & Production-Readiness Audit

**Audit Date:** 2026-12-20  
**Git Branch:** `feature/infrapulse-production-readiness` (branched from `2dcc195`)  
**Scope:** Full read-only architecture, database, API, security, frontend, AI service, CI/CD, and baseline performance inspection prior to Module 1 (Database Persistence) execution.  
**Audit Method:** Direct repository inspection, configuration and code review, and local baseline verification suites (no application code modified during Phase 1).

---

## 1. Executive Summary

InfraPulse AI is a substantial multi-module, five-portal infrastructure lifecycle management platform backed by a **Spring Boot 3.3.5 / Java 21** REST monolith (`37` controllers, `21` Flyway migrations), a **React / TypeScript / Vite** frontend (`38` pages), and a **Python / FastAPI** AI & Video KYC microservice (`ai-service/`).

While automated baseline unit/integration tests currently pass (`222` backend Maven tests across `689` analyzed classes, `35` Python AI pytest tests, and `222` frontend tests across `26` test files), the platform **is not yet production-ready** due to structural persistence gaps, authorization bypasses (IDORs), disconnected/mock-only frontend workflows, un-offloaded synchronous AI HTTP calls holding database connections, and significant documentation-versus-implementation drift across observability, storage, mapping, and automated backups.

### Top Critical Blockers Summary
1. **Ephemeral & Unverified Persistence:** `local` runs on H2 in-memory (`jdbc:h2:mem:infrapulse_local`) with `flyway.enabled: false`; CI runs H2-only with `0` PostgreSQL/Testcontainers Flyway tests; PostGIS spatial types and S3/Azure object storage are unimplemented in Java; `docker-compose.prod.yml` leaves `/app/uploads/smartbid` and `/app/uploads/workertrust` ephemeral; `ContractIntelligenceService` records paths without writing uploaded bytes to disk.
2. **Production Demo Account Seeding & Auth Weaknesses:** `AdminBootstrapRunner` lacks any `@Profile` guard (creating default `Password123!` users in `prod`); `AuthProvider.tsx:85-87` silently auto-logs in unauthenticated internal visits as `FIELD_ENGINEER`; `application.yml` & `LoginPage.tsx` embed default secrets/passwords; refresh cookie sets `.secure(false)`; zero auth rate limiting exists.
3. **Cross-Tenant & Cross-Role IDORs:** Unscoped access and mutation gaps exist in `SmartBidController.java`, `WorkerSiteAccessService.java`, `VendorAnalyticsController`, `ProjectAnalyticsController`, `AuditController`, `AiProcessingService`, `EvidenceService`, `QualityInspectionController`, `HumanReviewController`, `CorrectiveActionService`, `PhysicalMeasurementService`, `ProjectMilestoneController`, and `DefectIntelligenceController`.
4. **Disconnected Frontend & Missing Modules:** Three major operational pages (`MilestonesPage.tsx`, `QualityInspectionPage.tsx`, `EvidencePage.tsx`) operate 100% on client-side mocks/`localStorage` (`0` backend API calls); `OverviewPage.tsx` falls back silently to mock/hardcoded counts; Citizen Connect has zero backend entities/APIs; SmartBid contract awards do not auto-generate execution `WorkZone`, `WorkAssignment`, or `ProjectMilestone` rows.
5. **Runtime & Concurrency Fragility:** Synchronous AI HTTP calls (`30s–60s` timeouts) execute inside `@Transactional` blocks over HikariCP; analytical/command-center endpoints invoke unpaginated `.findAll()` aggregations; critical award and payment tables lack optimistic/pessimistic locking; WorkerKYC models (`ai-service/worker_kyc/models/`) have no weights committed and failover cleanly only to `REQUIRES_MANUAL_REVIEW` / `INCONCLUSIVE`.

---

## 2. Existing System Architecture

### 2.1 High-Level Component Topology

```text
[React + Vite SPA (:3000 / nginx :80)]
        |
        | REST (JSON + multipart/form-data) over /api/**
        v
[Spring Boot 3.3.5 API Monolith (:8080, Java 21)]
   |-- Security: Spring Security + JJWT 0.12.6 + Method/Controller Checks
   |-- Persistence: Spring Data JPA / Hibernate
   |     |-- prod/default profile: PostgreSQL + Flyway (V1..V21)
   |     |-- local/test profiles: H2 in-memory (flyway.enabled: false)
   |-- File Storage: Local Filesystem ONLY (uploads/{evidence,workertrust,smartbid})
   |-- Blocking HTTP Clients (within @Transactional services)
   |     |-- [ai-service main (:8000)] : OpenCV Vision, Regex Doc/SmartBid Intel
   |     |-- [worker-kyc (:8001 in Docker/prod, :8000 misrouted in local)]
```

### 2.2 Workspace Layout
Observed top-level directory layout:
- `frontend/` — React + TypeScript + Vite SPA + Vitest + Playwright (`.cjs` scripts + Cypress/Playwright tooling)
- `backend/` — Spring Boot 3.3.5 Maven backend + Flyway migrations + JUnit 5 suite + JaCoCo `0.8.12`
- `ai-service/` — FastAPI vision/intelligence app (`app/main.py`) + standalone Video KYC FastAPI service (`worker_kyc/main.py`) + Pytest suite (`ai-service/tests/`)
- `docs/` — Architecture, implementation plans, release/system docs
- `scripts/` — Currently **empty** (`0 .sh` files in repository)
- Root config & orchestration: `docker-compose.yml`, `docker-compose.prod.yml`, `.env.example`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `README.md`, `CHANGELOG.md`

### 2.3 Secret & Environment Hygiene Check
Verified via `git ls-files` and `ls -la`:
- Only `.env.example` templates are present/tracked.
- Zero `.env`, `.pem`, `.key`, or `.crt` credential files exist in the working tree or git index.
- However, insecure default fallback secrets and seeded credentials remain inside tracked source and YAML files (detailed in Section 7).

---

## 3. Technology Stack Assessment (Declared vs. Actually Used)

| Layer | Expected / Documented Stack | Actual Verified Implementation | Variance / Gap |
|---|---|---|---|
| **Backend Runtime** | Java 21 + Spring Boot | Spring Boot `3.3.5`, Java `21` target (Maven ran on host JDK 26; `jacoco:0.8.12` emits runtime class warning for major version 70) | Upgrade/align JaCoCo & pin CI/runtime JDK 21 |
| **Security / Auth** | Spring Security + JWT + RBAC | `spring-boot-starter-security`, JJWT `0.12.6`, 5-role model | Plaintext password/secret defaults + silent dev auto-login + IDORs |
| **Database** | PostgreSQL + PostGIS + Flyway | PostgreSQL driver + `flyway-core` + `flyway-database-postgresql`; H2 (`runtime`) used in `local` & `test` | `postgis` extension created in `V1`, **0 PostGIS spatial types/queries in Java** (`hibernate-spatial` absent) |
| **Cache / Queue** | Redis + Celery async AI workers | **Absent from `pom.xml` & Compose** | Sync HTTP inside `@Transactional`; no job broker |
| **Object Storage** | S3 / Azure Blob / MinIO | `StorageProvider.java` enum declares `S3, AZURE_BLOB` **with zero implementation** | Local disk only; partial Docker volume mounts |
| **Rate Limiting & Resilience** | Bucket4j / Resilience4j | Custom `PublicRateLimitFilter` on `GET /api/public/v1/**` only | `pom.xml` lacks Bucket4j & Resilience4j; auth/AI unthrottled |
| **API Docs** | OpenAPI / Swagger | **Absent from `pom.xml`** (SpringDoc not installed) | No machine-readable OpenAPI contract |
| **Real-Time Events** | WebSocket / STOMP / SSE | **Absent from `pom.xml`** | DB polling only (`worker_notifications`, command center alerts) |
| **Frontend Core** | React + TS + Vite + Tailwind + Router | React + TypeScript + Vite (`2744` built modules) + Lucide + Recharts + Framer Motion + i18n | Monolithic eager bundle (`3.2M` main JS chunk), 0 `React.lazy`, 0 ESLint config |
| **Frontend Maps** | MapLibre GL JS + OpenFreeMap | **Leaflet `^1.9.4`** in `WorkZoneMap.tsx` + hardcoded `tile.openstreetmap.org` | No MapLibre GL JS, no OpenFreeMap, no clustering/simplification |
| **AI Service** | Deep Learning CV + OCR + Liveness | FastAPI (`3.13.7` venv); `detection_service`, `depth_segmentation_service`, `image_quality_service` use **OpenCV heuristics only**; extractors use **UTF-8 regex** | Zero neural weights in core vision or `worker_kyc/models/`; no binary PDF parser |
| **Monitoring / TLS** | Prometheus + Grafana + HTTPS Nginx | `pom.xml` lacks `micrometer-registry-prometheus`; `nginx.conf` listens only on HTTP `:80` | Docs-only observability; no Grafana/Loki/TLS |

---

## 4. Database Architecture & Persistence Audit

### 4.1 Spring Profiles & Connection Topology
- **`application.yml` (`default` / production):** Connects to `jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:infrapulse_db}`, `ddl-auto: validate`, `flyway.enabled: true`.
- **`application-local.yml`:** Connects to `jdbc:h2:mem:infrapulse_local;DB_CLOSE_DELAY=-1;MODE=PostgreSQL`, `ddl-auto: update`, `flyway.enabled: false`, initializing 27 sequences via `INIT=`. Also sets `cors.allowed-origins: "*"` conflicting with `CorsConfig.java:28` (`allowCredentials(true)`).
- **`application-test.yml`:** Connects to `jdbc:h2:mem:infrapulse_test`, `ddl-auto: create-drop`, `flyway.enabled: false`.

### 4.2 Schema & Migration Integrity (`21` Flyway Scripts)
- Migrations span `V1__init.sql` through `V21__smartbid_procurement_module.sql`.
- `V1__init.sql` executes `CREATE EXTENSION IF NOT EXISTS postgis`.
- **Actual column mapping in JPA entities:** Zero entities use PostGIS `geometry`/`geography` or `hibernate-spatial`, zero use `JSONB`, zero use `@Lob`/`BYTEA`. Structured payloads and polygons use `columnDefinition = "TEXT"`, spatial coordinates use `NUMERIC`/`DOUBLE PRECISION`, and monetary figures appropriately use `NUMERIC(15,2)` / `NUMERIC(18,2)`.
- `GeofenceVerificationService` (`L224-452`) deserializes stored polygon JSON strings in Java using Jackson and evaluates point-in-polygon via ray-casting rather than PostGIS `ST_Contains` / GIST spatial indexing.
- **Zero CI PostgreSQL validation:** All 30 `@SpringBootTest` backend test suites run against H2 with `flyway.enabled: false`. Actual Flyway execution across `V1..V21` against PostgreSQL is untested in CI.

### 4.3 Startup Data Seeding Risks
- `AdminBootstrapRunner` (`@Order(1)`) has **no `@Profile` annotation**, meaning it executes in `prod` as well as dev/local and seeds `admin@infrapulse.gov.in` plus 4 role accounts with default password `Password123!`.
- Five `*DemoSeedRunner` classes are annotated `@Profile("!test")`, allowing demo seed execution in `prod`.
- `IntelligenceSuiteDemoSeedRunner` lacks an `app.seed-demo-data` guard.
- `SmartBidDemoSeedRunner` (`L467`) creates 3 additional demo vendor logins with `Password123!`.

### 4.4 File & Document Persistence Audit
| Storage Component | Storage Target | Compose Persistence (`docker-compose.prod.yml`) | Issues Found |
|---|---|---|---|
| `LocalEvidenceStorageService` | `uploads/evidence` | Mounted volume (`/app/uploads/evidence`) | Local disk only; `S3`/`AZURE_BLOB` unimplemented |
| `WorkerDocumentStorageService` | `uploads/workertrust` | **NOT mounted in prod Compose** (ephemeral) | Raw worker KYC/ID files stored **unencrypted** on disk; `encryptedReference` derives AES-256-GCM key (`L55, 104-112`) from `security.jwt.secret` |
| `SmartBidDocumentStorageService` | `uploads/smartbid` | **NOT mounted in prod Compose** (ephemeral) | Tender & bid files lost on container recreation |
| `ContractIntelligenceService` | Metadata path only (`L160-168`) | **Bytes never written to disk** | Stores `storagePath` with unsanitized `file.getOriginalFilename()`; file content is discarded |
| `docker-compose.yml` (dev) | None mounted | **0 upload volumes mounted** | All uploads ephemeral |

---

## 5. Five-Portal Role & Module Architecture

InfraPulse maintains exactly five internal portals plus the unauthenticated Public Vision portal (`/public`):

1. **Platform Admin (`ADMIN`)** — Global governance, command center, project/vendor allocation, SmartBid tender publication & contract award, WorkerTrust approval oversight, intelligence suite, audit ledger.
2. **Project Manager (`PROJECT_MANAGER`)** — Project/zone coordination, dependency DAG clearance, human QA review, corrective action oversight, SmartBid technical evaluations.
3. **Vendor Contractor (`VENDOR`)** — SmartBid tender discovery & bidding, awarded project tracking, WorkerTrust roster & Video KYC submission, work order execution, evidence submission.
4. **Field QA Engineer (`FIELD_ENGINEER`)** — Default route currently points to **mock** `QualityInspectionPage.tsx`! Real backend capabilities live in `/human-review`, `/corrective-actions`, `WorkAssignmentDetailPage`, physical measurements, and SmartBid site feasibility.
5. **Finance Officer (`FINANCE`)** — Vendor agreements, payment requests, milestone verifications, payment authorizations, financial dashboard analytics, SmartBid financial bid review.
6. **Public Portal (`/public` — non-role access)** — Read-only published infrastructure transparency portal (`PublicPortalController` / `PublicVisionPortalService`), lacking Citizen Connect grievance write endpoints.

---

## 6. Backend API & Integration Inventory

The backend exposes **37 REST controllers** under `/api/**` and `/actuator/**`. Because of the `37` controllers observed, key architectural groups and verified problem controllers are cataloged below:

### 6.1 Core Operational & Portal Controllers (Verified Highlights & Issues)
- **Authentication & Users:** Login, JWT issuance, HTTP-only refresh cookie (`AuthService.java:251,262` sets `.secure(false)`), registration/role management.
- **Projects, Vendors, Work Zones & Dependencies:**
  - `ProjectService`, `VendorService`, `WorkZoneService`, `WorkDependencyService`, `WorkAssignmentService`
  - **Issues:** `WorkAssignmentService.updateStatus` bypasses `WorkZoneRepository.findByIdWithLock`; `WorkDependencyService.createRule` lacks transitive cycle detection; per-row N+1 queries inside list enrichment loops.
- **SmartBid Procurement (`SmartBidController.java`):**
  - Exposes tender lifecycle, bids, technical/financial evaluations, anomaly detection, resource reality checks, awards, execution tracking, and audit events.
  - **Critical IDORs:** `L405, 414, 423, 487` let `VENDOR` (`SMARTBID_VIEW`) read competitors' evaluation scores, validation failures, anomaly counts & AI insights; `L434` lets `VENDOR` (`SMARTBID_BID_SUBMIT`) mutate anomaly reviews (`reviewAnomaly`); `L444, 450, 582, 664, 672` allow unscoped vendor access to resource analysis, award lists, and audit events; `L626` `recordDeviation` lacks ownership checks.
  - **Execution Gap:** `SmartBidExecutionTrackerService.createOrLinkExecutionBaseline` links `Project`/`ProjectVendor`/`VendorAgreement`/`BidExecutionBaseline`, but does **not** automatically generate execution `WorkZone`, `WorkAssignment`, or `ProjectMilestone` rows.
- **WorkerTrust & Video KYC (`WorkerSiteAccessService`, `WorkerKycService`, `WorkerKycClient`, `WorkerShiftJwtProvider`):**
  - **Leak:** `WorkerSiteAccessService.java:433-447` falls through to `siteAccessRepository.findAll(...)` when a logged-in `VENDOR` has `vendor == null`.
  - **Key Volatility:** Empty `WORKER_AUTH_PRIVATE_KEY_PEM` (`application.yml:93-95`) causes `WorkerShiftJwtProvider.java:200-206` to generate volatile ephemeral RSA keys per boot, invalidating active shift tokens across restarts.
  - **Misaligned Config Defaults:** `application-local.yml:61` points `worker-kyc.service-url` to `:8000` (main `ai-service` app without KYC deps) instead of `:8001` (`worker_kyc/main.py`). `WorkerKycClient.java` defaults (`:8000`, `"dev-worker-kyc-internal-secret"`, `30s`) conflict with `application.yml` (`:8001`, `""`, `60s`), and `WorkerKycService.java:89` (`5MB` upload limit) disagrees with `application.yml` (`10MB`).
- **Evidence, AI Vision & Quality Assurance (`EvidenceService`, `AiProcessingService`, `QualityInspectionController`, `HumanReviewController`, `CorrectiveActionService`, `PhysicalMeasurementService`):**
  - **RBAC Gaps:** `AiProcessingService:232-242` skips authorization check for `PM` or unlinked `VENDOR`; `EvidenceService:485,513` grants any `PM` access when `projectManager == null`; `QualityInspectionController`, `HumanReviewController`, `CorrectiveActionService:289`, and `PhysicalMeasurementService` omit user/project ownership checks.
- **Finance & Milestones (`ProjectMilestoneController`, `VendorAgreementController`, `PaymentAuthorizationController`, `VendorPaymentRequestService`):**
  - **Functional Bug:** `ProjectMilestoneController:83-85` ignores the supplied `projectId` filter and calls `getMilestones(pageable)`.
  - **RBAC & Locking Gaps:** Finance read endpoints (`VendorAgreementController`, `ProjectMilestoneController`, `PaymentAuthorizationController`) omit vendor ownership scoping; `ProjectMilestone`, `VendorPaymentRequest`, `PaymentAuthorization`, and `TenderAward` lack `@Version` or pessimistic locking.
- **Analytics, Command Center & Audit (`CommandCenterService`, `FinanceDashboardService`, `OperationalAnalyticsService`, `ProjectPerformanceAnalyticsService`, `VendorPerformanceAnalyticsService`, `WorkerAnalyticsService`, `ReportExportService`, `SmartBidAnalyticsService`, `VendorAnalyticsController`, `ProjectAnalyticsController`, `AuditController`, `AuditService`, `SmartBidAuditService`):**
  - **Scoping Leaks:** `VendorAnalyticsController:48-50` compares `user.getId()` against `vendorId`; `ProjectAnalyticsController:27,39,52` exposes all projects to `VENDOR`; `AuditController:138` lets `VENDOR` query activity for any `projectId`.
  - **GET Side-Effects & Broken Sequences:** `CommandCenterService.getOverview` performs `15+` `.findAll()` queries and writes alert rows during a `GET` request; `AuditService.IN_MEMORY_SEQ` (`AtomicLong(1000)`) resets on reboot; `SmartBidAuditService` uses JVM-local `synchronized` locking only.
- **Intelligence Suite & Public Portal (`ContractIntelligenceService`, `DefectIntelligenceController`, `NanoStudioService`, `PublicPortalController`):**
  - **RBAC & Persistence Gaps:** `DefectIntelligenceController:70` permits `VENDOR` to mutate defect status; `modules/intelligence/**` has `0` dedicated unit/integration tests; `ContractIntelligenceService` drops uploaded binary bytes; `PublicVisionPortalService.listProjects` calls `findAll()` and slices in Java memory.
  - **Missing Backend Module:** Citizen Connect civic grievance/issue submission has no backend entities, Flyway tables, or REST endpoints.

---

## 7. Security Audit Findings

| Severity | Finding | Verified Location | Risk |
|---|---|---|---|
| **CRITICAL** | Unprotected `/actuator/**` | `SecurityConfig.java:63` | Exposes heapdump/env/beans/health metadata unauthenticated |
| **CRITICAL** | `.anyRequest().permitAll()` outside `/api/**` + insecure local CORS (`"*"` + `allowCredentials(true)`) | `SecurityConfig.java:84`, `application-local.yml`, `CorsConfig.java:28` | Surface exposure outside `/api/**`; invalid CORS spec combo |
| **CRITICAL** | Hardcoded default JWT secret & admin password in YAML + plaintext demo creds in frontend bundle | `application.yml:52,58`, `application-local.yml:30,36`, `authService.ts:78-84`, `LoginPage.tsx:105-151` | Token forgery if env unset; credential leakage in client JS |
| **CRITICAL** | Offline authentication bypass (`simulated-jwt-*`) & silent `DEFAULT_FIELD_OPERATOR` auto-login on unauthenticated visits | `authService.ts:96-119`, `AuthProvider.tsx:85-87` | Client-side impersonation / unauthenticated internal entry |
| **HIGH** | Production seeding without profile/flag guards | `AdminBootstrapRunner` (`@Order(1)`, no `@Profile`), 5 `*DemoSeedRunner` (`!test`), `IntelligenceSuiteDemoSeedRunner`, `SmartBidDemoSeedRunner:467` | Known `Password123!` / `Admin@InfraPulse2025!` accounts active in `prod` |
| **HIGH** | Multi-module IDORs (SmartBid competitor leaks/mutations, WorkerTrust `vendor==null` `findAll`, Analytics, QA, Audit, Finance, Defect status mutation) | `SmartBidController.java`, `WorkerSiteAccessService.java:433-447`, `VendorAnalyticsController:48-50`, `ProjectAnalyticsController`, `AuditController:138`, `DefectIntelligenceController:70`, QA/Finance services | Cross-vendor data exfiltration and unauthorized state transitions |
| **HIGH** | Unconditional audit UI guard & unguarded `/nano-studio` route + unguarded Quick Jump | `AuditTrailPage.tsx:228` (`hasPermission(...) \|\| true`), router config, `TopNavbar.tsx:62` | Privilege escalation in UI navigation |
| **MEDIUM** | Refresh token cookie hardcoded `.secure(false)` | `AuthService.java:251,262` | Cookie exposed over plain HTTP |
| **MEDIUM** | Zero auth / AI rate limiting | Missing outside `PublicRateLimitFilter` (`GET /api/public/v1/**` only) | Brute-force login & AI DoS exposure |
| **MEDIUM** | Unencrypted Worker KYC files on disk + AES reference key derived from JWT secret | `WorkerDocumentStorageService.java:55,104-112` | PII exposure on host disk & key coupling |
| **MEDIUM** | Nginx CSP permits `'unsafe-inline'` while blocking `index.html:23-25` Google Fonts + HTTP-only (`:80`) | `nginx.conf:65`, `index.html:23-25`, no TLS listener | XSS surface & broken external font policy in containerized prod |
| **MEDIUM** | AI service default CORS `"*"` with `allow_credentials=True` | `ai-service/app/main.py` | Misconfigured cross-origin policy |

---

## 8. Feature Implementation Status Matrix (`38` Frontend Pages & `ai-service`)

| Feature / Area | Actual Status | Evidence & Specific Gaps |
|---|---|---|
| **Authentication & 5-Portal Routing** | **Implemented (with dev fallbacks)** | Real Spring Security + JJWT backend, polluted by `AuthProvider.tsx:85-87` silent auto-login & `authService.ts` simulated JWT fallback |
| **Project / Vendor / Zone / Dependency DAG** | **Implemented** | Backed by DB + ray-casting geofence, but missing `updateStatus` pessimistic zone locks and transitive cycle checks |
| **SmartBid Tendering & Bid Evaluation** | **Implemented (IDOR & execution gaps)** | Backend + frontend wizard/bid/evaluation flows live; leaks competitor scores to `VENDOR`; lacks auto-creation of zones/assignments/milestones on award |
| **WorkerTrust & Video KYC** | **Implemented (weights absent, config skew)** | `worker_kyc/main.py` on `:8001` cleanly fails closed (`REQUIRES_MANUAL_REVIEW` / `INCONCLUSIVE`) without ONNX/MediaPipe weights; `application-local.yml:61` misroutes to `:8000`; `esrgan` uses `CPU_CLAHE_UNSHARP_FALLBACK`; Python `>=3.13` skips `mediapipe` -> `CPU_FRAME_SEQUENCE_FALLBACK` |
| **AI Vision Inspection (`detection`, `depth`, `quality`)** | **Heuristic-Only (no ML weights)** | `ai-service` vision services execute deterministic OpenCV image heuristics; zero neural weights loaded |
| **Contract & SmartBid Doc Intelligence** | **Regex-Only & Broken Binary Storage** | UTF-8 regex text matching only (no PDF binary parser); `ContractIntelligenceService:160-168` drops uploaded file bytes |
| **Milestones UI (`MilestonesPage.tsx`)** | **100% Mock / Disconnected** | Uses `localStorage` + `mockMilestones` (`0` backend calls) despite live `/api/v1/milestones` backend controller |
| **Quality Inspection (`QualityInspectionPage.tsx`)** | **100% Mock / Disconnected** | Default `FIELD_ENGINEER` route! Uses `mockInspections`/`localStorage`; real backend QA lives in `/human-review` & `/corrective-actions` |
| **Evidence UI (`EvidencePage.tsx`)** | **100% Mock / Disconnected** | Uses client `mockEvidence`, `localStorage`, and Unsplash preset images (`0` backend calls) |
| **Command Center & Analytics (`OverviewPage.tsx`)** | **Hybrid / Silent Fallback** | `OverviewPage.tsx:390-391` hardcodes pending milestone/payment counts from `mockMilestones` and masks errors with `FALLBACK_*`; `AuditTrailPage.tsx:146-156` hardcodes `'2026-11-20'`; `AuditService.ts` injects synthetic mock events on empty backend response |
| **Public Vision** | **Read-Only Implemented** | `PublicPortalController` & `PublicVisionLayout` functional using real DB published records |
| **Citizen Connect** | **Missing Backend** | Mentioned in docs/UI flows; `0` DB migrations, entities, or REST APIs |
| **Infrastructure Map (`WorkZoneMap.tsx`)** | **Leaflet + Raw OSM** | Uses `leaflet ^1.9.4` + hardcoded `tile.openstreetmap.org` (no MapLibre GL JS, no OpenFreeMap, no clustering) |
| **Monitoring, Backups & HTTPS TLS** | **Docs-Only / Absent** | Zero Prometheus (`micrometer-registry-prometheus` absent), zero Grafana/Loki, zero `.sh` backup scripts (`scripts/` empty), zero nginx TLS `:443` |

---

## 9. Baseline Performance, Bundle & AI Concurrency Observations

- **Database Connection Pool Exhaustion Risk:** `AiProcessingService.analyzeEvidence` (`30s`), `WorkerKycService.verifyWorkerPreShift` (`60s`), `ContractIntelligenceService.uploadAndExtractDocument` (`30s`), `DefectIntelligenceService.createDefect`, `NanoStudioService` (`45s`), and `SmartBidAiClient` issue **synchronous blocking HTTP requests inside `@Transactional` methods**, holding limited HikariCP connections (`max 10`) open during inference.
- **Unpaginated `findAll()` & N+1 Loops:** `CommandCenterService.getOverview` (`15+` `.findAll()` calls), `FinanceDashboardService`, `OperationalAnalyticsService`, `ProjectPerformanceAnalyticsService`, `VendorPerformanceAnalyticsService`, `WorkerAnalyticsService`, `ReportExportService`, `SmartBidAnalyticsService`, and `PublicVisionPortalService.listProjects` fetch full tables into JVM memory. Per-row N+1 queries occur in `ProjectService`, `VendorService`, `WorkZoneService`, `HumanReviewService`, `VendorPaymentRequestService`, and `ProjectMilestoneService`.
- **FastAPI Event-Loop Blocking:** `ai-service/app/api/inference.py`, `intelligence.py`, and `smartbid.py` declare `async def` handlers that invoke CPU-bound OpenCV/regex logic directly on the event loop instead of offloading via `asyncio.to_thread` or worker queues (only `worker_kyc` uses `asyncio.to_thread` with timeout guards). Unused `.env.example` knobs (`AI_SERVICE_WORKERS=4`, `MAX_IMAGE_UPLOAD_BYTES`, `INFERENCE_TIMEOUT_SECONDS`) are ignored by the FastAPI services.
- **Monolithic Frontend Bundle & Large Static Assets:** `0` lazy routes (`React.lazy`/`Suspense` absent) cause all `38` pages to bundle into `index-Dgyee-yq.js` (**`3.2M` / `3,349.49 kB`**, gzipped `820.27 kB`), alongside `6.0M` of uncompressed raster imagery in `frontend/src/assets` (largest: `1.2M`, `1.1M`, `1.1M`, `604K`, `573K`, `471K`, `451K`, `388K`).
- **Nginx Proxy Mismatch:** `nginx.conf:108` proxies `/ai/`, while `frontend/src/services/api.ts` defaults AI traffic to `/ai-api`.

---

## 10. Technical Debt & Code Quality Observations

- **UI Resilience Gaps:** `0` React Error Boundaries across the 38-page SPA; ~`25` native browser `alert`/`confirm`/`prompt` blocking dialogs remain in UI workflows.
- **Tooling & CI Blind Spots:** Zero ESLint configuration in `frontend/`; CI (`ci.yml`) runs H2-only tests (`flyway.enabled: false`), omits Playwright E2E, uses Python `3.12` (vs `3.11` in `release.yml`) without testing `worker_kyc/requirements.txt`, ignores high vulnerabilities via `npm audit --audit-level=high || true`, and lacks Trivy/Gitleaks secret/container scans. `release.yml` fails unless a matching `docs/RELEASE_NOTES_<tag>.md` file exists and pushes no Docker images.
- **Test Gaps:** `0` PostgreSQL/Testcontainers Flyway migration tests in Java; `0` dedicated unit/integration tests under `backend/src/main/.../modules/intelligence/**`; `0` concurrency/optimistic-locking race tests for tender awards, payment approvals, or audit sequence persistence (`AuditService.IN_MEMORY_SEQ` resets on boot).

---

## 11. Prioritized Remediation Sequence & Architecture Roadmap

To transform InfraPulse AI without disrupting existing five-portal functionality, remediation will execute sequentially with isolated verification gates per phase:

1. **Phase 2 — Database Persistence & Storage Foundation:** Switch local/prod profiles cleanly to persistent PostgreSQL + Flyway validation (`V1..V21` verified via Testcontainers/PostgreSQL); eliminate unguarded `prod` demo seeders (`AdminBootstrapRunner` / `*DemoSeedRunner`); persist Contract PDFs safely; mount all container upload volumes and build S3-compatible abstraction; convert `EvidencePage`, `MilestonesPage`, `QualityInspectionPage`, and Citizen Connect from mocks to persistent PostgreSQL APIs; remove `OverviewPage` & `AuditService` mock fallbacks.
2. **Phase 3 — Backend Authorization, Concurrency & Async AI Decoupling:** Fix all SmartBid/WorkerTrust/Analytics/QA/Finance/Audit IDORs; fail closed on missing secrets; remove silent frontend auto-login & offline JWT bypass; restrict `/actuator/**` and secure refresh cookies; add `@Version`/pessimistic locks on payments, awards, work zones, and DB-backed audit sequence; replace synchronous `@Transactional` HTTP AI calls with async job orchestration + Hikari protection + SQL aggregation / N+1 fixes.
3. **Phase 4 — Frontend Code Splitting, Map & Asset Optimization:** Add `React.lazy`/`Suspense` route splitting to cut the `3.2M` JS chunk; add React Error Boundaries and replace native `alert/confirm/prompt` dialogs; optimize heavy JPEGs to WebP/AVIF; align `nginx.conf` (`/ai-api`, CSP, TLS ready) and harden Leaflet/map tile fallback or MapLibre upgrade.
4. **Phase 5 — AI Service & Video KYC Stabilization:** Offload CPU-bound OpenCV/regex inference from the FastAPI event loop (`asyncio.to_thread`/worker queue); align `:8001` vs `:8000`, timeouts, and upload-size caps; enforce `AI_SERVICE_WORKERS` & CORS hardening; integrate real PDF text extraction for Contract/SmartBid documents and explicit model-readiness telemetry for WorkerKYC.
5. **Phase 6 — Observability, Automated Backups, CI/CD & Full E2E Verification:** Add Micrometer/Prometheus metrics, correlation IDs, backup/restore scripts in `scripts/`, Playwright + PostgreSQL Testcontainers CI gates, security scanning, and full cross-portal release readiness checks.
