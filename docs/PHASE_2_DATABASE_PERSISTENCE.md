# Phase 2 Report — Database Persistence & Storage Foundation

**Branch:** `feature/infrapulse-production-readiness`  
**Base Commit:** `5f70b69` (Phase 1 System Audit)  
**Phase Status:** **Complete (Pending User Review Before Phase 3)**

---

## 1. Objectives Delivered

Phase 2 focused strictly on transforming application persistence, file/object storage, environment separation, and mock-disconnected UI modules into real database-backed workflows without altering core 5-portal business rules.

### 1.1 PostgreSQL + PostGIS Multi-Environment Profile Separation
- **`application-local.yml`:** Migrated from ephemeral `jdbc:h2:mem:infrapulse_local` to **PostgreSQL (`jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:infrapulse_db}`, `ddl-auto: validate`, `flyway.enabled: true`)** with `worker-kyc.service-url` aligned to `:8001`.
- **`application-local-h2.yml`:** Added an explicit standalone developer fallback using **persistent file-backed H2** (`jdbc:h2:file:./data/infrapulse_local;MODE=PostgreSQL;AUTO_SERVER=TRUE`) for workstations without Docker/PostgreSQL running.
- **`application-staging.yml` & `application-prod.yml`:** Added explicit deployment profiles enforcing `ddl-auto: validate`, `flyway.enabled: true`, `app.seed-demo-data: false`, `security.bootstrap.enabled: false`, and mandatory `workertrust.storage.encryption-key`.
- **`application.yml`:** Set `app.seed-demo-data: ${APP_SEED_DEMO_DATA:false}` and configured external storage keys (`workertrust.storage.*`, `contract.storage.*`, `evidence.storage.s3.*`).
- **`application-test-seeded.yml` & `FullWebsiteSeededAuditTest.java`:** Isolated the seeded integration sweep cleanly on its dedicated test profile without impacting PostgreSQL defaults.

### 1.2 Flyway Migration `V22` & PostgreSQL Validation Gate
- Added [`V22__production_readiness_persistence.sql`](../backend/src/main/resources/db/migration/V22__production_readiness_persistence.sql):
  - `citizen_reports` table + `citizen_report_seq` + status/priority `CHECK` constraints + indexes (`status`, `category`, `pin_code`, `public_profile_id`, `project_id`).
  - `stored_file_objects` registry + `file_object_seq` + provider/classification constraints + module/project/SHA-256 indexes.
- Added Testcontainers PostgreSQL + PostGIS dependencies to `backend/pom.xml` (`junit-jupiter`, `postgresql`) and [`FlywayPostgresMigrationIntegrationTest.java`](../backend/src/test/java/com/infrapulse/persistence/FlywayPostgresMigrationIntegrationTest.java) to execute `V1..V22` against `postgis/postgis:16-3.4-alpine` in Docker/CI (`.github/workflows/ci.yml`), paired with offline classpath validation in [`FlywaySqlMigrationIntegrityTest.java`](../backend/src/test/java/com/infrapulse/persistence/FlywaySqlMigrationIntegrityTest.java).
- Added SHA-256 checksum-verified PostgreSQL backup/restore scripts: [`scripts/backup-postgres.sh`](../scripts/backup-postgres.sh) and [`scripts/restore-postgres.sh`](../scripts/restore-postgres.sh).

### 1.3 Production Seeder Isolation
- **`AdminBootstrapRunner.java`:** Refuses bootstrapping the default `Admin@InfraPulse2025!` password when `prod` or `staging` profiles are active, and restricts `Password123!` demo role creation strictly to `app.seed-demo-data=true` outside `prod`/`staging`.
- **All 5 `*DemoSeedRunner` classes** (`ProjectVendorDemoSeedRunner`, `WorkerTrustDemoSeedRunner`, `IntelligenceSuiteDemoSeedRunner`, `PublicVisionDemoSeedRunner`, `SmartBidDemoSeedRunner`): Switched from `@Profile("!test")` to `@Profile("!prod & !staging & !test")` and defaulted `@Value("${app.seed-demo-data:false}")`, closing the unguarded gap previously present in `IntelligenceSuiteDemoSeedRunner`.

### 1.4 File & Object Storage Hardening
- **`S3CompatibleEvidenceStorageService.java`:** Implemented AWS Signature V4 (`HttpClient` + `HMAC-SHA256`) object storage implementation of `EvidenceStorageService` activated when `evidence.storage.provider=S3`, alongside `@ConditionalOnProperty` `LOCAL` mode on `LocalEvidenceStorageService`.
- **`FileRegistryService.java` & `StoredFileObject.java`:** Persists unified file catalog metadata (`storage_provider`, `storage_key`, `sha256_checksum`, `related_module`, `access_classification`, `encrypted_at_rest`) into PostgreSQL across Evidence, SmartBid, WorkerTrust, and Contract documents.
- **`ContractDocumentStorageService.java` & `ContractIntelligenceService.java` / `ContractIntelligenceController.java`:** Contract uploaded binaries (`file` or UTF-8 `textFallback`) are now persisted to disk with traversal-safe filenames and exposed for authenticated download at `GET /api/v1/intelligence/contracts/documents/{documentId}/download`.
- **`WorkerDocumentStorageService.java`:** Decoupled AES-256-GCM encryption keys from `security.jwt.secret`, failing closed in `staging`/`prod` when `WORKERTRUST_STORAGE_ENCRYPTION_KEY` is blank, and encrypting stored worker documents at rest (`IPENC01` magic header + 12-byte random IV + AES-256-GCM) with transparent decryption on retrieval.
- **`docker-compose.yml` & `docker-compose.prod.yml` & `.env.example`:** Mounted persistent volumes across all four document/media stores (`/app/uploads/evidence`, `/app/uploads/workertrust`, `/app/uploads/smartbid`, `/app/uploads/contracts`).

