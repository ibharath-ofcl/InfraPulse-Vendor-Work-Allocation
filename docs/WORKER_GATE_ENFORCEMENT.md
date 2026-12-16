# InfraPulse WorkerTrust — Site Entry, Evidence & Work Execution Gate Enforcement (Stage 5)

## 1. Purpose
Stage 5 enforces the **Pre-Shift Video KYC & Shift Authorization Gate** directly inside Spring Boot backend services so workers or contractors cannot bypass identity verification through direct API requests against gate terminals, evidence upload endpoints, or DAG work execution transitions.

---

## 2. Policy Enforcement Controls (`V20__workertrust_gate_enforcement.sql`)

Three configurable flags on `worker_trust_policies` (managed via `GET/PUT /api/v1/workertrust/kyc/policy`, restricted to `PLATFORM_ADMIN` on writes) govern strict workflow enforcement:

| Policy Column / Property | Default | Enforcement Target |
| :--- | :--- | :--- |
| `require_pre_shift_kyc_for_site_entry` | `false` (configurable) | [WorkerSiteAccessService.java](../backend/src/main/java/com/infrapulse/modules/workertrust/service/WorkerSiteAccessService.java) (`validate-qr` & `check-in`) |
| `require_pre_shift_kyc_for_evidence` | `false` (configurable) | [EvidenceService.java](../backend/src/main/java/com/infrapulse/modules/evidence/service/EvidenceService.java) (`uploadEvidence`) |
| `require_pre_shift_kyc_for_work_execution` | `false` (configurable) | [WorkAssignmentService.java](../backend/src/main/java/com/infrapulse/modules/workassignment/service/WorkAssignmentService.java) (`IN_PROGRESS` & prerequisite `RELEASED`) |

Even when global toggles remain `false` for backward-compatible QR-only operations:
1. If a request explicitly presents a `shiftAuthorizationRef` (either `WORKER-AUTH-...` public reference or signed `RS256` JWT) or `workerId`, the backend **strictly validates** binding, active shift window, expiry, and revocation status.
2. If a worker's latest shift authorization for an **active shift** in `(worker, project, workZone)` was explicitly **REVOKED**, site entry is unconditionally denied with `PRE_SHIFT_KYC_REVOKED`.

---

## 3. Enforced Gates (`WorkerAuthorizationService`)

### 3.1 Gate 1 — Site Entry & QR Gate (`WorkerSiteAccessService`)
- `evaluateGateAccess(...)` calls `WorkerAuthorizationService.evaluateSiteEntryPreShiftPermit(worker, project, effectiveZone, request.shiftAuthorizationRef())`.
- **Blocking Outcomes**:
  - `PRE_SHIFT_KYC_REQUIRED` — No valid pre-shift Video KYC authorization exists for `(worker, project, workZone)`.
  - `PRE_SHIFT_KYC_EXPIRED` — Authorization expired or associated shift ended.
  - `PRE_SHIFT_KYC_REVOKED` — Supervisor revoked the authorization credential.
  - `WRONG_WORK_ZONE` / `WRONG_PROJECT` — Presented credential is bound to a different zone/project.
- Successful entry records `shift_authorization_ref` and `shift_id` on `worker_site_access` and returns `shiftAuthorizationRef` in `SiteAccessScanResult`.

### 3.2 Gate 2 — Geo-Tagged Construction Evidence (`EvidenceService` + `EvidenceController`)
- `EvidenceController.uploadEvidence(...)` accepts optional multipart fields `workerId` and `shiftAuthorizationRef`.
- Before storing any file or creating `WorkEvidence`, `EvidenceService.uploadEvidence(...)` calls `WorkerAuthorizationService.enforceEvidencePreShiftGate(...)`.
- Verifies active zone-bound `AUTHORIZED` shift credential (belonging to an active non-suspended worker under the assignment's vendor), stores `shift_authorization_ref` and `worker_id` on `work_evidence`, and returns `shiftAuthorizationRef` / `workerId` / `workerCode` in `EvidenceDetailResponse`.

### 3.3 Gate 3 — Work Execution & Dependent Task Release (`WorkAssignmentService`)
- When transitioning an assignment to `AssignmentStatus.IN_PROGRESS` (`updateAssignmentStatus`) or releasing a completed prerequisite task (`releasePrerequisite(..., RELEASED)`), `WorkAssignmentService` calls `WorkerAuthorizationService.enforceWorkExecutionPreShiftGate(...)`.
- Blocks transition (`400 Bad Request` / `PRE_SHIFT_KYC_REQUIRED`) unless at least one active, non-expired, non-revoked worker authorization assigned to the vendor and zone exists (or the explicitly supplied `shiftAuthorizationRef` validates cleanly), and persists `shift_authorization_ref` on `work_assignments`.
