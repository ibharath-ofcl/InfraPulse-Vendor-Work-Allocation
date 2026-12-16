# Worker Video KYC — SHA-256 Audit Ledger Integration

## 1. Reuse of InfraPulse's Append-Only Audit Chain

In strict compliance with single-ledger architecture requirements, WorkerTrust Video KYC does **not** create an isolated or incompatible audit log. Instead, `WorkerVerificationAuditService` writes every critical KYC lifecycle transition into InfraPulse's existing tamper-evident hash chain (`AuditService` + `AuditIntegrityService` on `LEDGER_SCOPE = "GLOBAL"`), while maintaining indexed cross-references inside `worker_verification_audit_events`.

Each chained event captures:
- Unique event reference (`INF-KYCAUD-YYYY-XXXXXXXX`)
- Foreign keys to `audit_events`, `worker_kyc_sessions`, and optional `worker_shift_authorizations`
- `previousHash` linking deterministically to the immediately preceding `GLOBAL` ledger entry (or `AuditIntegrityService.GENESIS_HASH` at chain start)
- `eventHash` computed by `AuditIntegrityService` over the canonical payload and chain link
- Immutable `canonicalPayloadJson` string preserved verbatim for independent verification

---

## 2. Deterministic Canonical JSON Serialization

`WorkerVerificationAuditService.buildCanonicalPayloadJson(...)` builds a lexicographically sorted UTF-8 JSON document (`TreeMap` + Jackson `MapperFeature.SORT_PROPERTIES_ALPHABETICALLY` + `SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS`):

```json
{
  "authorization_id": "WORKER-AUTH-2026-000123",
  "document_reference_masked": "XX***998P",
  "document_type": "PAN",
  "event_type": "WORKER_PRE_SHIFT_VERIFICATION",
  "face_match_score": 0.9100,
  "geofence_status": "VERIFIED",
  "gps_accuracy": 10.00,
  "gps_lat": 12.973000,
  "gps_lng": 77.595000,
  "liveness_status": "PASSED",
  "project_id": "proj-uuid",
  "shift_id": "shift-uuid",
  "timestamp": "2026-12-16T06:00:00.123Z",
  "verification_policy_version": "WT-KYC-2026-V1",
  "worker_id": "worker-uuid",
  "zone_id": "zone-uuid"
}
```

### Canonical Normalization Rules
1. **Stable Alphabetic Key Ordering:** Keys appear in identical order across JVM versions and platforms.
2. **Fixed Numeric Precision (`RoundingMode.HALF_UP`):** `face_match_score` -> 4 decimals; `gps_accuracy` -> 2 decimals; `gps_lat` / `gps_lng` -> 6 decimals.
3. **Timestamp Normalization:** Always UTC ISO-8601 truncated to millisecond precision (`Instant.truncatedTo(ChronoUnit.MILLIS)`).
4. **Explicit Nulls:** Missing optional attributes (such as `authorization_id` on failed attempts or `gps_lat`/`gps_lng` when GPS is not attached) remain explicitly serialized rather than dropped ambiguously.
5. **Strict PII & Biometric Exclusion:** Never includes full Aadhaar/PAN numbers, unmasked IDs, selfie/ID image bytes, face embeddings, or raw signed JWTs.

---

## 3. Audited Video KYC Event Types

| Event Type | Trigger | Outcome |
|---|---|---|
| `WORKER_PRE_SHIFT_VERIFICATION` | Successful issuance of `WorkerShiftAuthorization` (automated or manual approval) | `SUCCESS` |
| `WORKER_PRE_SHIFT_KYC_ATTEMPT_RECORDED` | Non-authorized session outcome (`FAILED`, `INCONCLUSIVE`, `MANUAL_REVIEW_REQUIRED`) | `FAILURE` / `DENIED` |
| `WORKER_PRE_SHIFT_KYC_MANUAL_REJECTED` | Supervisor rejects manual review queue item | `FAILURE` |
| `WORKER_SHIFT_AUTH_REVOKED` | PM or Admin revokes active shift authorization credential | `WARNING` / `DENIED` |

---

## 4. Verification Receipt & Integrity Proof (`VerificationReceiptDto`)

Every authorized verification and receipt lookup (`GET /api/v1/workertrust/kyc/receipts/{sessionOrAuthRef}`) builds a `VerificationReceiptDto` exposed in the UI (`WorkerKycReceiptDialog.tsx`) containing:

- `publicAuthorizationReference` (`WORKER-AUTH-YYYY-NNNNNN`) & `authorizationStatus`
- Worker, Project, Work Zone, Shift public codes
- `verificationTimestamp` & `expiryTimestamp`
- `auditEventReference`, `previousAuditHash`, `auditEventHash`, and `canonicalPayloadSha256` (`HashUtil.sha256(canonicalPayloadJson)`)
- `modelVersion`, `policyVersion`, `signingKeyVersion`, `signatureAlgorithm` (`RS256`), and non-secret `tokenFingerprint`
- `auditIntegrityVerified` (live verification against `AuditIntegrityService.verifySingleEvent(...)`)
- Mandatory `integrityNote`: *"SHA-256 hash verifies integrity of recorded audit metadata, not cryptographic proof of physical presence."* (InfraPulse explicitly avoids mislabeling hash chaining as blockchain.)

Full-chain tamper verification continues to execute identically through `AuditIntegrityService.verifyChain("GLOBAL")`, confirmed end to end in Stage 7 and Stage 8 backend integration suites.
