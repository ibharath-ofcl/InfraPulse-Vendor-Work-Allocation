# InfraPulse AI — Intelligence & Operations Suite Implementation Plan

**Repository:** `InfraPulse-Vendor-Work-Allocation`  
**Baseline Branch:** `feature/workertrust-management` (`9a0c2b48`)  
**Staged Module Branch Sequence:** `feature/command-center` → `feature/digital-twin` → `feature/progress-vision` → `feature/safezone-ai` → `feature/citizen-connect` → `feature/what-if-simulator` → `feature/drone-intelligence` → `feature/material-intelligence` → `feature/ai-copilot` → `feature/green-infrastructure`

---

## 1. Existing Architecture (Observed Repository State)

| Tier | Stack & Entry Points | Persistence & Security |
| :--- | :--- | :--- |
| **Frontend (`frontend/`)** | React 18.3, TypeScript 5.6, Vite 5.4, Tailwind CSS 3.4 (Apple Liquid Glass theme in `src/styles/index.css` + dual-mode architectural backdrop in `DashboardLayout.tsx` & `LoginPage.tsx`), React Router 6, Axios (`backendClient`, `aiServiceClient`), Lucide React, Recharts 2.13, **Leaflet 1.9** (`src/components/maps/WorkZoneMap.tsx` — OpenStreetMap tiles), `qrcode`. | In-memory JWT access token (`api.ts`), HttpOnly `refreshToken` flow with queue/retry, `ProtectedRoute` + `PermissionGuard` + `RoleGuard`. |
| **Backend (`backend/`)** | Java 21, Spring Boot 3.3.5, Spring Data JPA + Specifications, Spring Security `@EnableMethodSecurity`, Bean Validation (`jakarta.validation`), JJWT 0.12.6, Metadata Extractor. Base package `com.infrapulse`. Standardized `ApiResponse<T>` envelopes. | **Production:** PostgreSQL + Flyway (`V1__init.sql` through `V16__workertrust_enhancements.sql`, `ddl-auto: validate`). **Local Dev (`local` profile):** H2 (`MODE=PostgreSQL`, `ddl-auto: update`). Stateless JWT + 61 fine-grained `Permission` authorities + 5 `UserRole` profiles (`PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`). |
| **AI Service (`ai-service/`)** | Python 3.13 + FastAPI (`app/main.py`, `app/api/inference.py`, `models.py`, `intelligence.py`), CV & extraction services (`detection_service.py`, `depth_segmentation_service.py`, `image_quality_service.py`, `contract_document_extractor.py`, `defect_intelligence_service.py`), `pytest`. | Invoked via `RestTemplate` (`AiInferenceClient`, `ContractExtractionClient`, `DefectRecurrenceClient`) using `ai.service.url` with deterministic unavailable/fallback guards. |

---

## 2. Existing Completed Modules (Preserved Without Duplication)

