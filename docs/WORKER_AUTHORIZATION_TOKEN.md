# Worker Shift Authorization Token Specification

## 1. Purpose & Design Principles

Every successful **Pre-Shift Video KYC Verification** (automated `AUTHORIZED` or supervisor-approved manual fallback) issues a time-bounded, strictly scoped **Shift Authorization Credential** (`WorkerShiftAuthorization`).

Key security invariants enforced by `WorkerAuthorizationService` and `WorkerShiftJwtProvider`:

1. **Four-Dimensional Scope Binding:** Each authorization is permanently bound to exactly one:
   - Registered & approved worker (`workerId`)
   - Infrastructure project (`projectId`)
   - Work zone (`workZoneId`)
   - Active scheduled shift (`shiftId`)
2. **Short-Lived Shift-Bounded Expiry:** Expiration (`expiresAt`) is calculated as `min(issuedAt + kycAuthExpiryMinutes, shift.endTime)`. Yesterday's shift token can never authorize today's shift.
3. **Revocability & Server-Side Truth:** All validations consult PostgreSQL (`worker_shift_authorizations` and `worker_authorization_revocations`) in addition to verifying the RS256 signature—ensuring revoked credentials are rejected immediately even before JWT `exp` elapses.
4. **Zero Sensitive Claims in Token:** Claims contain only internal UUIDs, project/zone/shift codes, policy version, key version, and opaque public reference (`WORKER-AUTH-YYYY-NNNNNN`). Raw Aadhaar/PAN numbers, biometric embeddings, phone numbers, and photos are strictly omitted.

---

## 2. Cryptographic Signing & Key Hygiene

### Algorithm & Keys
- **Signature Algorithm:** `RS256` (2048-bit RSA asymmetric signature via JJWT `io.jsonwebtoken` in `WorkerShiftJwtProvider`).
- **Environment Configuration (`application.yml` & `.env.example`):**
  - `WORKER_AUTH_PRIVATE_KEY_PEM` — PKCS#8 RSA private key PEM used strictly by Spring Boot backend to mint shift JWTs.
  - `WORKER_AUTH_PUBLIC_KEY_PEM` — X.509 RSA public key PEM used to verify shift JWT signatures (`worker-kyc.auth.public-key-pem`).
  - `WORKER_AUTH_KEY_VERSION` — Configurable active key identifier (default `rs256-v1`), recorded on every minted token (`kid` / claim `key_version`) and verification receipt (`signingKeyVersion`).
- **Ephemeral Dev/Test Fallback:** When `WORKER_AUTH_PRIVATE_KEY_PEM` / `WORKER_AUTH_PUBLIC_KEY_PEM` are left unset in local/CI test environments, `WorkerShiftJwtProvider` generates an in-memory ephemeral 2048-bit RSA keypair once at startup without hardcoding any private key material in source control.
- **Zero Client Exposure:** Compact JWT strings and private signing keys are never returned inside public `VerificationReceiptDto` responses, REST list endpoints, or audit payloads. Only a truncated SHA-256 fingerprint prefix (`tokenFingerprint = "sha256:<16 hex chars>"`) is surfaced in operator receipts.

### Signed JWT Claim Schema

| Claim | Source / Purpose |
|---|---|
| `sub` | Worker internal UUID (`worker.getId()`) |
| `jti` | Unique per-token UUID persisted on `WorkerShiftAuthorization.jwtJti` |
| `iss` | Configurable issuer (`worker-kyc.auth.issuer`, default `infrapulse-workertrust`) |
| `aud` | Configurable audience (`worker-kyc.auth.audience`, default `infrapulse-site-gate`) |
| `iat` / `exp` | Issued-at and shift-capped expiry timestamps (seconds precision) |
| `auth_id` | Database UUID of `worker_shift_authorizations` row |
| `auth_ref` | Human-readable receipt reference (`WORKER-AUTH-YYYY-NNNNNN`) |
| `worker_id` / `worker_code` | Internal worker identifier & `INF-WRK-...` code |
| `project_id` / `project_code` | Assigned project scope |
| `zone_id` / `zone_code` | Assigned work-zone scope |
| `shift_id` / `shift_code` | Active shift scope |
| `policy_version` | Active KYC policy version (e.g., `WT-KYC-2026-V1`) |
| `key_version` | Active asymmetric signing key version (e.g., `rs256-v1`) |

---

## 3. Lifecycle States (`KycAuthorizationStatus`)

| State | Semantics |
|---|---|
| `PENDING` | Session created; awaiting pipeline execution or challenge completion. |
| `VERIFIED` | All required verification stages passed prior to authorization record minting. |
| `AUTHORIZED` | Valid shift authorization credential minted; permits site entry, evidence upload, and work execution when active and unexpired. |
| `INCONCLUSIVE` | Image quality, lighting, OCR, model readiness, or GPS accuracy prevented automated clearance; routed cleanly to supervised manual review without penalizing worker. |
| `MANUAL_REVIEW_REQUIRED` | Explicitly queued for Project Manager / Field Engineer gate inspection. |
| `FAILED` | Verification or biometric match failed, or manual review rejected. |
| `EXPIRED` | Authorization TTL or shift window elapsed. |
| `REVOKED` | Explicitly invalidated by authorized PM or Admin (`worker_authorization_revocations`). |

---

## 4. Server-Side Validation & Revocation Endpoints

### Validate Authorization Scope (`POST /api/v1/workertrust/kyc/authorizations/validate`)
Accepts `ValidateShiftAuthorizationRequest(workerId, projectId, workZoneId, shiftId, authorizationReference, signedShiftJwt)`:

1. Validates active assignment for `(workerId, projectId, workZoneId)` first — rejecting unauthorized zones cleanly (`NO_ACTIVE_ZONE_ASSIGNMENT`).
2. If `signedShiftJwt` is supplied, verifies RS256 cryptographic signature, `iss`/`aud`/`exp`, extracts `auth_id` and `jti`, and cross-checks DB record integrity and `tokenHash = SHA-256(compactJwt)`.
3. Enforces exact equality across worker (`WORKER_MISMATCH`), project (`PROJECT_MISMATCH`), work zone (`ZONE_MISMATCH`), and shift (`SHIFT_MISMATCH`).
4. Blocks `REVOKED` (`AUTHORIZATION_REVOKED`) and elapsed timestamps (`AUTHORIZATION_OR_SHIFT_EXPIRED`, returning status `EXPIRED`).

### Revoke Shift Authorization (`POST /api/v1/workertrust/kyc/authorizations/{referenceOrId}/revoke`)
- **Authorization:** Restricted strictly to `PLATFORM_ADMIN` and `PROJECT_MANAGER` (managed projects only). Vendors and Finance Officers receive `403 Forbidden`.
- **Effects:** Marks `WorkerShiftAuthorization.status = REVOKED`, records immutable row in `worker_authorization_revocations` (reason, actor, timestamp), appends `WORKER_SHIFT_AUTH_REVOKED` event to the SHA-256 `GLOBAL` audit ledger, and notifies relevant operators. Subsequent QR gate check-ins and evidence uploads immediately reject the revoked credential.
