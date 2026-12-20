# InfraPulse SmartBid — Architecture & Implementation Plan

> **Module:** InfraPulse SmartBid — Intelligent Infrastructure Tendering, AI-Assisted Bid Evaluation & Contractor Selection  
> **Tagline:** *The Right Contractor. The Right Cost. The Right Infrastructure.*  
> **Target Branch:** `feature/infrapulse-smartbid` (branched from `feature/workertrust-video-kyc` at `f24a179`)  
> **Stage 0 Status:** Completed repository inspection across Spring Boot backend, React/TypeScript frontend, Python FastAPI AI service, PostgreSQL/Flyway schema, and CI/CD workflows.

---

## 1. Existing InfraPulse Architecture Summary

### 1.1 Technology Stack (Observed)
- **Backend:** Java 21, Spring Boot `3.3.5`, Spring Security (stateless JWT + `@EnableMethodSecurity`), Spring Data JPA / Hibernate, Bean Validation, Flyway (`V1`–`V20`), PostgreSQL 16 + PostGIS (`ddl-auto: validate` in default profile; H2 `MODE=PostgreSQL` with `ddl-auto: create-drop`/`update` and pre-initialized sequences in `test` and `local` profiles).
- **Frontend:** React `18.3.1`, TypeScript `5.6.3` (`strict`, `noUnusedLocals`, `noUnusedParameters`), Vite `6.4.1`, Tailwind CSS `3.4.15` (dark/light + Apple Liquid Glass design tokens with `24px` master radius), React Router `6.28.0`, Framer Motion `15.0.2`, Recharts `2.13.3`, Leaflet `1.9.4`, Three.js `0.187.0`, Axios `1.7.9`, Lucide React, Vitest `4.1.12`.
- **AI Service:** Python 3.11/3.12, FastAPI, Pydantic, OpenCV (`opencv-python-headless`), Pillow, HTTPX (`ai-service/app/main.py` on port `8000`; standalone Worker KYC app on port `8001`). Note: CI `ai-service-quality-gate` installs strictly `ai-service/requirements.txt`, so SmartBid AI helpers must only rely on packages in `ai-service/requirements.txt` (or lazy optional imports with deterministic fallback).

### 1.2 Existing Five Roles & Vendor Identity Mapping
SmartBid integrates directly into the existing 5 `UserRole` enum values without adding a sixth role:
1. `PLATFORM_ADMIN` — Full governance, tender authorization, evaluation policy, committee assignment, award approval, audit verification, demo reset.
2. `PROJECT_MANAGER` — Tender specification, BOQ, resource & eligibility setup, technical evaluation, Resource Reality Checker review, committee review, execution promise tracking.
3. `VENDOR` — Marketplace discovery, eligibility preview, clarification questions, bid draft/submission (two-envelope), acknowledgement receipt, own awarded project baseline tracking.
4. `FIELD_ENGINEER` — Field verification of awarded baselines (actual deployed workforce/equipment/observations), site inspections, quality & milestone inputs (no access to confidential un-opened financial bids).
5. `FINANCE_OFFICER` — Financial bid evaluation (strictly gated until authorized financial opening), BOQ math & tax review, award contract value alignment, milestone/payment integration (no WorkerTrust PII/biometrics).

**Identity Linkage:** `User` (`users.id`) maps to `Vendor` via `Vendor.user` (`VendorRepository.findByUserId(userId)`). Workers in WorkerTrust do not have `users` rows; they link to contractors via `worker_vendor_associations`.

