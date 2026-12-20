# Phase 1 Report — Audit, Architecture & Baseline Metrics

**Phase:** Phase 1 — Audit and Architecture (Repository Inspection Only; Zero Production Code Modified)  
**Branch:** `feature/infrapulse-production-readiness`  
**Base Commit:** `2dcc195`  
**Companion Document:** [`docs/INFRAPULSE_SYSTEM_AUDIT.md`](./INFRAPULSE_SYSTEM_AUDIT.md)

---

## 1. Phase 1 Gate Verification

Per Master Prompt Modules 0, 20, and 21, Phase 1 required inspecting the full repository before modifying code, auditing persistence, APIs, security, and baseline performance, and stopping after Phase 1 commit/push for approval prior to Phase 2 (Database Persistence).

### Repository Inspection Scope Verified
- **Root & Orchestration:** `docker-compose.yml`, `docker-compose.prod.yml`, `.env.example`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `scripts/` (empty), `README.md`, `CHANGELOG.md`.
- **Frontend (`frontend/`):** `38` pages, `package.json`, `LoginPage.tsx`, `AuthProvider.tsx`, `authService.ts`, `DashboardLayout.tsx`, `PublicVisionLayout.tsx`, `OverviewPage.tsx`, `MilestonesPage.tsx`, `QualityInspectionPage.tsx`, `EvidencePage.tsx`, `AuditTrailPage.tsx`, `AuditService.ts`, `WorkZoneMap.tsx`, `TopNavbar.tsx`, `index.html`, `nginx.conf`, `26` test suites.
- **Backend (`backend/`):** `pom.xml`, `application.yml`, `application-local.yml`, `application-test.yml`, `21` Flyway migrations (`V1__init.sql`..`V21__smartbid_procurement_module.sql`), `37` REST controllers, `SecurityConfig.java`, `CorsConfig.java`, `38` test classes.
- **AI Service (`ai-service/`):** `app/main.py` (`:8000`), `worker_kyc/main.py` (`:8001`), vision/intelligence/SmartBid routers & services, `worker_kyc/models/README.md`, `6` pytest test files (`35` tests).

---

## 2. Database & Persistence Audit

### 2.1 Profile & Driver Reality
| Profile | JDBC Target | DDL Mode | Flyway | Risk Level |
|---|---|---|---|---|
| `default` / prod (`application.yml`) | `jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:infrapulse_db}` | `validate` | `true` | Medium (PostgreSQL migrations untested in CI; prod demo seeders run) |
| `local` (`application-local.yml`) | `jdbc:h2:mem:infrapulse_local;DB_CLOSE_DELAY=-1;MODE=PostgreSQL` | `update` | `false` (`27` sequences in `INIT=`) | **CRITICAL** (data lost on every restart; diverges from Flyway SQL) |
| `test` (`application-test.yml`) | `jdbc:h2:mem:infrapulse_test` | `create-drop` | `false` | **HIGH** (`0` Testcontainers/PostgreSQL validation of `V1..V21`) |

### 2.2 Schema, Spatial & File Storage Gaps
1. **PostGIS Unused in Java Layer:** `V1__init.sql` enables `postgis`, but `pom.xml` omits `hibernate-spatial`, zero JPA entities map `geometry`/`geography` or `JSONB`, and `GeofenceVerificationService` (`L224-452`) evaluates JSON polygons in Java via Jackson ray-casting.
2. **File Storage Fragility:**
   - `StorageProvider.java` lists `S3, AZURE_BLOB`, yet only local-disk services (`LocalEvidenceStorageService`, `WorkerDocumentStorageService`, `SmartBidDocumentStorageService`) exist.
   - `docker-compose.yml` mounts **zero** persistent upload volumes; `docker-compose.prod.yml` mounts `/app/uploads/evidence` only — leaving `/app/uploads/smartbid` and `/app/uploads/workertrust` ephemeral across rebuilds.
   - `ContractIntelligenceService.java:160-168` saves metadata with unsanitized `file.getOriginalFilename()` while **never writing contract file bytes to storage**.
   - `WorkerDocumentStorageService.java:55,104-112` derives the AES-256-GCM reference key from `security.jwt.secret`, while raw worker ID/KYC files sit unencrypted on disk.
3. **Frontend Mock-Only / Disconnected Persistence:**
   - `MilestonesPage.tsx`, `QualityInspectionPage.tsx` (default `FIELD_ENGINEER` route), and `EvidencePage.tsx` perform **0 backend API calls** (relying on `localStorage` and mock arrays).
   - **Citizen Connect** lacks backend tables, migrations, entities, and endpoints completely.

