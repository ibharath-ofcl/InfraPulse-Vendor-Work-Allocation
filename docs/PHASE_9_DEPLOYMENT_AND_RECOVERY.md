# Phase 9 — Deployment Hardening, Nginx SSE Alignment, PostgreSQL Least-Privilege & UI Mock Removal

**Branch:** `feature/infrapulse-production-readiness`  
**Phase Status:** Completed & Verified  

---

## 1. Container, Nginx SSE & PostgreSQL Least-Privilege Hardening

### 1.1 Docker Build Context & Container Hardening
- **Build Context Exclusions**: Created [`.dockerignore`](../.dockerignore), [`backend/.dockerignore`](../backend/.dockerignore), [`frontend/.dockerignore`](../frontend/.dockerignore), and [`ai-service/.dockerignore`](../ai-service/.dockerignore) to exclude `node_modules/`, `dist/`, `target/`, `.venv/`, `__pycache__/`, `.pytest_cache/`, `.env*`, local keys/dumps, and `uploads/` from image build contexts.
- **[`backend/Dockerfile`](../backend/Dockerfile)**: Updated non-root `infrapulse` directory setup to create `/app/uploads/evidence`, `/app/uploads/workertrust`, `/app/uploads/smartbid`, and `/app/uploads/contracts`, and added an explicit `HEALTHCHECK` probing `/api/health`.
- **[`frontend/Dockerfile`](../frontend/Dockerfile)**: Aligned builder image from `node:20-alpine` to `node:22-alpine` (matching GitHub Actions CI & release pipelines) and added a `HEALTHCHECK` against `/nginx-health`.
- **[`backend/src/main/resources/application-staging.yml`](../backend/src/main/resources/application-staging.yml)**: Added `smartbid.storage.local-dir` and `contract.storage.local-dir` overrides matching `application-prod.yml` and Docker Compose volume mounts.

### 1.2 Nginx Server-Sent Events (SSE) & Header Inheritance (`frontend/nginx.conf`)
- Added dedicated `location = /api/v1/notifications/stream` upstream proxy block before `/api/` with:
  - `proxy_http_version 1.1`, empty `Connection ''`, `proxy_buffering off;`, `proxy_cache off;`, `chunked_transfer_encoding on;`
  - Extended `proxy_read_timeout 3600s;` and `proxy_send_timeout 3600s;` plus `X-Accel-Buffering no` header so Stage 7 real-time notifications do not buffer or drop prematurely at 75s behind Nginx.
- Re-applied `X-Frame-Options`, `X-Content-Type-Options`, and `Referrer-Policy` headers on `location = /index.html` and the static bundle cache `location` block (preventing Nginx child `add_header` shadowing) and added `X-Request-ID $request_id` header propagation across `/api/`, `/ai-api/`, and `/ai/`.