### 1.3 Existing Modules & Direct Reuse Points
| Capability | Existing Implementation Reused by SmartBid |
|---|---|
| Authentication & RBAC | `JwtTokenProvider`, `JwtAuthenticationFilter`, `UserPrincipal`, `UserRole`, `Permission`, Frontend `PermissionGuard` & `rolePermissionsMap` |
| API Response & Errors | `ApiResponse<T>` (`success`, `message`, `data`, `timestamp`) and `GlobalExceptionHandler` (`BadRequestException`, `ForbiddenException`, `ResourceNotFoundException`) |
| Projects & Work Zones | `Project`, `ProjectVendor`, `WorkZone` (`pincode`, `centerLatitude/Longitude`, `boundaryPolygonJson`) |
| Work Allocation & DAG | `WorkAssignment`, `WorkType`, `WorkTypeDependency`, `WorkDependencyService` (DAG order remains authoritative after award) |
| WorkerTrust Workforce | `Worker`, `WorkerVendorAssociation`, `WorkerApproval`, `WorkerCertification`, `WorkerProjectAssignment` (counts, approvals, skills, date overlaps — zero PII/biometric leakage) |
| Quality & Human Review | `QualityAssessment`, `HumanInspectionReview`, `CorrectiveAction` (feeds Contractor Digital Reputation & Execution Promise Tracker) |
| Finance & Agreements | `VendorAgreement`, `VendorAgreementRepository`, `ProjectMilestone`, `PaymentAuthorization` (award converts/links baseline to `ProjectVendor` + `VendorAgreement` without bypassing payment gates) |
| SHA-256 Audit Ledger | `AuditService` + `AuditIntegrityService` (`GLOBAL` hash chain in `audit_events` + `audit_chain_heads`) paired with SmartBid `tender_audit_events` |
| File Storage | Pattern from `LocalEvidenceStorageService` / `WorkerDocumentStorageService` (SHA-256 digests, path-traversal guard, MIME & size limits, dedicated `uploads/smartbid`) |
| Notifications & Alerts | `WorkerNotificationService` + Command Center `OperationalAlert` integration |
| Design System & i18n | `AppSidebar`, `TopNavbar`, `LiquidSpotlightCard`, `Modal`, `CustomSelect`, `StatusBadge`, `WorkZoneMap`, Recharts charts, custom DOM i18n (`I18nProvider`) |

---

## 2. Proposed SmartBid Module Structure

### 2.1 Backend Package (`com.infrapulse.modules.smartbid`)
- `enums/`: `TenderStatus`, `InfrastructureCategory`, `EligibilityCriterionType`, `ScoringMethod`, `EvaluationPolicyType`, `BidStatus`, `EnvelopeType`, `ClarificationStatus`, `ValidationCategory`, `ValidationSeverity`, `ValidationResultStatus`, `AnomalyType`, `AnomalyReviewStatus`, `ConflictSeverity`, `ConflictStatus`, `CommitteeRole`, `EvaluationDecision`, `AwardDecisionStatus`, `DeviationType`, `DeviationSeverity`, `EquipmentOwnershipType`, `EquipmentAvailabilityStatus`
- `entity/`: Normalized JPA entities mapping all 23 SmartBid tables + `VendorEquipmentAsset` (`vendor_equipment_assets`) for real equipment availability/ownership verification:
  - `Tender`, `TenderDocument`, `TenderBoqItem`, `TenderEligibilityCriterion`, `TenderEvaluationCriterion`, `TenderResourceRequirement`, `TenderClarification`, `TenderAddendum`, `TenderEvaluationCommittee`
  - `ContractorBid`, `BidTechnicalProposal`, `BidFinancialProposal`, `BidBoqItem`, `BidResourceCommitment`, `BidDocument`, `BidValidationResult`, `BidEvaluation`, `BidCriterionScore`, `BidResourceConflict`, `BidAnomaly`
  - `TenderAward`, `BidExecutionBaseline`, `ExecutionCommitmentDeviation`, `TenderAuditEvent`, `VendorEquipmentAsset`
