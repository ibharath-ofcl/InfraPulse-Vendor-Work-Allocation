# InfraPulse SmartBid — Existing System Inspection & Five-Portal Gap Analysis

> **Inspection Date:** 2026-12-19  
> **Active Branch:** `feature/infrapulse-smartbid`  
> **Baseline Commit Inspected:** `e3baae7`

---

## 1. Repository Stack & Existing Modules Inventory

InfraPulse AI is a three-tier monorepo organized across:

1. **Frontend (`/frontend`)**: React 18 + TypeScript + Vite (`6.4.6`), Tailwind CSS with Apple Liquid Glass UI surfaces (`liquid-glass-panel`, light/dark theme switching via `ThemeProvider`), React Router v6, Recharts, Lucide React, MapLibre GL / Leaflet maps, Axios API clients (`backendClient`), and DOM-level multilingual i18n covering India's 22 Scheduled Languages + English.
2. **Backend (`/backend`)**: Java 21 + Spring Boot (`3.x`), Spring Security (stateless JWT auth + `@PreAuthorize` authority checks + `UserPrincipal`), Spring Data JPA / Hibernate (`6.5.3`), Flyway migrations (`V1__init.sql` through `V21__smartbid_procurement_module.sql`) for PostgreSQL/PostGIS in production and H2 in `local` / `test` profiles.
3. **AI Service (`/ai-service`)**: Python FastAPI (`uvicorn`), OpenCV, Pillow, EasyOCR, and heuristic/computer-vision routers including `app/api/smartbid.py` (`/api/v1/smartbid/extract-tender-boq`, `/api/v1/smartbid/analyze-bids`).

### Existing Core Domain Modules Under `backend/src/main/java/com/infrapulse/modules/`

| Module | Key Entities & Scope | Reuse Role in Five-Portal SmartBid |
| :--- | :--- | :--- |
| **`auth`** | `User`, `UserRole` (exact 5 roles), `Permission` enum | Single authentication & RBAC system — extended cleanly, never duplicated |
| **`project`** | `Project`, `ProjectVendor`, `ProjectStatus`, `ProjectType` | Tender project linking and winning contractor project association (`No duplicate projects`) |
| **`vendor`** | `Vendor`, `ServiceCategory`, `VendorStatus` | Single Contractor identity (`contractorId` FKs to `vendors.id`) |
| **`workzone`** | `WorkZone` | Geospatial project corridor geometry & boundary references |
| **`workassignment`** | `WorkAssignment`, `WorkType`, `AssignmentStatus` | Existing execution work orders; linked post-award from execution baseline |
| **`workdependency`** | `WorkTypeDependency`, DAG clearance | Preserved DAG scheduling prerequisites |
| **`workertrust`** | `Worker`, `WorkerVendorAssociation`, `WorkerProjectAssignment`, `WorkerIncident`, `WorkerNotificationService`, Video KYC | Privacy-safe aggregate worker availability, safety incident counts, and in-app notification delivery (Zero worker PII/biometric leakage) |
| **`quality` & `humanreview`** | `QualityAssessment`, `CorrectiveAction` | Grounded historical QA pass rates & CAPA counts for contractor reputation; post-award promise tracking |
| **`finance`** | `ProjectMilestone`, `VendorAgreement`, payment authorization | Auto-provisioned `VendorAgreement` and linked milestone financial baselines on contract award |
| **`evidence`, `ai`, `intelligence`, `nanostudio`, `commandcenter`, `publicvision`, `dashboard`, `analytics`** | Photo evidence, AI defect/risk/contract intelligence, Command Center, Public Vision portal | All preserved untouched; audit chain feeds `AuditService` (`GLOBAL` SHA-256 ledger) |
| **`smartbid` (Existing Baseline)** | 25 tables (`V21`), `SmartBidController` (`/api/smartbid/**`), 15 services, `SmartBidHubPage` | Strong Phase 1 core already present — extended additive-only for the 5-portal workflows |

---

## 2. Inspection of Existing Five Portals & Navigation (`LoginPage.tsx` & `AppSidebar.tsx`)

