# InfraPulse Command Center (Module 1)

**Branch:** `feature/command-center`  
**Status:** **IMPLEMENTED AND VERIFIED**  
**Database Migration:** `backend/src/main/resources/db/migration/V17__command_center.sql`  
**Route:** `/command-center` (`CommandCenterPage.tsx` — separated cleanly from `/overview` `OverviewPage.tsx` daily execution analytics)

---

## 1. Architecture & Integration Overview

InfraPulse Command Center is Module 1 of the InfraPulse Intelligence & Operations Suite. Rather than creating a disconnected dashboard or duplicating core domain records, it aggregates live database state directly across existing InfraPulse modules:

- **Projects & Contractors (`modules/project`, `modules/vendor`):** Project timelines, target completion dates, PM ownership, vendor associations, and active contractor rosters.
- **Spatial Work Zones, Allocations & Dependency Engine (`modules/workzone`, `modules/workassignment`, `modules/workdependency`):** PIN-partitioned coordinates, persisted GeoJSON boundaries (`boundary_polygon_json`), prerequisite blockers, and assignment execution state.
- **Quality & Rework (`modules/quality`, `modules/humanreview`):** Pending engineer reviews, AI/human quality inspection failures, repeated defects, and open/closed corrective actions.
- **Finance Governance (`modules/finance`):** Milestones awaiting approval, payment request counts, and authorized/disbursed totals.
- **WorkerTrust (`modules/workertrust`):** Approved headcount, active site check-ins, expired certifications, suspended workers, and unresolved safety incidents.
- **Compliance Audit Trail (`common/audit`):** Alert acknowledgements and resolutions append immutable hash-chained events via `AuditService`.

All legacy `/api/v1/dashboard/*` endpoints remain untouched for backward compatibility.

---

## 2. Database Schema Changes (`V17__command_center.sql`)

Three tables with primary keys (`VARCHAR(36)`), foreign keys, and operational indexes were added in `V17__command_center.sql`:

1. **`dashboard_preferences`**
   - Columns: `id`, `user_id` (unique FK → `users(id)`), `default_project_id` (FK → `projects(id)`), `auto_refresh_enabled`, `refresh_interval_seconds`, `compact_kpis`, `preferred_map_layer`, `saved_filters_json`, `updated_at`.
   - Index: `idx_dashboard_prefs_user`.
2. **`operational_alerts`**
   - Columns: `id`, `alert_code` (unique deterministic key per source record), `alert_category`, `severity`, `source_module`, `title`, `message`, `project_id`, `work_zone_id`, `vendor_id`, `assignment_id`, `reference_type`, `reference_id`, `responsible_user_id`, `status` (`OPEN`, `ACKNOWLEDGED`, `RESOLVED`), `resolution_notes`, `created_at`, `updated_at`, `resolved_at`, `resolved_by_user_id`.
   - Indexes: `idx_op_alerts_status`, `idx_op_alerts_severity`, `idx_op_alerts_category`, `idx_op_alerts_project`, `idx_op_alerts_vendor`, `idx_op_alerts_created`.
3. **`alert_acknowledgements`**
   - Columns: `id`, `alert_id` (FK → `operational_alerts(id)`), `actor_id` (FK → `users(id)`), `action_type` (`CREATED`, `ACKNOWLEDGED`, `RESOLVED`, `REOPENED`), `comment`, `created_at`.
   - Indexes: `idx_alert_ack_alert`, `idx_alert_ack_actor`.

---

## 3. Backend Implementation (`com.infrapulse.modules.commandcenter`)

### REST API Endpoints (`/api/v1/command-center`)

