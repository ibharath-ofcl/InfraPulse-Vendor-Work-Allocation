# InfraPulse SmartBid — Five-Portal Architecture & Staged Implementation Plan

> **Module Tagline:** *The Right Contractor. The Right Cost. The Right Infrastructure.*  
> **Branch:** `feature/infrapulse-smartbid`

---

## 1. End-to-End Five-Portal Workflow Architecture

```text
[1. Platform Admin Portal]
   Create & Publish Tender (BOQ, Resources, Eligibility, Criteria)
            │
            ▼
[2. Vendor Contractor Portal] ◄── Pre-bid Eligibility & Clarifications ──► [Admin Clarification / Addenda]
   8-Step Two-Envelope Proposal (Tech + Workforce + Equipment + Materials + Financial BOQ + Schedule)
            │
            ├─── Envelope 1 (Non-Financial) ──► [3. Project Manager Portal]  (Technical Feasibility)
            │                                ──► [4. Field QA Engineer Portal] (Pre-Award Site/QA Observations)
            │                                ──► [Resource Reality Checker]    (WorkerTrust + Machinery + Material)
            │
            └─── Envelope 2 (Sealed Financial) ─[Authorized Opening]─► [5. Finance Officer Portal] (BOQ & Budget Analysis)
                                                                                 │
                                                                                 ▼
[Evaluation Committee Workspace & Explainable AI Insights] ──► [Platform Admin Final Award Decision]
                                                                                 │
                                                                                 ▼
[Vendor Contractor Award Acceptance] ──► [BidExecutionBaseline + Project + WorkAllocation + Milestones + VendorAgreement]
                                                                                 │
                                                                                 ▼
                                 [Promise-vs-Actual Delivery Tracking Across Field QA, PM & Finance]
```

---

## 2. Backend Extension Architecture (`com.infrapulse.modules.smartbid`)

All new schema additions layer cleanly onto `V21` via an additive migration (`V22__smartbid_five_portal_extensions.sql`):

