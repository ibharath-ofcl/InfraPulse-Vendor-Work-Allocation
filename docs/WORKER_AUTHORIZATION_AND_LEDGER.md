# InfraPulse WorkerTrust — Shift Authorizations, Revocation & SHA-256 Audit Receipts (Stage 4)

## 1. Overview
Stage 4 extends the pre-shift Video KYC workflow so every verified session (whether passed via automated biometrics or approved via supervisor manual fallback) mints a **shift-bound, short-lived asymmetric JWT authorization (`WORKER-AUTH-YYYY-######`)** paired with a **deterministic SHA-256 hash-chained verification ledger record** stored across PostgreSQL and InfraPulse's existing tamper-evident audit system.

---

## 2. Shift-Bound Asymmetric JWT Credentials (`WorkerShiftJwtProvider`)

### Signing Keys & Zero-Hardcoded-Secret Policy
- **Algorithm**: `RS256` (RSA 2048-bit asymmetric signatures via JJWT `0.12.6`).
- **Key Configuration**: Production deployments configure `WORKER_AUTH_PRIVATE_KEY_PEM` (`PKCS#8`) and `WORKER_AUTH_PUBLIC_KEY_PEM` (`X.509`) via environment variables mapped to `worker-kyc.signing.*` in `application.yml`. No private keys are committed in source control.
- **Dev/Test Fallback**: When env PEM keys are unset, `WorkerShiftJwtProvider` generates an ephemeral 2048-bit runtime RSA keypair in memory for local dev and isolated unit/integration tests.
- **Key Versioning**: JWT headers and claims include `kid` / `keyVersion` mapped from `worker_trust_policies.active_signing_key_version` (default `WT-KEY-2026-V1`).

### Claims & Privacy Rules
- Included claims: `iss` (`InfraPulse WorkerTrust`), `aud` (`infrapulse-site-gate`), `sub`, `jti`, `iat`, `exp`, `authorizationId`, `publicReference`, `workerId`, `workerCode`, `projectId`, `zoneId`, `shiftId`, `policyVersion`, `keyVersion`.
- **Excluded strictly**: Zero Aadhaar numbers, zero PAN numbers, zero DOBs, zero facial embeddings, and zero raw document photographs.
- **Persistence**: Database table `worker_shift_authorizations` stores `public_reference` (`WORKER-AUTH-YYYY-######`), `jwt_jti`, `token_hash` (`SHA-256(compactJwt)`), `issued_at`, `expires_at` (`min(issuedAt + authExpiryMinutes, shift.endTime)`), `status` (`AUTHORIZED`, `EXPIRED`, `REVOKED`), `audit_event_hash`, and `signing_key_version`.
- **Receipt Protection**: Neither full compact JWT strings nor private signing keys are ever returned in verification receipts, session lists, or audit logs.

---

## 3. Deterministic SHA-256 Append-Only Audit Ledger (`WorkerVerificationAuditService`)

On authorization issuance, manual supervisor decision, or revocation:
1. Constructs canonical payload via sorted `TreeMap` + alphabetical Jackson serialization (`SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS`), fixed-scale decimal representation (`4` decimal places for biometric scores, `6` for coordinates, `2` for accuracy), UTC ISO-8601 millisecond timestamps (`Z`), and explicit `null` handling:
   - Keys: `authorization_id`, `document_reference_masked`, `document_type`, `event_type`, `face_match_score`, `geofence_status`, `gps_accuracy`, `gps_lat`, `gps_lng`, `liveness_status`, `project_id`, `shift_id`, `timestamp`, `verification_policy_version`, `worker_id`, `zone_id`.
2. Appends an `AuditEvent` into InfraPulse's existing locked SHA-256 hash chain (`AuditService` + `AuditIntegrityService`, chain scope `GLOBAL`) so `GET /api/v1/audit-events/integrity?chainScope=GLOBAL` validates KYC entries continuously alongside all platform events.
3. Persists a linked receipt record in `worker_verification_audit_events` referencing `session_id`, `authorization_id`, `audit_event_id`, `previous_hash`, `event_hash`, and `canonical_payload_json`.

*Integrity note*: SHA-256 hash chaining proves record tamper-evidence since logging; it is not blockchain and does not by itself verify the physical truth of upstream captures.

---

## 4. Stage 4 API Endpoints (`WorkerKycController`)

| Method & Path | Authorized Roles | Purpose |
| :--- | :--- | :--- |
| `POST /api/v1/workertrust/kyc/sessions/{sessionId}/manual-decision` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER` | Approves or rejects `MANUAL_REVIEW_REQUIRED` / `INCONCLUSIVE` sessions with mandatory documented reason; issues `WORKER-AUTH-...` upon approval while still blocking suspended/unassigned workers |
| `POST /api/v1/workertrust/kyc/authorizations/{referenceOrId}/revoke` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER` | Revokes an active shift authorization with mandatory audit rationale and writes `worker_authorization_revocations` + SHA-256 event |
| `POST /api/v1/workertrust/kyc/authorizations/validate` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, `VENDOR` (own workers) | Validates active worker eligibility, assignment, shift window, RS256 token hash/signature, project/zone/shift binding, expiry, and revocation |
| `GET /api/v1/workertrust/kyc/authorizations/{referenceOrId}` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, `VENDOR` (own workers) | Retrieves authorization metadata + sanitized `VerificationReceiptDto` |
| `GET /api/v1/workertrust/workers/{workerId}/kyc/authorizations` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, `VENDOR` (own workers) | Lists worker's shift authorizations |
| `GET /api/v1/workertrust/kyc/authorizations` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, `VENDOR` (scoped) | Paginated shift authorization listing filtered by project or status |
| `GET /api/v1/workertrust/kyc/receipts/{sessionOrAuthRef}` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, `VENDOR` (own workers) | Retrieves sanitized SHA-256 verification receipt & integrity status (without raw JWT or signing keys) |
| `GET /api/v1/workertrust/kyc/policy` | `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, `VENDOR` | Reads active KYC thresholds, retention policy, and public key SHA-256 fingerprint |
| `PUT /api/v1/workertrust/kyc/policy` | `PLATFORM_ADMIN` | Updates biometric thresholds, GPS tolerance, expiry TTLs, and `activeSigningKeyVersion` |