1. **Auth, RBAC & Audit (`modules/auth`, `common/audit`):** 5 core profiles, user status/role management, SHA-256 hash-chained `audit_events` & `audit_chain_heads` with tamper verification.
2. **Projects & Vendors (`modules/project`, `modules/vendor`):** `projects`, `project_manager_assignments`, `project_vendors`, `vendors`, `vendor_service_categories` with lifecycle guards and PM/Vendor ownership scoping.
3. **Work Zones, Allocations & Dependency Engine (`modules/workzone`, `modules/workassignment`, `modules/workdependency`):** PIN-partitioned `work_zones` (lat/lng + `geofence_radius_meters` + `boundary_polygon_json` + `is_exclusive_lock_enabled`), `work_assignments`, and `work_type_dependencies` enforcing predecessor clearance and scheduling conflict checks.
4. **Evidence & AI Vision (`modules/evidence`, `modules/ai`, `ai-service/`):** Geotagged `work_evidence` with SHA-256 checksums, perceptual duplicate hashing, geofence distance calculation, `ai_inferences`, `ai_detections`, `ai_image_quality`.
5. **Quality Assessment, Human Review & Corrective Actions (`modules/quality`, `modules/humanreview`):** `quality_assessments`, `quality_assessment_findings`, `human_inspection_reviews`, `human_inspection_decisions`, `physical_measurements`, `corrective_actions`, `inspection_escalations`.
6. **Milestones & Finance Simulation (`modules/finance`):** `vendor_agreements`, `project_milestones`, `milestone_verifications`, `vendor_payment_requests`, `financial_approval_decisions`, simulated `payment_authorizations` & `financial_transactions`.
7. **Analytics & Reporting (`modules/analytics`):** `vendor_scoring_configurations`, `vendor_performance_snapshots`, `analytics_report_jobs` (CSV/JSON export).
8. **Dashboard Analytics (`modules/dashboard`):** Existing `/api/v1/dashboard/{summary,assignment-distribution,project-progress,work-zones,dependency-monitoring,vendor-workload,recent-activity,search}` backed by `DashboardAnalyticsService` (`WorkAssignmentRepository` JPA Specifications).
9. **WorkerTrust (`modules/workertrust`):** 14 entities covering worker registration (`INF-WRK-YYYY-NNNNNN`), consented identity verification, document review, PM approval, project/zone assignment, opaque QR badges, gate check-in/out & emergency headcount, safety incidents, suspensions, notifications (`worker_notifications`), and policies (`worker_trust_policies`).
10. **Intelligence Suite v1 (`modules/intelligence`):** Contract extraction/compliance (`ContractIntelligenceController`), Defect recurrence (`DefectIntelligenceController`), Predictive Risk assessments & alerts (`PredictiveRiskController`).
11. **Nano Studio (`modules/nanostudio`):** Gemini-backed visual remediation & blueprint generator (`/api/v1/nano-studio`, `NanoStudioPage.tsx`).

---

## 3. Existing Reusable Components & Services

- **Backend Reusable Services:** `DashboardAnalyticsService`, `WorkDependencyService`, `WorkConflictDetectionService`, `ProjectService`, `VendorService`, `VendorPerformanceAnalyticsService`, `ProjectPerformanceAnalyticsService`, `OperationalAnalyticsService`, `WorkerService`, `WorkerSiteAccessService`, `WorkerIncidentService`, `WorkerNotificationService`, `AuditService`, `EvidenceService`, `AiProcessingService`, `HumanReviewService`, `CorrectiveActionService`, `PredictiveRiskService`.
- **Frontend Reusable UI & Clients:** `DashboardLayout`, `TopNavbar`, `AppSidebar`, `PageContainer`, `MetricCard`, `CustomSelect`, `DashboardFilters`, `WorkZoneMap` (Leaflet map supporting marker clustering, popups, zone selection, auto-fit bounds), `AssignmentStatusChart` (Recharts donut), `ProjectProgressList`, `DependencyMonitor`, `VendorWorkloadTable`, `RecentActivityTimeline`, `IntelligenceSuitePage` modals/tabs, `WorkerTrustDashboardPage` components, `dashboardService`, `intelligenceService`, `workertrustService`.

---

## 4. Proposed 10-Module Architecture & Shared Boundaries

Every new module reuses `projects`, `work_zones`, `vendors`, `work_assignments`, `workers`, `work_evidence`, `quality_assessments`, `human_inspection_reviews`, `corrective_actions`, `project_milestones`, and `audit_events` directly via JPA `@ManyToOne` foreign keys (`VARCHAR(36)`). No duplicate users, roles, projects, vendors, or workers will be created.