---

## 3. API, Concurrency & Integration Audit

### 3.1 Authorization & Data Scoping Defects (`37` Controllers Audited)
- **SmartBid (`SmartBidController.java`):** `VENDOR` role can read competing bids' scores/validation failures/anomalies (`L405,414,423,487`), mutate anomaly reviews (`L434`), and read unscoped resource analysis, awards, and audit logs (`L444,450,582,664,672`); `recordDeviation` (`L626`) lacks contractor ownership verification.
- **WorkerTrust (`WorkerSiteAccessService.java:433-447`):** When an authenticated `VENDOR` user has `vendor == null`, access control falls through to `siteAccessRepository.findAll(...)`, exposing cross-vendor site access logs.
- **Analytics & Audit:** `VendorAnalyticsController:48-50` conflates `user.getId()` with `vendorId`; `ProjectAnalyticsController:27,39,52` exposes all projects to `VENDOR`; `AuditController:138` allows `VENDOR` to inspect any `projectId`.
- **Evidence, QA & Intelligence:** `EvidenceService:485,513` grants any `PM` access if `projectManager == null`; `AiProcessingService:232-242` bypasses ownership checks for `PM` or unlinked `VENDOR`; `QualityInspectionController`, `HumanReviewController`, `CorrectiveActionService:289`, and `PhysicalMeasurementService` lack resource-level ownership enforcement; `DefectIntelligenceController:70` permits `VENDOR` to alter defect status.
- **Milestones & Finance Bug:** `ProjectMilestoneController:83-85` drops the `projectId` request filter and invokes `getMilestones(pageable)`; Finance read endpoints omit vendor ownership scoping.

### 3.2 Concurrency, Locking & N+1 Bottlenecks
- **Optimistic/Pessimistic Locking:** `@Version` exists **only** on `Tender` & `ContractorBid`; `@Lock(PESSIMISTIC_WRITE)` exists **only** on `AuditChainHeadRepository` & `WorkZoneRepository.findByIdWithLock`.
  - **Unprotected critical races:** `WorkAssignmentService.updateStatus` omits the work-zone lock; `ProjectMilestone`, `VendorPaymentRequest`, `PaymentAuthorization`, and `TenderAward` have zero `@Version` or pessimistic locking; `AuditService.IN_MEMORY_SEQ` (`AtomicLong(1000)`) resets on reboot; `SmartBidAuditService` relies on JVM-local `synchronized` instead of DB row/advisory locks; `WorkDependencyService.createRule` lacks transitive cycle detection.
- **HikariCP Pool Starvation via Blocking AI Calls:** Six backend services call AI HTTP endpoints synchronously (`30s–60s` timeouts) inside `@Transactional` methods: `AiProcessingService.analyzeEvidence` (`30s`), `WorkerKycService.verifyWorkerPreShift` (`60s`), `ContractIntelligenceService.uploadAndExtractDocument` (`30s`), `DefectIntelligenceService.createDefect`, `NanoStudioService` (`45s`), and `SmartBidAiClient`.
- **GET Side-Effects & Unpaginated Scans:** `CommandCenterService.getOverview` runs `15+` `.findAll()` calls and mutates alert rows on `GET`; eight other analytics/portal services fetch unpaginated tables into JVM memory (`FinanceDashboardService`, `OperationalAnalyticsService`, `ProjectPerformanceAnalyticsService`, `VendorPerformanceAnalyticsService`, `WorkerAnalyticsService`, `ReportExportService`, `SmartBidAnalyticsService`, `PublicVisionPortalService.listProjects`).
- **Worker KYC Service Skew:** `application-local.yml:61` mispoints `worker-kyc.service-url` to `:8000` instead of `:8001`; `WorkerKycClient.java` defaults (`:8000`, `"dev-worker-kyc-internal-secret"`, `30s`) and `WorkerKycService.java:89` (`5MB`) disagree with `application.yml` (`:8001`, `""`, `60s`, `10MB`).

---

## 4. Security Vulnerability Summary