| Method & Path | Authorization | Description |
| :--- | :--- | :--- |
| `GET /api/v1/command-center/overview` | `VIEW_OVERVIEW`, `VIEW_ASSIGNED_WORK`, `VIEW_MILESTONES`, `REVIEW_EVIDENCE`, `PLATFORM_ADMIN` | Returns 14 real-DB KPIs, Project Performance Matrix, enriched GeoJSON/status Map Zones, Factual Contractor Ledger, Role-Scoped Alerts, Role Focus Banner metrics, Recent Activity, Controlled Polling metadata, and Operator Preferences. Supports 7 filters: `projectId`, `pincode`, `workZoneId`, `vendorId`, `workType`, `status`, `startDate`, `endDate`, and `search`. |
| `GET /api/v1/command-center/alerts` | Same role authorities | Filterable alert list by `projectId`, `workZoneId`, `vendorId`, `severity`, `category`, `status`, and `search`. |
| `POST /api/v1/command-center/alerts/{alertId}/acknowledge` | `isAuthenticated()` + per-role ownership check | Transitions `OPEN` → `ACKNOWLEDGED`, writes `alert_acknowledgements` row, and logs an audit event. |
| `POST /api/v1/command-center/alerts/{alertId}/resolve` | `isAuthenticated()` + per-role ownership check | Requires non-blank resolution notes (`400 Bad Request` on blank), transitions alert to `RESOLVED`, appends `alert_acknowledgements`, and logs audit trail entry. |
| `GET /api/v1/command-center/preferences` | `isAuthenticated()` | Loads persisted polling/density preferences for the authenticated operator. |
| `PUT /api/v1/command-center/preferences` | `isAuthenticated()` | Updates polling toggle, interval (`30s` / `60s` / `120s`), compact KPI grid toggle, default project, and map layer preference. |

### Synchronized Operational Alert Categories

`CommandCenterAlertSyncService` evaluates real database conditions idempotently by unique `alert_code` without overwriting human `ACKNOWLEDGED` or `RESOLVED` states:

- Delayed projects (`PROJECT_DELAY`) and pending manager approvals (`PENDING_MANAGER_APPROVAL`)
- Dependency blockers (`DEPENDENCY_CONFLICT`)
- Failed quality assessments (`REPEATED_QUALITY_FAILURE`)
- Delayed milestones (`DELAYED_MILESTONE`)
- Expired WorkerTrust certifications (`EXPIRED_CERTIFICATION`), unauthorized/denied site gate events (`WORKER_ACCESS_VIOLATION`), and unresolved site safety incidents (`SAFETY_INCIDENT`)

---

## 4. Role-Based Access Control & Privacy Controls

Backend authorization and response redaction are enforced in `CommandCenterService`:

