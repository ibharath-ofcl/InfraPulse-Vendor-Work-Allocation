# InfraPulse SmartBid — REST & AI API Documentation

> **Backend Base URL:** `/api/smartbid` (Spring Boot `SmartBidController`, JWT + `@PreAuthorize` RBAC enforced)  
> **Python AI Internal Service Base URL:** `/api/v1/smartbid` (FastAPI `app/api/smartbid.py`, invoked server-to-server via `SmartBidAiClient`)

All Spring Boot endpoints return the standard wrapper:
```json
{
  "success": true,
  "message": "...",
  "data": { ... },
  "timestamp": "..."
}
```
Confidential Financial Envelope fields return `null` with `financialVisible = false` and `financialRedactionReason` whenever `tender.financialEnvelopeOpened == false` or when requested by unauthorized roles (`VENDOR` viewing competitors, `FIELD_ENGINEER`).

---

## 1. Tender Management Endpoints

| Method | Endpoint | Authority | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/smartbid/tenders` | `SMARTBID_TENDER_CREATE` | Create draft tender with BOQ, eligibility, resources & evaluation criteria |
| `GET` | `/api/smartbid/tenders` | `SMARTBID_VIEW` | List tenders (`status`, `category`, `search` query params) |
| `GET` | `/api/smartbid/tenders/{id}` | `SMARTBID_VIEW` | Full tender details, BOQ, documents, clarifications, eligibility preview |
| `PUT` | `/api/smartbid/tenders/{id}` | `SMARTBID_TENDER_CREATE` | Update `DRAFT` tender |
| `POST` | `/api/smartbid/tenders/{id}/publish` | `SMARTBID_TENDER_PUBLISH` | Transition `DRAFT -> OPEN_FOR_BIDDING`, lock BOQ, generate SHA-256 snapshot |
| `POST` | `/api/smartbid/tenders/{id}/cancel` | `SMARTBID_TENDER_PUBLISH` | Cancel tender with audit reason |
| `POST` | `/api/smartbid/tenders/{id}/status` | `SMARTBID_TENDER_PUBLISH` | Validated state transition (`BID_CLOSED`, `UNDER_EVALUATION`, `SUSPENDED`, etc.) |
| `POST` | `/api/smartbid/tenders/{id}/documents` | `SMARTBID_TENDER_CREATE` | Upload tender attachment (`multipart/form-data`, SHA-256 checksum stored) |
| `GET` | `/api/smartbid/tenders/{id}/documents/{docId}/download` | `SMARTBID_VIEW` | Download stored tender attachment |
| `POST` | `/api/smartbid/tenders/{id}/boq/import` | `SMARTBID_TENDER_CREATE` | Import structured BOQ CSV into a draft tender |
| `GET` | `/api/smartbid/tenders/{id}/boq/export` | `SMARTBID_VIEW` | Export tender BOQ as CSV |
| `POST` | `/api/smartbid/tenders/extract-boq` | `SMARTBID_TENDER_CREATE` | Forward UTF-8 text/CSV to FastAPI BOQ extractor |
| `POST` | `/api/smartbid/tenders/{id}/addenda` | `SMARTBID_TENDER_PUBLISH` | Publish versioned tender addendum & optional deadline extension |

---

## 2. Marketplace & Clarifications

| Method | Endpoint | Authority | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/smartbid/marketplace` | `SMARTBID_VIEW` | Filterable contractor marketplace (`category`, `location`, `status`, `maxBudget`, `eligibility`, `sortBy`, `search`) |
| `GET` | `/api/smartbid/marketplace/{tenderId}` | `SMARTBID_VIEW` | Marketplace tender view with vendor eligibility preview |
| `POST` | `/api/smartbid/tenders/{tenderId}/clarifications` | `SMARTBID_VIEW` | Submit pre-bid clarification question |
| `GET` | `/api/smartbid/tenders/{tenderId}/clarifications` | `SMARTBID_VIEW` | List clarifications filtered by contractor confidentiality |
| `POST` | `/api/smartbid/clarifications/{id}/respond` | `SMARTBID_TENDER_CREATE` | Authority response (`ANSWERED_PUBLIC`, `ANSWERED_PRIVATE`, `REJECTED`) |

---

## 3. Contractor Bid Submission & Two-Envelope Control