### 1.3 Least-Privilege PostgreSQL Bootstrap (`scripts/postgres/init-least-privilege.sql`)
- Added idempotent SQL bootstrap provisioning PostGIS/pgcrypto extensions and enforcing non-superuser runtime role `infrapulse_app` (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOREPLICATION`, `CONNECTION LIMIT 64`) with schema/table/sequence DML grants in `public` aligned with `.env.example` and `docker-compose.prod.yml`.

---

## 2. Production UI Code Quality & Fallback/Mock Removal (Module 18)

Eliminated all remaining imports from `frontend/src/data/mock*` and `frontend/src/data/fallback*` across non-test UI source files (`src/pages`, `src/components`, `src/layouts`):

- **[`TopNavbar.tsx`](../frontend/src/components/layout/TopNavbar.tsx)**: Removed `FALLBACK_PROJECTS` seed/catch fallback in header project selector and Cmd+K search.
- **[`VendorPerformancePreview.tsx`](../frontend/src/components/dashboard/VendorPerformancePreview.tsx)**: Replaced hardcoded `mockVendors` import with typed `vendors?: VendorPreviewItem[]` prop defaulting to an explicit empty state.
- **[`HumanReviewQueuePage.tsx`](../frontend/src/pages/HumanReviewQueuePage.tsx)**, **[`InspectionWorkspacePage.tsx`](../frontend/src/pages/InspectionWorkspacePage.tsx)**, **[`CorrectiveActionsPage.tsx`](../frontend/src/pages/CorrectiveActionsPage.tsx)**, **[`VendorCorrectiveActionsPage.tsx`](../frontend/src/pages/VendorCorrectiveActionsPage.tsx)**: Removed `FALLBACK_REVIEWS`, `FALLBACK_DETAIL`, `FALLBACK_ACTIONS`, `FALLBACK_VENDOR_ACTIONS`, and optimistic fake `"VERIFIED_CLOSED"` / submission fallback mutations; all errors now surface explicitly without fabricating review/rework state.
- **[`ProjectsPage.tsx`](../frontend/src/pages/ProjectsPage.tsx)**, **[`ProjectDetailPage.tsx`](../frontend/src/pages/ProjectDetailPage.tsx)**, **[`VendorsPage.tsx`](../frontend/src/pages/VendorsPage.tsx)**, **[`VendorDetailPage.tsx`](../frontend/src/pages/VendorDetailPage.tsx)**, **[`WorkZonesPage.tsx`](../frontend/src/pages/WorkZonesPage.tsx)**, **[`WorkAllocationPage.tsx`](../frontend/src/pages/WorkAllocationPage.tsx)**, **[`WorkAssignmentDetailPage.tsx`](../frontend/src/pages/WorkAssignmentDetailPage.tsx)**: Removed local `FALLBACK_*` / `localStorage` entity fabrication (`saveStoredProject`, `createLocalFallbackVendor`, `saveStoredAssignment`, `fallbackQualifiedVendors`, client `recordAuditEvent`) and ensured `WorkAllocationPage` fails closed when dependency validation cannot reach the backend.
- **[`NanoStudioPage.tsx`](../frontend/src/pages/NanoStudioPage.tsx)**, **[`IntelligenceSuitePage.tsx`](../frontend/src/pages/intelligence/IntelligenceSuitePage.tsx)**, **[`ContractUploadModal.tsx`](../frontend/src/pages/intelligence/components/ContractUploadModal.tsx)**, **[`ProfilePage.tsx`](../frontend/src/pages/ProfilePage.tsx)**: Extracted [`contractClausePreview.ts`](../frontend/src/utils/contractClausePreview.ts) for client-side BOQ/clause previewing, wired contract submissions cleanly through `createContract` + `uploadContractDocument`, and wired `ProfilePage` recent activity to live `auditService.getUserActivity()`.
- Enforced automated static CI & release-readiness checks in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) and [`scripts/verify-release-readiness.sh`](../scripts/verify-release-readiness.sh) banning both native blocking dialogs and `data/(mock|fallback)` imports from `src/pages`, `src/components`, and `src/layouts`.

---

## 3. Stage 9 Verification Results

- **Release Readiness & Config Gate (`bash scripts/verify-release-readiness.sh --skip-maven && bash scripts/verify-backup-restore-drill.sh`)**: Passed cleanly (`exit 0`):
  - Shell syntax (`bash -n`), `.dockerignore` files, `nginx.conf` non-buffered SSE config, `application-{staging,prod}.yml` storage paths, and `init-least-privilege.sql` `NOSUPERUSER` checks passed.
  - Frontend static guard: `0` blocking native dialogs, `0` non-test imports from `data/(mock|fallback)*`.
  - TypeScript (`tsc --noEmit`): `0` errors; Production build (`vite build`): **`2,740` modules transformed** in `4.40s`.
  - Frontend Vitest (`npm test -- --run`): **`30` test files passed / `240` tests passed** (includes `stage9CleanStateAndContracts.test.tsx`: `4/4` tests passing).
  - AI Service & WorkerKYC Pytest: **`42 passed`** (`1` Starlette deprecation warning).
  - Backup & Restore Integrity Drill: **`4/4` checks passed** (`Stage 8 Backup & Restore Integrity Drill PASSED.`).
- **Spring Boot Backend (`mvn -f backend/pom.xml test -B`)**:
  - **`Tests run: 250, Failures: 0, Errors: 0, Skipped: 1`** (`BUILD SUCCESS`, includes `Stage9DeploymentConfigTest`: `2` passed; `FlywayPostgresMigrationIntegrationTest` conditionally skipped when no local Docker daemon is running).
  - **JaCoCo (`0.8.12`, `733` classes analyzed):** `LINE`: **`23,716/30,208` (`78.5%`)**, `METHOD`: **`6,580/8,462` (`77.8%`)**, `INSTRUCTION`: `109,609/146,522` (`74.8%`), `BRANCH`: `5,682/11,941` (`47.6%`), `COMPLEXITY`: `7,853/14,488` (`54.2%`).