| Profile | Operational Scope | Privacy & Mutation Guardrails |
| :--- | :--- | :--- |
| **`PLATFORM_ADMIN`** | Global portfolio across all projects, zones, contractors, QA, WorkerTrust, and security alerts | Full alert acknowledge/resolve authority + audit trail navigation |
| **`PROJECT_MANAGER`** | Assigned projects (`project_manager_id`) only | Cross-PM IDOR blocked (`403 Forbidden` when modifying another PM's alerts or reading unauthorized scope) |
| **`VENDOR`** | Own company's assigned projects, work zones, and company-associated workers (`/command-center`) | Read-only operational alert awareness; cannot inspect other vendors' workers, work orders, or metrics |
| **`FIELD_ENGINEER`** | Field QA inspection queue, site headcount presence, certification compliance, and safety incidents | Can acknowledge/resolve field inspection and safety alerts; blocked from altering unrelated governance/financial records |
| **`FINANCE_OFFICER`** | Milestones ready for payment evaluation, payment requests, authorized/disbursed totals, delayed milestones | **Zero worker site-presence or safety PII exposure**: `workersOnSite` = `0`, `openSafetyIncidents` = `0`, zone popup counters redact worker/incident counts, and `SAFETY_INCIDENT` / `WORKER_ACCESS_VIOLATION` / `EXPIRED_CERTIFICATION` alerts are filtered out in the backend |

---

## 5. Frontend Integration

- **Dedicated Intelligence HUD (`CommandCenterPage.tsx` at `/command-center`):** Uses a completely distinct tactical layout with zero duplicate Dashboard widgets: 4 grouped Telemetry Domain Pods (`CommandTelemetryPods.tsx` summarizing all 14 Command KPIs without repeating Dashboard's square cards), inline 7-dimension `CommandControlBar.tsx`, role-specific `CommandRoleSummaryBanner.tsx`, wide 7-column Geospatial Command Overlay with interactive map layer chips (`All Zones`, `Blocked`, `Delayed`, `Site Presence`) paired beside the scrollable 5-column `CommandCenterAlertsPanel.tsx` (Resolution Modal + immutable History), `CommandProjectPerformancePanel.tsx` with toggleable scrollable Health Matrix & Recharts Variance BarChart, and scrollable `CommandVendorPerformancePanel.tsx`.
- **Focused Daily Execution Dashboard (`OverviewPage.tsx` at `/overview`):** Dedicated execution summary housing the 8 classic `MetricCard` tiles, `DashboardFilters` bar, `AssignmentStatusChart` donut, `ProjectProgressList`, `DependencyMonitor`, `WorkZoneTable`, `VendorWorkloadTable`, and `RecentActivityTimeline` cleanly without repeating Command Center alerts, telemetry pods, or geospatial HUD panels.
- **Controlled Periodic Polling:** Clearly shows `Synced <timestamp>` and an interactive periodic polling interval toggle (`30s` / `60s` / `120s` or `Paused`), persisted via `dashboard_preferences`. It never labels polling as live streaming.
- **No Fabricated Analytics or Fallbacks:** Vendor performance metrics display factual counts only (`assignedWork`, `completedWork`, `onTimeCompleted`, `passedInspections`, `failedInspections`, `repeatedDefects`, `openCorrectiveActions`, `closedCorrectiveActions`, `pendingWork`) without invented scores or rankings. Progress displays real elapsed vs. package ratios or explicit `"Insufficient progress data"`. API failures render an actionable error banner with retry instead of mock numbers.
- **Mobile & Theme Adaptation:** Verified across desktop (`1440×950`) and mobile (`360×800`, `390×844`) viewports in both Light and Dark Apple Liquid Glass themes with zero horizontal overflow.

---

## 6. Verification Executed & Results

| Verification Suite | Scope & Conditions | Outcome |
| :--- | :--- | :--- |
| **Backend Command Center & Full Regression (`mvn -f backend/pom.xml test`)** | All unit + Spring Boot integration suites (`CommandCenterIntegrationTest`, `SecurityAndIdorVulnerabilityTest`, `WorkDependencyEngineTest`, `AuditAndAnalyticsWorkflowTest`, `CriticalEndToEndWorkflowTest`, `VendorControllerTest`, WorkerTrust suites, etc.) against H2 PostgreSQL-compatible test profile | **187 tests run, 0 failures, 0 errors, 0 skipped** (`CommandCenterIntegrationTest`: 6/6 passed covering 14 KPI derivations, Finance redaction, Vendor isolation, cross-PM `403` IDOR block, mandatory resolution note validation, preference persistence) |
| **Frontend Build & Unit Tests (`npm --prefix frontend run build && npm --prefix frontend test -- --run`)** | TypeScript strict compile + Vite production build (2,635 modules) + 14 Vitest test files including `commandCenter.test.ts` | **Passed cleanly: 14 test files / 132 tests passed** |
| **AI Service Regression (`ai-service/.venv/bin/pytest ai-service/tests -v`)** | Existing FastAPI vision, security, and intelligence endpoints | **22 passed, 0 failed** |
| **Live 5-Role Browser E2E Verification (`verify-command-center-e2e.mjs` via Headless Chromium CDP)** | Live `:3000` React/Vite app + `:8080` Spring Boot local server across all 5 accounts (`admin`, `pm`, `vendor`, `field`, `finance`), testing login redirects, `/command-center` RBAC & Finance PII masking, alert `Acknowledge`, preference reload persistence, Light & Dark modes (`1440×950`), and Mobile responsive overflow checks (`390×844` & `360×800`) | **All 5 roles verified, 0 `console.error`, 0 uncaught `pageerror`, 0 HTTP 5xx, zero horizontal mobile overflow** |

---

## 7. Known Limitations & Pending External Integrations

- **`MATERIAL_SHORTAGE` Alerts (Deferred to Module 8):** No `MATERIAL_SHORTAGE` operational alerts are generated yet because `materials` and `inventory_transactions` entities belong to **Module 8 (Material Intelligence)** — no synthetic shortage records are fabricated.
- **Polling Cadence:** Dashboard synchronization uses controlled client polling (`30s`–`120s`) rather than WebSocket/SSE push streams.
- **Deployment Target Verification:** Production PostgreSQL database connectivity was not exercised in this local environment; DDL/Flyway (`V17__command_center.sql`) follows standard PostgreSQL SQL validated structurally and against H2 `MODE=PostgreSQL`.
- **Modules 2–10 (`Digital Twin` through `Green Infrastructure`):** **NOT YET IMPLEMENTED** in this cycle per sequential delivery gates.