| Method | Endpoint | Authority | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/smartbid/tenders/{tenderId}/bids/draft` | `SMARTBID_BID_SUBMIT` | Save/update draft Envelope 1 (Technical/Resources) & Envelope 2 (Financial/BOQ) |
| `PUT` | `/api/smartbid/bids/{bidId}/draft` | `SMARTBID_BID_SUBMIT` | Update draft bid by bid ID |
| `POST` | `/api/smartbid/bids/{bidId}/submit` | `SMARTBID_BID_SUBMIT` | Seal immutable snapshot (`snapshotReference`, SHA-256 `snapshotHash`), lock bid |
| `POST` | `/api/smartbid/bids/{bidId}/withdraw` | `SMARTBID_BID_SUBMIT` | Pre-deadline withdrawal with reason |
| `GET` | `/api/smartbid/bids/{bidId}` | `SMARTBID_VIEW` | View bid (enforces owner/authority authorization + envelope redaction) |
| `GET` | `/api/smartbid/tenders/{tenderId}/bids` | `SMARTBID_VIEW` | List tender bids (Vendors see only their own bids; Field Engineers excluded from financial figures) |
| `GET` | `/api/smartbid/my-bids` | `SMARTBID_VIEW` | List current contractor's bids across all tenders |
| `POST` | `/api/smartbid/bids/{bidId}/documents` | `SMARTBID_BID_SUBMIT` | Upload envelope-tagged (`TECHNICAL` or `FINANCIAL`) supporting files |
| `GET` | `/api/smartbid/bids/{bidId}/documents/{docId}/download` | `SMARTBID_VIEW` | Authorized document download (blocks `FINANCIAL` docs until opening) |
| `GET` | `/api/smartbid/bids/{bidId}/acknowledgement-pdf` | `SMARTBID_VIEW` | Generate & download signed submission receipt PDF (`%PDF-1.4`) |

---

## 4. Automated Validation, AI Bid Intelligence, Resource Reality & Reputation

| Method | Endpoint | Authority | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/smartbid/bids/{bidId}/validate` | `SMARTBID_EVALUATE_TECHNICAL` or `SMARTBID_BID_SUBMIT` | Run automated document, BOQ arithmetic, resource & schedule checks |
| `GET` | `/api/smartbid/bids/{bidId}/validation` | `SMARTBID_VIEW` | Retrieve stored validation findings |
| `GET` | `/api/smartbid/tenders/{tenderId}/intelligence` | `SMARTBID_VIEW` | Full intelligence summary, explainable criterion breakdown, anomaly list & AI insights |
| `GET` | `/api/smartbid/tenders/{tenderId}/comparison` | `SMARTBID_VIEW` | Side-by-side redacted/unsealed comparison rows |
| `GET` | `/api/smartbid/bids/{bidId}/insights` | `SMARTBID_VIEW` | AI evidence-grounded insight summary for specific bid |
| `POST` | `/api/smartbid/anomalies/{anomalyId}/review` | `SMARTBID_EVALUATE_TECHNICAL` / `_FINANCIAL` / `BID_SUBMIT` | Record officer review status or contractor explanation on flagged anomalies |
| `GET` | `/api/smartbid/bids/{bidId}/resource-analysis` | `SMARTBID_VIEW` | Cross-check proposed workforce against WorkerTrust & machinery conflicts |
| `GET` | `/api/smartbid/tenders/{tenderId}/resource-conflicts` | `SMARTBID_VIEW` | List all detected resource over-commitments across a tender |
| `POST` | `/api/smartbid/equipment` | `SMARTBID_BID_SUBMIT` or `SMARTBID_TENDER_CREATE` | Register contractor owned/leased equipment asset (`VendorEquipmentAsset`) |
| `GET` | `/api/smartbid/vendors/{vendorId}/equipment` | `SMARTBID_VIEW` | List registered vendor machinery roster |
| `GET` | `/api/smartbid/contractors/reputation` | `SMARTBID_VIEW` | Computed factual reputation across all active contractors |
| `GET` | `/api/smartbid/contractors/{vendorId}/reputation` | `SMARTBID_VIEW` | Detailed execution/QA/safety metrics for single contractor |

---

## 5. Committee Governance, Envelope Opening & Award

