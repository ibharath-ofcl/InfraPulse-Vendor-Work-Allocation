# InfraPulse SmartBid — Explainable Evaluation Engine

> **Primary Implementation:** `SmartBidIntelligenceService.java` & `SmartBidEvaluationAwardService.java`

---

## 1. Core Principles

1. **No Black-Box Decisions:** Every score shown in SmartBid includes a line-by-line `ExplainableCriterionDto` detailing criterion weight, calculated raw score (`0–100`), evaluator score, weighted contribution, factual formula explanation, and evidence reference.
2. **Pre-Published Policy Governance:** Evaluation criteria and weights are locked upon tender publication (`criteriaVersion`). SmartBid supports:
   - `QCBS` (Quality & Cost Based Selection)
   - `TECHNICAL_THRESHOLD_L1` (Lowest evaluated cost among technically qualified proposals)
   - `L1_LOWEST_COST` (Strict lowest compliant cost — penalized automatically only when mandatory resource/validation gates fail, never bypassing technical safety checks)
   - `CUSTOM_WEIGHTED` (Department-configured rubric)
3. **Strict Two-Envelope Confidentiality:** Before `tender.isFinancialEnvelopeOpened() == true` (and permanently for `FIELD_ENGINEER` or competing `VENDOR` callers), Financial criteria (`FINANCIAL_COMPETITIVENESS`) and quoted totals are excluded/redacted so evaluators rank exclusively on Technical & Resource merit.
4. **Human Authority Supremacy:** Automated scores and Python FastAPI insights assist committee review; `SmartBidEvaluationAwardService` requires explicit human `TECHNICAL` / `FINANCIAL` decisions and Approving Authority (`PLATFORM_ADMIN`) confirmation with written justification.

---

## 2. Automated Deterministic Validation (`SmartBidValidationService`)

Each bid is checked against four structured categories before entering evaluation:

- **Document & Integrity:** Confirms contractor acceptance of terms (`declarationAccepted`), presence of technical/method statement attachments, and required tender version acknowledgement.
- **BOQ Completeness & Arithmetic:** Verifies every mandatory `tender_boq_items` row has a positive quoted rate/quantity and validates subtotals + tax arithmetic using exact `BigDecimal` (`RoundingMode.HALF_UP`).
- **Resource & Eligibility:** Checks vendor status (`ACTIVE`), minimum relevant experience, and compares promised headcount against verified **WorkerTrust** approved worker pools.
- **Schedule & Technical Plan:** Validates execution/quality/safety plans and checks whether `proposedDurationDays` lies within realistic engineering bounds.

---

## 3. Anomaly Detection (`SmartBidIntelligenceService.detectAndPersistAnomalies`)

SmartBid flags objective quantitative deviations for **human clarification**, never automatic criminal or blacklisting labels:

| Anomaly Code | Trigger Condition | Severity |
| :--- | :--- | :--- |
| `LARGE_PRICE_DEVIATION` | Quoted grand total > 30% below engineering estimate (`< -30.00%`) | `HIGH` |
| `MISSING_COST_COMPONENT` | Both itemized `labourCost` and `equipmentCost` equal `0.00` despite BOQ scope | `MEDIUM` |
| `EXTREMELY_LOW_BOQ_ITEM` | Individual BOQ line quoted > 45% below estimated unit price (`< -45.00%`) | `MEDIUM` |
| `IMPLAUSIBLY_SHORT_TIMELINE` | Proposed duration `< 60%` of tender expected duration (> 40% shorter) | `HIGH` |
| `RESOURCE_PLAN_MISMATCH` | Proposed manpower or machinery fails mandatory tender resource minimums | `HIGH` |

Human evaluators and contractors can update `reviewStatus` (`DETECTED`, `UNDER_REVIEW`, `EXPLAINED`, `UNRESOLVED`, `CLOSED`) via `POST /api/smartbid/anomalies/{anomalyId}/review`, preserving full audit trail remarks.

---

## 4. Python AI Narrative Assist (`ai-service/app/services/smartbid_intelligence_service.py`)

FastAPI endpoint `POST /api/v1/smartbid/analyze-bids` synthesizes submitted bid metrics and flagged shortages/conflicts into plain-language decision-support notes (`PYTHON_FASTAPI_HEURISTIC`, `manual_review_required = true`). When the Python microservice is offline or unreachable, `SmartBidAiClient` degrades gracefully to a local deterministic Java summary without failing procurement workflows.