### 1.5 Citizen Connect & SmartBid Award-to-Execution Continuity
- **Citizen Connect Persistence (`modules/publicvision/`):** Implemented `CitizenReport` entity, `CitizenReportRepository`, `CitizenConnectService`, public submission/anonymous tracking endpoints (`POST /api/public/v1/citizen-reports`, `GET /api/public/v1/citizen-reports`, `GET /api/public/v1/citizen-reports/{reportCode}` permitted in `SecurityConfig` and protected by `PublicRateLimitFilter`), internal triage controller (`GET /api/v1/citizen-reports`, `PATCH /api/v1/citizen-reports/{reportId}/status`), and frontend [`CitizenConnectSection.tsx`](../frontend/src/components/publicvision/CitizenConnectSection.tsx) wired into `PublicLandingPage.tsx`.
- **SmartBid Award Execution Auto-Provisioning (`SmartBidExecutionTrackerService.java`):** Automatically provisions an initial baseline `WorkZone`, `WorkAssignment`, and balanced sequential `ProjectMilestone` rows (summing exactly to `award.approvedAmount`) inside the award execution transaction when absent.

### 1.6 Mock-Free Frontend Conversions & Bug Fixes
- **`ProjectMilestoneController.java` (`L83-85`) & `ProjectMilestoneService.java`:** Fixed `?projectId=...` query parameter being ignored.
- **`EvidenceController.java` & `QualityInspectionController.java`:** Exposed `GET /api/v1/evidence` and `GET /api/v1/quality/assessments` filtered search endpoints.
- **`MilestonesPage.tsx` & `milestoneService.ts`:** Replaced `mockMilestones` / `localStorage` with live backend milestone loading, server-side eligibility checks, vendor payment request submission, and authorized escrow release actions.
- **`EvidencePage.tsx` & `evidenceService.ts`:** Replaced `mockEvidence` / Unsplash preset URLs / `localStorage` with live PostgreSQL evidence listing, authorized blob preview loading, multipart file uploads tied to active `WorkAssignment` rows, server SHA-256 verification, and QA review persistence.
- **`QualityInspectionPage.tsx` & `qualityService.ts`:** Replaced `mockInspections` / `localStorage` side-effects with live `/v1/quality/assessments` + `/v1/human-reviews/assessment/{id}` backend workflows.
- **`OverviewPage.tsx`, `auditService.ts`, and `AuditTrailPage.tsx`:** Removed `mockMilestones` / `FALLBACK_*` / synthetic audit mock injection and hardcoded `'2026-11-20'` presets, replacing silent fallback masks with explicit recoverable error + retry UI.

---

## 2. Verification Summary

| Suite / Tool | Command | Observed Result |
|---|---|---|
| **Backend Full Maven Suite** | `mvn -f backend/pom.xml test -B` | `Tests run: 231, Failures: 0, Errors: 0, Skipped: 1` (`04:18 min`, `706` classes analyzed). *1 skipped (`FlywayPostgresMigrationIntegrationTest`) because Docker daemon is not running on this local workstation; executes against Docker PostGIS in CI.* |
| **Frontend TypeScript Check** | `frontend/node_modules/.bin/tsc -p frontend/tsconfig.json --noEmit` | Exit `0` (`0` errors) |
| **Frontend Vitest Suite** | `npm --prefix frontend test -- --run` | `27` test files passed, **`226` tests passed** (`5.95s`) |
| **Frontend Production Build** | `npm --prefix frontend run build` | `2,743` modules transformed in `4.01s` |
| **AI Service Pytest Suite** | `ai-service/.venv/bin/pytest ai-service/tests -v` | **`35` passed, `1` warning** (`2.47s`) |
| **Backup/Restore Script Syntax** | `bash -n scripts/backup-postgres.sh scripts/restore-postgres.sh` | Exit `0` |

---

## 3. Ready for Phase 3

Upon user approval, **Phase 3 (Backend Authorization, Concurrency & Async AI Decoupling)** will remediate the Phase 1 IDORs across SmartBid, WorkerTrust, Analytics, QA, Audit, and Finance, enforce fail-closed JWT/cookie security, add optimistic/pessimistic locks on payment/award/work-zone flows, eliminate N+1 queries, and decouple blocking AI HTTP calls from `@Transactional` database transactions.