| ID | Severity | Vulnerability | Exact Evidence |
|---|---|---|---|
| SEC-01 | **CRITICAL** | Silent unauthenticated auto-login & offline JWT bypass | `AuthProvider.tsx:85-87` (`DEFAULT_FIELD_OPERATOR`), `authService.ts:78-84,96-119` (`simulated-jwt-*`), `LoginPage.tsx:105-151` |
| SEC-02 | **CRITICAL** | Default credentials & JWT secrets hardcoded in tracked config | `application.yml:52,58`, `application-local.yml:30,36` |
| SEC-03 | **CRITICAL** | Unauthenticated `/actuator/**` & `.anyRequest().permitAll()` outside `/api/**` | `SecurityConfig.java:63,84` |
| SEC-04 | **HIGH** | Production-active demo user seeders (`Password123!`) | `AdminBootstrapRunner` (no `@Profile`), `5 *DemoSeedRunner` (`!test`), `IntelligenceSuiteDemoSeedRunner`, `SmartBidDemoSeedRunner:467` |
| SEC-05 | **HIGH** | Cross-role / cross-vendor IDOR suite across SmartBid, WorkerTrust, QA, Analytics, Audit, Finance | `SmartBidController.java`, `WorkerSiteAccessService.java:433-447`, `VendorAnalyticsController:48-50`, `AuditController:138`, etc. |
| SEC-06 | **HIGH** | Broken UI guard & route exposure | `AuditTrailPage.tsx:228` (`hasPermission('VERIFY_AUDIT_INTEGRITY') \|\| true`), unguarded `/nano-studio` route, `TopNavbar.tsx:62` |
| SEC-07 | **MEDIUM** | Refresh cookie `.secure(false)` & empty ephemeral WorkerKYC RSA signing key | `AuthService.java:251,262`, `WorkerShiftJwtProvider.java:200-206`, `application.yml:93-95` |
| SEC-08 | **MEDIUM** | Invalid CORS `"*"` + `allowCredentials=true` (local Java & AI service) & Nginx HTTP-only + permissive CSP `'unsafe-inline'` | `application-local.yml`, `CorsConfig.java:28`, `ai-service/app/main.py`, `nginx.conf:65,108` |
| SEC-09 | **MEDIUM** | Zero auth/AI rate limiting | `PublicRateLimitFilter` covers `GET /api/public/v1/**` only |

---

## 5. Quantitative Baseline Performance & Coverage Measurements

All baseline measurements below were directly executed against the unmodified branch codebase (`2dcc195` / `feature/infrapulse-production-readiness`):

### 5.1 Backend Test & Coverage Baseline
- **Command:** `mvn -f backend/pom.xml test -B`
- **Result:** **`Tests run: 222, Failures: 0, Errors: 0, Skipped: 0`** (`04:31 min`, H2 in-memory profile, `flyway.enabled: false`).
- **JaCoCo (`0.8.12`, `689` classes analyzed, `backend/target/site/jacoco/jacoco.csv`):**
  - `INSTRUCTION`: `97,737 / 129,708` (**`75.4%`**)
  - `BRANCH`: `4,551 / 9,496` (**`47.9%`**)
  - `LINE`: `21,644 / 27,471` (**`78.8%`**)
  - `COMPLEXITY`: `7,010 / 12,621` (**`55.5%`**)
  - `METHOD`: `5,995 / 7,823` (**`76.6%`**)
- **Uncovered Critical Areas:** `0` PostgreSQL/Testcontainers Flyway checks; `0` tests under `modules/intelligence/**`; `0` concurrency race tests for awards/payments/audit chain; JaCoCo warns on JDK 26 classfile major version `70`.

### 5.2 AI Service Test Baseline (`ai-service/`)
- **Command:** `ai-service/.venv/bin/pytest ai-service/tests -v`
- **Result:** **`35 passed, 1 warning in 2.47s`** (`test_health.py`: 2, `test_intelligence.py`: 3, `test_resilience_and_security.py`: 8, `test_smartbid.py`: 3, `test_vision.py`: 9, `test_worker_kyc.py`: 10).
- **Important Caveat:** Core vision & extraction run OpenCV heuristics and UTF-8 text regex (no neural weights, no binary PDF parser); `worker_kyc/models/` contains only `README.md` (`allow_runtime_model_downloads=false`), triggering clean fail-closed fallback (`REQUIRES_MANUAL_REVIEW` / `INCONCLUSIVE`), `CPU_CLAHE_UNSHARP_FALLBACK`, and `CPU_FRAME_SEQUENCE_FALLBACK` (Python `>=3.13` skips `mediapipe`).