Inspection of [LoginPage.tsx](file:///Users/bharathbodduvenkata/PROJECTS/InfraPulse%20%E2%80%94%20Vendor%20Work%20Allocation/frontend/src/pages/LoginPage.tsx) (`getRoleLandingRoute`), [AppSidebar.tsx](file:///Users/bharathbodduvenkata/PROJECTS/InfraPulse%20%E2%80%94%20Vendor%20Work%20Allocation/frontend/src/components/layout/AppSidebar.tsx), and [routes/index.tsx](file:///Users/bharathbodduvenkata/PROJECTS/InfraPulse%20%E2%80%94%20Vendor%20Work%20Allocation/frontend/src/routes/index.tsx) confirms **five internal portals** (plus public read-only InfraPulse Public Vision):

| Internal Role | Landing Route | Existing Primary Screens & Controls | Role in SmartBid Workflow |
| :--- | :--- | :--- | :--- |
| **`PLATFORM_ADMIN`** | `/overview` | Overview Dashboard, Command Center, Projects Portfolio, Contractors, Work Zones, Allocation, DAG, Intelligence, WorkerTrust, Quality/Finance/Audit accordions, `SmartBid Procurement` (`/smartbid`) | Tender Creation, Publication, Addenda, Clarifications, Committee Governance, Final Award Authorization, Execution Oversight |
| **`PROJECT_MANAGER`** | `/overview` | Overview Dashboard, Command Center, Projects, Contractors, Work Zones, Allocation, DAG, Intelligence, WorkerTrust, `SmartBid Procurement` | Tender Drafting, Technical Proposal Evaluation, Schedule/Methodology/Resource Feasibility, Technical Recommendations, Deviation Investigations |
| **`VENDOR`** | `/my-work` | `VendorWorkPage` ("My Work Orders"), `VendorCorrectiveActionsPage` ("My Rework Actions"), WorkerTrust Safety, `SmartBid Procurement` | Contractor Dashboard, Discover Published Tenders, Prepare Two-Envelope Proposals (Technical + Workforce + Equipment + Materials + BOQ Financial + Schedule), Clarifications, Receipts, Accept Award |
| **`FIELD_ENGINEER`** | `/quality-inspection` | Quality Inspection, Human Review, Corrective Actions, Command Center, WorkerTrust Gate/Headcount/Incidents, `SmartBid Procurement` | Pre-Award Site & Methodology QA Observations (no financial access), Post-Award Site Commitment Deviation Logging |
| **`FINANCE_OFFICER`** | `/milestones` | Milestones & Payment Authorization, Analytics & Scoring, Reports Export, `SmartBid Procurement` | Authorized Financial Envelope Opening, BOQ Rate Comparison, Cost Breakdown & Budget Analysis, Financial Recommendations & Baselines |

*(Plus explicit Public Vision mode via `/public` without altering the 5 internal roles.)*

---

## 3. Existing Database Schema & Conventions (`V1`–`V21`)

- Flyway SQL migrations live in `backend/src/main/resources/db/migration/` using `V<n>__<snake_case>.sql`.
- Latest existing migration is [V21__smartbid_procurement_module.sql](file:///Users/bharathbodduvenkata/PROJECTS/InfraPulse%20%E2%80%94%20Vendor%20Work%20Allocation/backend/src/main/resources/db/migration/V21__smartbid_procurement_module.sql), which provisioned **25 tables** (`tenders`, `tender_documents`, `tender_boq_items`, `tender_eligibility_criteria`, `tender_resource_requirements`, `tender_evaluation_criteria`, `vendor_equipment_assets`, `contractor_bids`, `bid_technical_proposals`, `bid_financial_proposals`, `bid_boq_items`, `bid_resource_commitments`, `bid_documents`, `tender_clarifications`, `tender_addenda`, `bid_validation_results`, `bid_evaluations`, `bid_criterion_scores`, `bid_resource_conflicts`, `bid_anomalies`, `tender_awards`, `bid_execution_baselines`, `execution_commitment_deviations`, `tender_evaluation_committee`, `tender_audit_events`) and **6 sequences** (`smartbid_tender_seq`, `smartbid_bid_seq`, `smartbid_award_seq`, `smartbid_validation_seq`, `smartbid_anomaly_seq`, `smartbid_deviation_seq`).
- Important convention discovered: `local` (H2 in-memory dev) and `test` (H2 JUnit) profiles set `spring.flyway.enabled=false` and rely on Hibernate DDL (`update` / `create-drop`) plus `INIT=CREATE SEQUENCE IF NOT EXISTS ...` in `application-local.yml` and `application-test.yml`. Every additive migration (`V22+`) must keep entities cleanly mapped for Hibernate and update sequence/init configs where needed.
- Monetary values consistently use `BigDecimal` mapped to `NUMERIC(18, 2)` / `precision = 15..18, scale = 2`.

---

## 4. Gap Analysis: Existing SmartBid Foundation vs. Five-Portal Requirements

While commit `e3baae7` established a working monolithic `/smartbid` hub, comparing it item-by-item against Modules 1–25 reveals specific structural gaps that Stages 2–12 will close cleanly without rebuilding or breaking anything:

1. **Five-Portal Embedded Navigation & Dashboard Cards (Module 2):**
   - Currently `AppSidebar.tsx` exposes a single `SmartBid Procurement` link, and `OverviewPage` / `VendorWorkPage` / `MilestonesPage` / `QualityInspectionPage` do not surface role-specific SmartBid queues or quick actions.
   - **Action:** Extend existing portals with role-tailored SmartBid collapsible sections & dashboard summary widgets (`Contractor Bidding & Execution Overview` in Vendor portal replacing work-order-only framing, PM Technical Review Queue, Finance Financial Review & Baselines Queue, Field QA Technical Input Queue, Admin Tendering & Award Hub).
2. **Field QA Engineer Pre-Award Technical Observation Module (Module 9):**
   - Currently `FIELD_ENGINEER` only has post-award deviation permissions; there is no `bid_qa_observations` table, pre-award QA assessment API (`POST /api/smartbid/bids/{bidId}/qa-observations`), or Field QA Pre-Award review UI workspace.
   - **Action:** Add `bid_qa_observations` entity/migration (`V22`), permission `SMARTBID_QA_OBSERVE` (granted to `FIELD_ENGINEER`, `PROJECT_MANAGER`, `PLATFORM_ADMIN`), API endpoints, and Field QA workspace panel (strictly isolated from financial bids).
3. **Separate Material Estimation, Schedule Breakdown & Immutable Bid Submission Versions (Modules 4, 10, 17):**
   - Currently `bid_resource_commitments` stores all resource rows together, `milestonesJson`/`phasesJson` live in a JSON column, and there is no dedicated `bid_material_commitments` / `bid_execution_schedules` / `bid_submission_versions` persistence or Material Reality Check (`DECLARED` vs `DOCUMENT_VERIFIED` vs `SYSTEM_VERIFIED` vs `CONFLICT_DETECTED`).
   - **Action:** Add normalized tables in `V22`, add dedicated Material Estimation (Step 5) and Execution Schedule Builder (Step 7) to the 8-step Contractor Bid Wizard, preserve full JSON/hash snapshots per `bid_submission_versions`, and validate material delivery/quantities in `SmartBidResourceRealityService`.
4. **Expanded Tender Status Lifecycle & Committee Override Justification (Modules 3, 7, 8, 13):**
   - Add support for the full tender status pipeline (`PENDING_APPROVAL`, `SUBMISSION_CLOSED` alongside existing `BID_CLOSED`, `TECHNICAL_EVALUATION`, `FINANCIAL_EVALUATION`, `FINAL_REVIEW`, `NO_AWARD`) and PM structured outcomes (`TECHNICALLY_COMPLIANT`, `TECHNICALLY_NON_QUALIFIED` / `NON_COMPLIANT`, `CLARIFICATION_REQUIRED`, `REQUIRES_REVIEW`) in dedicated PM & Finance review workspaces (including BOQ item-wise bar/rate charts in Finance portal).
5. **Formal Contract Award Issuance & Contractor Acceptance Loop (Modules 14 & 15):**
   - Currently Admin `APPROVED` award directly activates `BidExecutionBaseline`.
   - **Action:** Support `DRAFT -> PENDING_APPROVAL -> APPROVED -> ISSUED -> ACCEPTED / DECLINED / CANCELLED`, allowing the winning Contractor to review and formally **Accept Award** (provisioning/activating the contract baseline, project link, milestones, and `VendorAgreement` cleanly) or Decline with reason.
6. **Expanded Notification & Documentation Alignment (Modules 16 & 23):**
   - Wire SmartBid notifications across all 5 roles via `WorkerNotificationService` and deliver the complete 10-document suite requested in Module 23 plus updated `README.md`.

---

## 5. Non-Negotiable Preservation Commitments

- Existing 5 user roles remain unchanged (`PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`).
- All existing routes (`/overview`, `/command-center`, `/projects`, `/vendors`, `/work-zones`, `/work-allocation`, `/work-dependencies`, `/intelligence`, `/nano-studio`, `/workertrust`, `/my-work`, `/quality-inspection`, `/milestones`, `/public`) stay intact.
- WorkerTrust biometric/Aadhaar/PAN confidentiality stays strictly enforced; SmartBid reads only aggregate worker readiness & incident counts.
- No fake statistics, no automated fraud labeling, and zero regressions across existing backend (221 tests), frontend (188 tests), or AI service (35 tests).