| # | Module | Branch | Backend Package & Core Capabilities | Frontend Workspace & Integration |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **InfraPulse Command Center** | `feature/command-center` | `modules.commandcenter` — Unified 14-KPI operational aggregation, project performance matrix, map geo-overlay dataset, database-backed alerts (`operational_alerts`, `alert_acknowledgements`), vendor delivery/quality metrics (factual only), user layout preferences (`dashboard_preferences`), controlled polling metadata, 7-dimension filter support, strict 5-role scoping. | Primary `/overview` Command Center (and `/command-center` alias) upgrading `OverviewPage.tsx` & `WorkZoneMap.tsx` while keeping all existing `/api/v1/dashboard/*` contracts backward compatible. |
| **2** | **InfraPulse Digital Twin** | `feature/digital-twin` | `modules.digitaltwin` — Stores `project_geometries`, `digital_twin_assets`, `project_timeline_events`; synthesizes chronological zone state snapshots & verified planned vs. actual progress ("Insufficient progress data" when unverified). | `/digital-twin` interactive geospatial canvas reusing `WorkZoneMap` (with GeoJSON polygons from `work_zones.boundary_polygon_json`), historical scrubber, and optional illustrative Three.js/WebGL envelope toggle clearly labeled illustrative. |
| **3** | **InfraPulse Progress Vision** | `feature/progress-vision` | `modules.progressvision` + `ai-service` CV comparison endpoint — Stores `evidence_comparisons`, `vision_analysis_results`, `progress_reviews` comparing earlier vs. later `work_evidence` pairs with quality/duplicate checks and explicit hidden-work caveats + mandatory engineer human review. | `/progress-vision` side-by-side & opacity slider comparison studio integrated with `/evidence` and `/quality-inspection`. |
| **4** | **InfraPulse SafeZone AI** | `feature/safezone-ai` | `modules.safezone` + `ai-service` PPE/barrier detection — Stores `restricted_site_zones`, `safety_detection_events`, `safety_review_records`, linking cleanly to `workers` & `worker_incidents` (AI alerts flagged as unconfirmed detections requiring human review; browser GPS source labeled explicitly). | `/safezone` AI safety console + restricted zone polygon editor linked from WorkerTrust Safety & Command Center alerts. |
| **5** | **InfraPulse Citizen Connect** | `feature/citizen-connect` | `modules.citizen` — Public registration/auth or rate-limited public submission (`citizen_accounts`, `citizen_complaints`, `complaint_attachments`, `complaint_assignments`, `complaint_status_history`), strict public projection stripping all worker/vendor PII & internal finance/security records, plus internal staff verification workflow. | `/public` (`/citizen-connect` portal + complaint map/directory) separated from internal admin/PM triage queue without leaking internal data. |
| **6** | **InfraPulse What-If Simulator** | `feature/what-if-simulator` | `modules.simulator` — Read-only scenario engine across Vendor Replacement, Schedule Delay, Zone Reassignment, Material Shortage, Quality Failure (`simulation_scenarios`, `simulation_results`, `simulation_decision_notes`); guarantees zero mutation of live project tables. | `/simulator` scenario workbench showing baseline vs. simulated diff, dependency cascades, and scenario comparison/export. |
| **7** | **InfraPulse Drone Intelligence** | `feature/drone-intelligence` | `modules.drone` — Authorized survey batch & aerial photo ingestion (`drone_survey_batches`, `aerial_imagery_assets`, `survey_metadata`), EXIF GPS check without synthetic coordinates, reuse of CV analysis pipeline, explicit pending status for direct hardware/orthomosaic SDKs. | `/drone-intelligence` survey viewer, metadata inspector, GeoJSON overlay toggle, and CV detection panel. |
| **8** | **InfraPulse Material Intelligence** | `feature/material-intelligence` | `modules.material` — Transactional stock ledger (`materials`, `suppliers`, `purchase_requests`, `material_receipts`, `inventory_transactions`, `material_allocations`, `material_quality_records`) preventing negative inventory, plus shortage alerts feeding Command Center & Finance expenditure view. | `/materials` catalogue, supplier directory, transactional stock adjustments, allocations, certificate verification, and analytics. |
| **9** | **InfraPulse AI Copilot** | `feature/ai-copilot` | `modules.copilot` — Grounded tool-calling assistant (`copilot_conversations`, `copilot_messages`, `copilot_tool_audit_events`) using strict backend RBAC service tools (zero raw SQL / LLM DB access), prompt-injection defense, source record citations, and env-based LLM configuration with clear unavailable state when credentials are absent. | `/copilot` + collapsible slide-over assistant drawer accessible across the shell with role-tailored prompts & clickable record citations. |
| **10** | **InfraPulse Green Infrastructure** | `feature/green-infrastructure` | `modules.green` — Sustainability ledger (`sustainability_records`, `emission_factor_references`, `environmental_documents`, `sustainability_reports`) integrating `material_allocations` & waste/fuel inputs with transparent traceable emission factor disclosures and explicit missing-data indicators. | `/sustainability` carbon estimator, missing-data audit matrix, compliance vault, and exportable methodology reports. |