- `bid_material_commitments`: Proposed material type, quantity, unit, spec, supplier/source, estimated unit rate, delivery date, verification status (`DECLARED`, `DOCUMENT_VERIFIED`, `SYSTEM_VERIFIED`, `CONFLICT_DETECTED`, `REQUIRES_REVIEW`).
- `bid_execution_schedules`: Structured activity-by-activity contractor schedule rows (`phase_name`, `activity_title`, `start_day`, `duration_days`, `critical_path`, `dependency_note`, `milestone_link`).
- `bid_submission_versions`: Immutable version snapshots saved whenever a bid is submitted or amended pre-deadline (`version_number`, `snapshot_hash`, `snapshot_json`, `submitted_at`).
- `bid_qa_observations`: Pre-award Field QA engineering assessment records (`bid_id`, `engineer_id`, `site_condition_rating`, `methodology_risk_level`, `material_spec_compliant`, `inspection_requirements_adequate`, `observation_text`, `severity`, `recommendation`, `review_status`, `evidence_reference`). Distinct from post-award `QualityAssessment`.
- `tender_awards` extensions: Formal lifecycle statuses (`DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `ISSUED`, `ACCEPTED`, `DECLINED`, `CANCELLED`), `issued_at`, `contractor_responded_at`, `contractor_response_notes`.

---

## 3. Portal-Native UI Integration Plan (Zero 6th Portal)

1. **`AppSidebar.tsx` & `routes/index.tsx`**:
   - Retain all existing operational menus (`Dashboard`, `Projects`, `Work Allocation`, `WorkerTrust`, `Quality & Evidence`, `Finance & Analytics`).
   - Upgrade `SmartBid Procurement` into a role-aware collapsible SmartBid category surfacing only permitted portal links per role (`/smartbid` overview, `/smartbid/marketplace`, `/smartbid/create`, `/smartbid/bids`, `/smartbid/technical-review`, `/smartbid/financial-review`, `/smartbid/qa-review`, `/smartbid/resources`, `/smartbid/committee`, `/smartbid/tracker`, `/smartbid/audit`).
2. **Existing Role Portals (`OverviewPage`, `VendorWorkPage`, `MilestonesPage`, `QualityInspectionPage`)**:
   - **Vendor Contractor (`/my-work` & Overview):** Evolve header/banner and dashboard KPI strip to unify **Bidding & Contract Acquisition** (`Available Tenders`, `Draft/Submitted Bids`, `Awarded Contracts`) alongside **Field Work Orders**.
   - **Platform Admin & Project Manager (`/overview`):** Surface SmartBid Tenders & Evaluations summary widget with direct jump buttons to Create Tender / Review Technical Proposals / Authorize Awards.
   - **Finance Officer (`/milestones`):** Surface a SmartBid Financial Review & Awarded Baseline summary card linking directly to sealed/open financial envelopes and awarded BOQ contract baselines.
   - **Field QA Engineer (`/quality-inspection`):** Surface a distinct **Pre-Award Site & Methodology QA Observations** queue card (clearly badged as Pre-Award Assessment, separate from post-award inspections).

---

## 4. Implementation Sequence Mapping (Modules 24 Steps 1–12)

| Stage | Scope | Key Deliverables |
| :--- | :--- | :--- |
| **Stage 1** *(Current)* | Inspection & Architecture | `docs/SMARTBID_EXISTING_SYSTEM_ANALYSIS.md`, `docs/SMARTBID_ARCHITECTURE.md`, baseline test check, branch push |
| **Stage 2** | DB & Backend Schema Extensions | `V22__smartbid_five_portal_extensions.sql`, new entities/repos/enums, `Permission`/`UserRole` QA & acceptance permissions, tender & award state machine updates |
| **Stage 3** | Admin Portal Tendering Extensions | `OverviewPage` & Sidebar Admin SmartBid integration, draft edit/addenda/cancel controls, Tender lifecycle transitions |
| **Stage 4** | Vendor Contractor Portal | `VendorWorkPage` dual bidding+execution hub, Enhanced 8-Step Bid Wizard (Materials Step 5 + Schedule Step 7 + Versioned Receipts + Award Accept/Decline) |
| **Stage 5** | Project Manager Portal | Dedicated Criterion-by-Criterion Technical Proposal Evaluation Workspace (`PmTechnicalReviewPanel.tsx`) & PM Overview widget |
| **Stage 6** | Finance Officer Portal | Dedicated BOQ Item-Wise Rate Comparison, Cost Breakdown & Budget Analysis Workspace (`FinanceEvaluationPanel.tsx`) & `MilestonesPage` integration |
| **Stage 7** | Field QA Engineer Portal | Pre-Award QA Observation Backend API + `FieldQaObservationPanel.tsx` + `QualityInspectionPage` widget (zero financial exposure) |
| **Stage 8** | Validation & Resource Reality Checker | Material validation + schedule validation rules + `DECLARED`/`DOCUMENT_VERIFIED`/`SYSTEM_VERIFIED`/`CONFLICT_DETECTED` verification taxonomy |
| **Stage 9** | AI Bid Intelligence Hardening | FastAPI proposal & BOQ inconsistency summaries grounded strictly in submitted fields + override justification enforcement |
| **Stage 10** | Evaluation Committee & Award | Consolidated multi-portal summary (PM + Finance + Field QA + Resource + Reputation) + Issuance & Acceptance loop |
| **Stage 11** | Project Execution & Promise Tracker | End-to-end auto-linkage on Contractor Acceptance (`Project` + `ProjectVendor` + `WorkAssignment` readiness + `ProjectMilestone` + `VendorAgreement` + notifications across all 5 roles) |
| **Stage 12** | Full Verification, Security, Docs & Demo | E2E 5-portal integration tests, Vitest UI tests, Live Chrome verification across all 5 portals + light/dark mobile, 10 SmartBid docs + `README.md` |