### 5.3 Frontend Build, Tests & Asset Baseline
- **Test Command:** `npm --prefix frontend test -- --run` -> **`26` test files passed, `222` tests passed** (`6.27s`), re-verified in Phase 1 prior to commit.
- **Build Command:** `npm --prefix frontend run build` -> `2,744` modules transformed in `3.89s`; `frontend/dist` = `9.6M`; `frontend/src/assets` = `6.0M`.
- **Bundle Bottlenecks:**
  - Single main JS chunk `index-Dgyee-yq.js`: **`3.2M`** (`3,349.49 kB` uncompressed / `820.27 kB` gzipped) due to `0` lazy routes.
  - `index-BTeLNeWo.css`: **`202K`** (`207.24 kB`).
  - Largest bundled images: `1.2M`, `1.1M`, `1.1M`, `604K`, `573K`, `471K`, `451K`, `388K` (`infrapulse-liquid-backdrop` = `162K`).

### 5.4 Verified Local Runtime Daemons During Audit
- Python AI service (`:8000`): `uvicorn app.main:app` (`task-13765`)
- Spring Boot backend (`:8080`, **`local` H2 profile**): `mvn -f backend/pom.xml spring-boot:run` (`task-14090`)
- Vite frontend dev server (`:3000`): `npm --prefix frontend run dev` (`task-14091`)

---

## 6. Phase 2 Execution Plan — Database Persistence & Storage Foundation

Upon user approval of Phase 1, Phase 2 will address persistence before security/performance hardening:

1. **Docker & Local PostgreSQL Alignment:** Provision a standard local PostgreSQL + PostGIS setup in `docker-compose.yml` and an explicit persistent dev Spring profile (retaining H2 strictly for fast isolated unit tests where warranted), verifying `V1..V21` Flyway execution cleanly from empty database.
2. **Testcontainers PostgreSQL Migration Gate:** Add `org.testcontainers:postgresql` (or verified Postgres integration profile) to execute Flyway migrations `V1..V21` in backend integration tests and CI (`ci.yml`).
3. **Production Seed Isolation:** Gate `AdminBootstrapRunner`, all five `*DemoSeedRunner` classes, `IntelligenceSuiteDemoSeedRunner`, and `SmartBidDemoSeedRunner` behind explicit `dev`/`local` profiles + `app.seed-demo-data=true` so production startup never creates known `Password123!` / default accounts.
4. **File & Object Storage Remediation:**
   - Implement S3-compatible / structured storage abstraction honoring `StorageProvider` (`LOCAL` / `S3`) while safely sanitizing filenames.
   - Persist uploaded binary bytes in `ContractIntelligenceService`.
   - Encrypt sensitive WorkerTrust KYC documents at rest with a dedicated storage key (decoupled from `security.jwt.secret`), and mount persistent volumes for `/app/uploads/smartbid` and `/app/uploads/workertrust` in Compose definitions.
5. **Convert Mock Frontend Operational Pages to Live PostgreSQL APIs:**
   - Wire `MilestonesPage.tsx` to real `/api/v1/milestones` endpoints (fixing `ProjectMilestoneController:83-85` `projectId` filter).
   - Wire `EvidencePage.tsx` to live `/api/v1/evidence` APIs (replacing Unsplash/localStorage arrays).
   - Redirect/align `QualityInspectionPage.tsx` (and `FIELD_ENGINEER` default route) to live quality inspection / human review backend APIs.
   - Remove `OverviewPage.tsx` hardcoded/fallback mock statistics and `AuditService.ts` synthetic mock injection.
   - Implement persistent **Citizen Connect** Flyway migration, entity, repository, service, and controller wired to Public Vision.
6. **SmartBid Award-to-Execution Continuity:** Extend `SmartBidExecutionTrackerService` / award flow to optionally initialize/link `WorkZone`, `WorkAssignment`, and `ProjectMilestone` baseline records consistently in one DB transaction.
7. **Post-Restart Persistence & Automated Backup Proof:** Add restart-survival integration tests and initial database backup/restore verification scripts in `scripts/`.

### Identified Risks for Phase 2
- **Local Docker/PostgreSQL Availability:** Need to verify whether Docker Desktop / Postgres daemon is running in the user's local environment before switching active dev daemons off H2.
- **H2 vs. PostgreSQL SQL Dialect Drift:** Because `V1..V21` never executed in H2-based tests (`flyway.enabled: false`), Flyway scripts may surface index/constraint/PostGIS issues when run against real PostgreSQL for the first time.
- **Frontend Test Mocking Updates:** Switching `MilestonesPage`, `EvidencePage`, `QualityInspectionPage`, and `OverviewPage` from local mocks to async backend APIs will require updating the corresponding Vitest unit suites cleanly without relaxing assertions.