---

## 5. Database Migration Plan (Flyway + Local H2 Sync)

All Flyway scripts continue sequentially from `V16__workertrust_enhancements.sql` using `VARCHAR(36)` UUID primary keys and `TIMESTAMP WITH TIME ZONE`. Sequences used via native SQL must also be registered in `application-local.yml` `INIT=` and `application-test.yml`.

- **`V17__command_center.sql` (Module 1):**
  - `dashboard_preferences` (`id`, `user_id` FK `users`, `default_project_id`, `auto_refresh_enabled`, `refresh_interval_seconds`, `compact_kpis`, `preferred_map_layer`, `saved_filters_json`, `updated_at`)
  - `operational_alerts` (`id`, `alert_code` UNIQUE, `severity`, `source_module`, `alert_category`, `title`, `message`, `project_id` FK `projects`, `work_zone_id` FK `work_zones`, `vendor_id` FK `vendors`, `assignment_id` FK `work_assignments`, `reference_type`, `reference_id`, `responsible_user_id` FK `users`, `status`, `created_at`, `updated_at`, `resolved_at`, `resolution_notes`)
  - `alert_acknowledgements` (`id`, `alert_id` FK `operational_alerts`, `user_id` FK `users`, `action_type`, `comment`, `created_at`)
- **`V18`–`V26` (Modules 2–10):** Sequential migrations adding the shared schema entities from Section 4 (`Digital Twin` in `V18`, `Progress Vision` in `V19`, `SafeZone AI` in `V20`, `Citizen Connect` in `V21`, `What-If Simulator` in `V22`, `Drone Intelligence` in `V23`, `Material Intelligence` in `V24`, `AI Copilot` in `V25`, `Green Infrastructure` in `V26`).

---

## 6. Module 1 API Specification (`/api/v1/command-center`)

1. `GET /api/v1/command-center/overview` — Accepts `projectId`, `pincode`, `workZoneId`, `vendorId`, `workType`, `status`, `startDate`, `endDate`, `search`. Returns:
   - `kpis`: All 14 database-derived counts (`totalProjects`, `activeProjects`, `completedProjects`, `delayedProjects`, `totalWorkZones`, `activeVendors`, `approvedWorkers`, `workersOnSite`, `pendingInspections`, `failedInspections`, `blockedAssignments`, `pendingMilestoneApprovals`, `openSafetyIncidents`, `outstandingCorrectiveActions`) scoped cleanly by user role (`PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`).
   - `projectPerformance`: Per-project planned progress, actual verified progress, health indicator, delay days/status, quality status, PM, assigned vendors, dates.
   - `mapZones`: Existing `work_zones` enriched with boundaries (`boundaryPolygonJson`), lat/lng, vendor assignment, authorized worker presence count, delay/block/completion status, pending inspections count, open incidents count.
   - `vendorPerformance`: Factual database counts per vendor (`assignedWork`, `completedWork`, `onTimeCompleted`, `passedInspections`, `failedInspections`, `repeatedDefects`, `openCorrectiveActions`, `closedCorrectiveActions`, `pendingWork`) — no invented scores or rankings.
   - `alerts`: Synchronized/persisted `operational_alerts` derived from real DB conditions + manual resolution trails (`dependency_conflict`, `delayed_milestone`, `repeated_quality_failure`, `worker_access_violation`, `expired_certification`, `safety_incident`, `unusual_project_delay`, `pending_manager_approval`, plus `material_shortage` once Module 8 is active; zero fabricated material shortages!).
   - `financeOverview`: Authorized milestone & payment summary (for Finance / PM / Admin).
   - `syncMetadata`: Server evaluation timestamp, polling mode (`CONTROLLED_POLLING`), recommended interval.