| Method | Endpoint | Authority | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/smartbid/tenders/{tenderId}/evaluation` | `SMARTBID_VIEW` | Combined evaluation workspace summary |
| `POST` | `/api/smartbid/tenders/{tenderId}/committee` | `SMARTBID_TENDER_PUBLISH` or `SMARTBID_TENDER_CREATE` | Assign internal staff to Evaluation Committee |
| `POST` | `/api/smartbid/tenders/{tenderId}/committee/coi` | Evaluator / Approving Authority | Submit Conflict-of-Interest declaration |
| `GET` | `/api/smartbid/tenders/{tenderId}/committee` | `SMARTBID_VIEW` | List committee members and COI status |
| `POST` | `/api/smartbid/bids/{bidId}/technical-evaluation` | `SMARTBID_EVALUATE_TECHNICAL` | Record `TECHNICAL` decision & optional justification-backed criterion overrides |
| `POST` | `/api/smartbid/tenders/{tenderId}/financial-opening` | `SMARTBID_OPEN_FINANCIAL` | Unseal Envelope 2 (`financialEnvelopeOpened = true`) |
| `POST` | `/api/smartbid/bids/{bidId}/financial-evaluation` | `SMARTBID_EVALUATE_FINANCIAL` | Record `FINANCIAL` decision & optional override score |
| `GET` | `/api/smartbid/bids/{bidId}/evaluations` | `SMARTBID_VIEW` | List bid evaluations (filters out `FINANCIAL` evals until envelope opens) |
| `POST` | `/api/smartbid/tenders/{tenderId}/award-recommendation` | `SMARTBID_EVALUATE_TECHNICAL` or `SMARTBID_AWARD_MANAGE` | Recommend winning bid with mandatory justification |
| `POST` | `/api/smartbid/tenders/{tenderId}/award` | `SMARTBID_AWARD_MANAGE` | Final authority decision (`APPROVED`, `REJECTED`, `CLARIFICATION_REQUESTED`) + baseline freeze |
| `GET` | `/api/smartbid/tenders/{tenderId}/award` | `SMARTBID_VIEW` | Retrieve tender award summary |
| `GET` | `/api/smartbid/tenders/{tenderId}/award/summary-pdf` | `SMARTBID_VIEW` | Download official `%PDF-1.4` Award Summary PDF |

---

## 6. Execution Promise Tracker, Dashboard Analytics, Audit & Demo

| Method | Endpoint | Authority | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/smartbid/execution-baselines` | `SMARTBID_VIEW` | List all awarded project execution baselines (scoped by vendor for `VENDOR`) |
| `GET` | `/api/smartbid/projects/{projectId}/commitment-tracking` | `SMARTBID_VIEW` | Compare bid commitments vs live WorkerTrust, equipment, milestones & QA for a project |
| `GET` | `/api/smartbid/awards/{awardId}/execution-baseline` | `SMARTBID_VIEW` | Fetch execution promise tracker by award ID |
| `POST` | `/api/smartbid/projects/{projectId}/deviations` | `SMARTBID_EXECUTION_VERIFY` | Log promised vs actual variance (`WORKER_SHORTAGE`, `EQUIPMENT_SHORTAGE`, etc.) |
| `POST` | `/api/smartbid/deviations/{deviationId}/investigate` | `SMARTBID_EVALUATE_TECHNICAL` or `SMARTBID_AWARD_MANAGE` | Review & resolve execution commitment deviation |
| `GET` | `/api/smartbid/dashboard/overview` | `SMARTBID_VIEW` | Aggregate database KPIs and operational insights |
| `GET` | `/api/smartbid/dashboard/analytics` | `SMARTBID_VIEW` | Multi-series analytics for SmartBid Overview charts |
| `GET` | `/api/smartbid/audit-events` | `SMARTBID_AUDIT_VIEW` or `SMARTBID_VIEW` | Inspect sequential tender audit trail (`?tenderId=...`) |
| `GET` | `/api/smartbid/tenders/{tenderId}/audit/verify` | `SMARTBID_AUDIT_VIEW` or `SMARTBID_VIEW` | Verify entire SHA-256 tender hash chain integrity |
| `POST` | `/api/smartbid/demo/reset` | `SMARTBID_AWARD_MANAGE` | Reset explicit `[DEMO]` SmartBid records cleanly |

---

## 7. Python FastAPI AI Intelligence Endpoints

- `POST /api/v1/smartbid/extract-tender-boq` (`BoqExtractResponse`): Parses CSV/text BOQ columns and structured specification clauses; refuses guessing on binary PDFs (`MANUAL_REVIEW_REQUIRED`).
- `POST /api/v1/smartbid/analyze-bids` (`BidAnalyzeResponse`): Generates evidence-grounded strength/gap highlights and executive findings from submitted proposal profiles (`source = PYTHON_FASTAPI_HEURISTIC`, `manual_review_required = True`), automatically redacting pricing when `financial_opened == False`.
