# InfraPulse SmartBid — User Guide

> **Tagline:** *The Right Contractor. The Right Cost. The Right Infrastructure.*  
> **Navigation Path:** Left Sidebar → **SmartBid Procurement** (`/smartbid`)

---

## 1. Purpose & Design Philosophy

InfraPulse SmartBid connects **public infrastructure tender publication**, **two-envelope competitive contractor bidding**, **explainable AI-assisted intelligence**, **live WorkerTrust workforce & machinery verification**, **committee award governance**, and **post-award execution commitment tracking** inside a single auditable platform.

SmartBid preserves all five existing InfraPulse user roles without adding a sixth role:

1. **Platform Administrator (`PLATFORM_ADMIN`)** — Tender publication, committee assignment, financial opening & final award authorization, audit inspection, demo reset.
2. **Project Manager (`PROJECT_MANAGER`)** — Tender drafting, BOQ CSV/AI import, technical evaluation, award recommendations, post-award execution deviation investigations.
3. **Vendor / Contractor (`VENDOR`)** — Tender marketplace & eligibility preview, clarifying Q&A, two-envelope draft/submit/withdraw proposals, equipment registration, bid receipts, post-award baseline visibility.
4. **Finance Officer (`FINANCE_OFFICER`)** — Authorized Financial Envelope Opening, BOQ arithmetic & financial evaluation, contract agreement visibility.
5. **Field Engineer (`FIELD_ENGINEER`)** — Public tender specs & post-award site commitment tracking (reporting worker/equipment shortages against contract baseline); **never** sees confidential financial bid amounts or unsealed competitor proposals.

---

## 2. Role-by-Role Walkthrough

### A. Procurement Officer / Project Manager / Admin: Publishing a Tender
1. Open **SmartBid Procurement → Create Tender** (`/smartbid/create`).
2. Complete the 6-step Tender Creation Wizard:
   - **Step 1 (Basic Info):** Title, project name, optional linked project, department, infrastructure category (`ROAD_RESURFACING`, `DRAINAGE_CONSTRUCTION`, etc.), corridor/zone, State/District/PIN code, GPS coordinates, estimated budget, duration, and procurement timeline dates.
   - **Step 2 (Specifications):** Scope of work, engineering specifications, safety/environmental/inspection conditions, and required contractor certifications.
   - **Step 3 (BOQ & AI Document Assist):** Add BOQ line items manually or import from CSV / run **AI BOQ Extraction** (via `ai-service` `/api/v1/smartbid/extract-tender-boq`) on UTF-8 text/CSV tender files. *(Binary PDFs return `MANUAL_REVIEW_REQUIRED` to avoid guessing compressed cells.)*
   - **Step 4 (Eligibility & Resources):** Configure mandatory checks (`ACTIVE_VENDOR`, `MIN_APPROVED_WORKERS`, `MIN_EXPERIENCE_YEARS`) and minimum workforce/machinery deployment targets.
   - **Step 5 (Evaluation Policy):** Select policy (`QCBS`, `L1_LOWEST_COST`, `TECHNICAL_THRESHOLD_L1`, or `CUSTOM_WEIGHTED`), qualifying technical threshold, and criterion weights (validated server-side to sum cleanly).
   - **Step 6 (Review & Submit):** Save as `DRAFT` or (for Platform Admin) **Publish Tender** immediately, locking the BOQ and generating a SHA-256 publication snapshot.

### B. Vendor / Contractor: Discovering Tenders & Submitting a Two-Envelope Bid
1. Open **Published Tenders** (`/smartbid/marketplace`) and inspect any `OPEN_FOR_BIDDING` tender.
2. Review **Pre-Bid Eligibility Preview** (`ELIGIBLE`, `POTENTIALLY_ELIGIBLE`, or `NOT_ELIGIBLE`) calculated dynamically from Vendor active status and approved **WorkerTrust** worker count.
3. Ask public or private clarifications (`Ask Clarification`), inspect tender BOQ items, or download tender attachments.
4. Click **Start / Edit Proposal** to launch **My Bid Submissions** (`/smartbid/bids`):
   - **Envelope 1 (Technical & Resources):** Representative details, execution/quality/safety methodology, relevant experience years, proposed schedule/milestones, committed manpower, and registered equipment assets (`EQ-...`).
   - **Envelope 2 (Financial):** Unit pricing for every tender BOQ item (server computes totals using `BigDecimal`), cost component allocations (labour, materials, equipment, transport, contingency, tax %), and financial declarations.
5. **Upload Supporting Documents** tagged strictly as `TECHNICAL` or `FINANCIAL`.
6. Accept the binding integrity declaration and click **Submit Locked Bid**. InfraPulse seals the bid with a SHA-256 `snapshotReference` and enables **Download Receipt PDF**. Pre-deadline withdrawal (`Withdraw`) is supported with mandatory reason.

### C. Evaluators, Finance Officers & Approving Authority
1. **Before Financial Opening:** Technical Evaluators inspect **AI Bid Intelligence** (`/smartbid/intelligence`) and **Resource Reality** (`/smartbid/resources`) to review automated rule checks, `"Why this score?"` breakdowns, WorkerTrust capacity vs requirements, and cross-project machinery overlaps. Confidential quoted prices display as `Sealed`.
2. **Envelope Unsealing:** Authorized Finance Officer or Admin opens **Committee & Award** (`/smartbid/committee`) → **Open Financial Envelopes**, confirming via modal dialog.
3. **Committee Scoring & COI:** Evaluators submit Conflict-of-Interest (COI) self-declarations, record `TECHNICAL` and `FINANCIAL` evaluations (any manual score override requires written justification), and submit an award recommendation.
4. **Final Human Approval & Contract Handoff:** Approving Authority (Platform Admin) executes `APPROVED` with written justification. SmartBid freezes the winning contractor's **Bid Execution Baseline**, links/provisions the active **Project** and **VendorAgreement**, and enables **Download Award Summary PDF**.

### D. Field Engineer & Project Manager: Post-Award Execution Tracking
1. Open **Bid-to-Execution** (`/smartbid/tracker`).
2. Compare promised headcount, excavators, schedule duration, milestones, and QA outcomes side-by-side in the comparison chart and baseline cards.
3. Field Engineers or PMs can log execution variances (`WORKER_SHORTAGE`, `EQUIPMENT_SHORTAGE`, `MILESTONE_DELAY`, `QUALITY_REJECTION_RATE`) via **Report Field Execution Commitment Variance**.
4. Project Managers / Admins click **Review** on any deviation to document investigation findings and resolve (`RESOLVED`, `EXPLAINED`, `ACCEPTED_VARIANCE`).

### E. Audit Trail Verification
1. Open **Audit Ledger** (`/smartbid/audit`).
2. Click **Verify `<TENDER_NUMBER>` Chain** to verify every sequential SHA-256 hash link from `GENESIS_HASH` (`0000...`) to the latest event.