2. `GET /api/v1/command-center/alerts` — Paginated/filtered alerts list.
3. `POST /api/v1/command-center/alerts/{alertId}/acknowledge` — Persist `alert_acknowledgements` row & transition `OPEN` → `ACKNOWLEDGED`.
4. `POST /api/v1/command-center/alerts/{alertId}/resolve` — Persist resolution notes, audit event, and `RESOLVED` status (`resolutionHistory`).
5. `GET /api/v1/command-center/preferences` & `PUT /api/v1/command-center/preferences` — Persist user preferences in `dashboard_preferences`.

*Existing `/api/v1/dashboard/*` endpoints remain untouched for backward compatibility.*

---

## 7. Integration Dependencies Across Sequence

1. **Command Center (`1`)** consumes Projects, WorkZones, Vendors, Assignments, Dependencies, Quality Assessments, Human Reviews, Corrective Actions, Milestones, Risk Alerts, WorkerTrust (`workers`, `site_access`, `certifications`, `incidents`), and `AuditService`. Modules `2`–`10` plug new operational alerts/events into `operational_alerts` and Command Center KPI/timeline hooks without duplicating UI shells.
2. **Digital Twin (`2`)** and **Progress Vision (`3`)** share `work_zones.boundary_polygon_json`, `work_evidence`, and AI analysis provenance.
3. **SafeZone AI (`4`)** binds directly to `workers`, `worker_incidents`, and `worker_site_access` in WorkerTrust and emits alerts to Command Center.
4. **Citizen Connect (`5`)** isolates public submission from internal tables until authorized verification maps a complaint to `project_id`/`work_zone_id`.
5. **What-If Simulator (`6`)** executes strictly read-only simulations against dependencies, capacities, milestones, and (when present) Module 8 material stock.
6. **Drone Intelligence (`7`)**, **Material Intelligence (`8`)**, **AI Copilot (`9`)**, and **Green Infrastructure (`10`)** extend evidence/CV, transactional inventory + finance expenditure, RBAC-scoped grounded tool Q&A, and traceable carbon accounting across the unified lifecycle.

---

## 8. Testing Strategy (Every Module)

- **Backend (`mvn test`):** JUnit 5 + Spring Boot Test (`H2` test profile + MockMvc + `@WithMockUser` / JWT flows) validating CRUD, DB persistence, 14-KPI derivation accuracy, 5-role RBAC & IDOR protection (Admin, PM, Vendor, Field Engineer, Finance), filter combinations, and alert acknowledge/resolve audit persistence.
- **AI Service (`pytest`):** Validated image/CV/error/security checks for Vision/SafeZone/Drone/Copilot modules.
- **Frontend (`vitest`):** Type/service/RBAC/component tests in `frontend/src/tests/`.
- **Live Browser & Responsive Verification:** Headless Chromium across desktop (`1440×900`, `1920×1080`), tablet (`768×1024`, `1024×768`), and mobile (`360×800`, `390×844`) across Light & Dark themes and all 5 roles, plus regression sweeps of existing modules after each module lands.