- `repository/`: Spring Data JPA repositories with scoped queries (vendor isolation, confidential financial gating, overlap queries)
- `service/`:
  - `SmartBidTenderService` (creation wizard persistence, BOQ CRUD & CSV import/export, weight validation, publication snapshots, state transitions, addenda)
  - `SmartBidMarketplaceService` (filtered directory, contractor eligibility preview via WorkerTrust + Vendor status, clarifications workflow)
  - `SmartBidBidService` (draft/edit, two-envelope backend enforcement, server-side `BigDecimal` financial totals, immutable JSON snapshot + SHA-256 hash, withdrawal, acknowledgement)
  - `SmartBidValidationService` (Document, Financial, Technical, Resource, Timeline rule evaluators)
  - `SmartBidIntelligenceService` (configurable scoring engine — L1, QCBS, Quality-Weighted, Price-vs-Estimate analytics, explainable breakdown, anomaly detector, `SmartBidAiClient` call with deterministic fallback)
  - `SmartBidResourceRealityService` (live queries into WorkerTrust `WorkerProjectAssignment` / `Worker` / `WorkerCertification` + `VendorEquipmentAsset` + cross-bid/project overlap detection + shortage analysis)
  - `SmartBidReputationService` (live queries into `ProjectVendor`, `WorkAssignment`, `QualityAssessment`, `CorrectiveAction`, `WorkerIncident`, `ProjectMilestone`; strictly separates missing history from negative history)
  - `SmartBidEvaluationAwardService` (committee COI & assignment, technical eval, gated financial opening, financial eval, award recommendation, human approval/override with mandatory reason, pure-Java award summary PDF)
  - `SmartBidExecutionTrackerService` (links award to `Project` / `ProjectVendor` / `VendorAgreement` / `ProjectMilestone`, maintains `BidExecutionBaseline`, compares promised vs actual workforce/equipment/milestones/cost/quality, records `ExecutionCommitmentDeviation`)
  - `SmartBidAnalyticsService` & `SmartBidAuditService` & `SmartBidDocumentStorageService` & `SmartBidPdfGenerator` & `SmartBidDemoSeedRunner` (`@Order(6)`, `@Profile("!test")`, isolated `[DEMO]` dataset + admin reset)
- `controller/`: Modular REST controllers under `/api/smartbid/**` (following Prompt Section 20) using `ApiResponse<T>` and `@PreAuthorize` + service-layer enforcement.

### 2.2 Python AI Service (`ai-service/app/`)
- `app/api/smartbid.py` + `app/services/smartbid_intelligence_service.py` + `app/schemas/smartbid.py` mounted on `/api/v1/smartbid`:
  - `POST /api/v1/smartbid/extract-tender-boq` — structured extraction of BOQ rows and technical clauses from uploaded text/CSV/document snippets with section/line provenance; explicitly flags low-confidence/binary PDFs for manual review without fabricating missing quantities.
  - `POST /api/v1/smartbid/analyze-bids` — evidence-grounded cross-bid summary, deviation explanations, and missing-coverage pointers citing exact BOQ item numbers and proposal sections.

### 2.3 Frontend UI (`frontend/src/`)
- Routes in `routes/index.tsx`: `/smartbid` and deep-linked tab views `/smartbid/:section` gated by `PermissionGuard` (`SMARTBID_VIEW`).
- Navigation entry in `AppSidebar.tsx`, `TopNavbar.tsx` (`Cmd+K` quick jump), and `MobileBottomNav.tsx`.
- Dedicated pages/panels under `frontend/src/pages/smartbid/`:
  - `SmartBidHubPage.tsx` (unified Apple Liquid Glass SmartBid workspace with role-aware navigation tabs & deep links)
  - `SmartBidOverviewPanel.tsx` (real DB KPIs, pipeline/participation/financial/execution Recharts, demo control panel)
  - `TenderCreationWizardModal.tsx` (7-step validated wizard + CSV BOQ import/export + Leaflet location picker)
  - `TenderMarketplacePanel.tsx` & `TenderDetailDrawer.tsx` (search/filters, eligibility preview, clarify Q&A, addenda timeline, download docs & BOQ)
  - `BidSubmissionWizard.tsx` (Technical, Workforce & Equipment, Gantt Timeline, Financial BOQ, Documents, Review & Immutable Acknowledgement)
  - `EvaluationIntelligencePanel.tsx` (Bid comparison table, explainable `"Why did this bid receive this score?"`, validation flags, AI insights, anomalies workflow)
  - `ResourceRealityCheckerPanel.tsx` (WorkerTrust verified headcount availability, Equipment asset verification & lease proofs, cross-tender/project conflict timeline, shortage alerts)
  - `ContractorReputationPanel.tsx` (verified InfraPulse historical execution metrics with underlying records & explicit new-contractor state)
  - `CommitteeAwardPanel.tsx` (COI declarations, technical & gated financial opening/scoring, award recommendation, authorized approval/override with reason, PDF download)
  - `ExecutionPromiseTrackerPanel.tsx` (Baseline vs Actual metrics, milestone/workforce/equipment variance, deviation investigation & alerts)
  - `SmartBidAuditPanel.tsx` (per-tender & global SHA-256 chain verification view)

---

## 3. Database Schema & Synchronization Notes

