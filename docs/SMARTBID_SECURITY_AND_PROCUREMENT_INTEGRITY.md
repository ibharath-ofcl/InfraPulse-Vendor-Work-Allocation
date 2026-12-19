# InfraPulse SmartBid — Security & Procurement Integrity Architecture

---

## 1. Two-Envelope Cryptographic & RBAC Isolation

Government procurement law requires strict separation between **Envelope 1 (Technical & Qualification)** and **Envelope 2 (Price / Financial Bid)**:

- **Server-Side Redaction:** Every read endpoint (`getBidById`, `listTenderBids`, `getTenderIntelligence`, `getComparison`, `getBidEvaluations`, `downloadBidDocument`) evaluates caller role and `tender.isFinancialEnvelopeOpened()`.
  - If unopened: `financialProposal` DTO fields and quoted amounts are omitted (`null`), `BidDocument` files with `envelopeType = FINANCIAL` return HTTP `403 Forbidden`, and `FINANCIAL` evaluations are excluded from responses.
  - Field Engineers (`FIELD_ENGINEER`): Restricted from confidential financial bid proposals even after opening to preserve operational neutrality.
  - Contractors (`VENDOR`): Permitted access exclusively to their own organization's bids (IDOR protection verified by integration tests); cross-contractor bid inspection is rejected with `403 Forbidden`.

---

## 2. Granular Role-Based Access Control (10 SmartBid Permissions)

| Role | Granted SmartBid Permissions | Explicitly Prohibited Actions |
| :--- | :--- | :--- |
| **`PLATFORM_ADMIN`** | All 10 `SMARTBID_*` permissions | *(Full procurement authority)* |
| **`PROJECT_MANAGER`** | `VIEW`, `TENDER_CREATE`, `EVALUATE_TECHNICAL`, `EXECUTION_VERIFY`, `AUDIT_VIEW` | Cannot unseal Financial Envelopes, score Financial bids, or unilaterally finalize Awards |
| **`FINANCE_OFFICER`** | `VIEW`, `OPEN_FINANCIAL`, `EVALUATE_FINANCIAL`, `AUDIT_VIEW` | Cannot alter Technical scores or award without Authority sign-off |
| **`VENDOR`** | `VIEW`, `BID_SUBMIT`, `EXECUTION_VERIFY` | Cannot view competing bids, publish tenders, or write evaluations |
| **`FIELD_ENGINEER`** | `VIEW`, `EXECUTION_VERIFY`, `AUDIT_VIEW` | Never sees quoted bid financials or commercial scoring |

---

## 3. Bid Immutability & Tamper-Evident SHA-256 Ledger

- **Canonical Submission Snapshots:** Upon `submitBid`, `SmartBidBidService` serializes technical/BOQ/financial commitments and computes SHA-256 hashes (`snapshotHash` on `contractor_bids` and `financialSnapshotHash` on `bid_financial_proposals`), assigning an immutable `snapshotReference`. Subsequent calls to `saveOrCreateDraft` or `submitBid` on a locked `SUBMITTED` bid are rejected (`400 Bad Request`).
- **Pre-Deadline Withdrawal:** Only drafts or `SUBMITTED` bids prior to `tender.submissionDeadline` can be transitioned to `WITHDRAWN` with a recorded audit reason.
- **Per-Tender Chained Hash Ledger (`SmartBidAuditService`):** Every lifecycle event computes `SHA-256(previousHash | sequenceNumber | action | sortedCanonicalJson)` chaining from `GENESIS_HASH` (`0000...`), and simultaneously writes a synchronized entry to InfraPulse's global `AuditService` (`GLOBAL` ledger). Any authorized user can verify chain integrity live via `GET /api/smartbid/tenders/{tenderId}/audit/verify` or the **Audit Ledger** UI.

---

## 4. Ethics & Non-Discrimination Safeguards

- Financial anomalies (`LARGE_PRICE_DEVIATION`, `EXTREMELY_LOW_BOQ_ITEM`) and contractor metrics represent objective mathematical comparisons for human clarification — SmartBid contains **zero** automated fraud scoring, political/criminal inference, or bank-transaction profiling.
- Overriding Committee recommendations (`differsFromRecommendation == true`) or overriding automated criterion scores enforces a mandatory written justification persisted permanently in `tender_awards` / `bid_evaluations` and hashed into `tender_audit_events`.