- New Flyway migration: **`V21__smartbid_procurement_module.sql`** (tables with `VARCHAR(36)` UUID PKs, `NUMERIC(15,2)`/`NUMERIC(18,4)` decimal precision — zero floating-point money, check constraints, FKs, indexes, and sequences `smartbid_tender_seq`, `smartbid_bid_seq`, `smartbid_award_seq`, `smartbid_validation_seq`, `smartbid_anomaly_seq`, `smartbid_deviation_seq`).
- **Critical Compatibility Requirement:** `application-local.yml` and `application-test.yml` run H2 with `flyway.enabled: false` and `INIT=CREATE SEQUENCE IF NOT EXISTS ...`. Every SmartBid sequence in `V21` MUST also be registered in both `application-local.yml` and `application-test.yml`.

---

## 4. Integration Points, Risks & Mitigations

| Identified Gap / Risk | Mitigation Strategy |
|---|---|
| **No Equipment entity exists in current schema** | Add `vendor_equipment_assets` (`VendorEquipmentAsset`) linked to `vendors` and `projects`, with ownership/lease document verification status so Resource Reality Checker queries real equipment & overlap records rather than inventing ownership. |
| **No PDF library (`PDFBox`/`iText`) in `backend/pom.xml`** | Implement a dependency-free compliant PDF 1.4 text document generator (`SmartBidPdfGenerator`) in pure Java for Award Summary PDFs & Bid Receipts, avoiding external JAR risks while working offline in CI. |
| **`ai-service` CI installs only `ai-service/requirements.txt`** | Implement SmartBid NLP/BOQ extraction and bid intelligence using Python stdlib (`csv`, `re`, `json`, `difflib`) + `pydantic`/`fastapi`, avoiding unapproved pip dependencies in CI. |
| **Seeded Vendor Mismatch (`VND-1001` = ABC Infrastructure Services, `VND-1002` / `VND-1003` have `user=null`)** | Keep existing `VND-1001..1003` intact so no existing tests regress. `SmartBidDemoSeedRunner` (`@Order(6)`) creates clearly labelled `[DEMO]` SmartBid contractors (`Apex Infrastructure Solutions`, `BuildCore Engineering`, `UrbanWorks Contractors`) linked to dedicated demo contractor user logins AND grants the primary demo `vendor@infrapulse.gov.in` full access to Marketplace & Demo Scenario workflows. |
| **Two-Envelope Secrecy Enforcement** | Backend DTO mappers & service queries explicitly strip `BidFinancialProposal`, `BidBoqItem` prices, and financial documents whenever `!tender.isFinancialEnvelopeOpened()` AND caller is not the owning contractor or an authorized financial evaluator post-opening. Test explicitly with RBAC & stage-gate integration tests. |
| **Floating-Point Drift in Financial Math** | All backend BOQ quantities, unit prices, taxes, contingency, and totals use `java.math.BigDecimal` with `RoundingMode.HALF_UP` (scale 2 for currency, scale 3 for quantities). |

---

## 5. Stage-by-Stage Execution Sequence

- **Stage 0:** Repository inspection, branch `feature/infrapulse-smartbid`, `SMARTBID_ARCHITECTURE_AND_IMPLEMENTATION_PLAN.md` *(current stage)*.
- **Stage 1–2:** Database migration (`V21`) + H2 sequence sync + RBAC permissions + Tender CRUD, BOQ, Eligibility, Resources, Evaluation Policy, Publication, Marketplace & Clarifications/Addenda.
- **Stage 3–5:** Two-Envelope Bid Submission, Snapshots, Confidentiality Gate, Automated Bid Validation Engine (`Document`, `Financial`, `Technical`, `Resource`, `Timeline`).
- **Stage 6–8:** AI Bid Intelligence (`backend` + `ai-service`), Scoring & Anomaly Detection, Resource Reality Checker (WorkerTrust + Equipment + Overlaps), Contractor Digital Reputation.
- **Stage 9–12:** Evaluation Committee & COI, Financial Opening, Award Management & PDF, Execution Promise Tracker (`VendorAgreement` / `ProjectMilestone` / `Deviation`), Procurement Analytics, Audit Chain & Demo Data Seeder (`@Order(6)`).
- **Stage 13:** Full React Liquid Glass UI, role integration, regression & E2E Chrome browser verification, screenshots, 9 documentation deliverables, final push.
