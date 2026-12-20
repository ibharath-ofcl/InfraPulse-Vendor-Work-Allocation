# InfraPulse WorkerTrust — Pre-Shift Video KYC Verification Architecture (Stage 3)

## 1. Overview
Stage 3 integrates the Spring Boot WorkerTrust governance gateway with the CPU-first FastAPI Video KYC microservice (`ai-service/app/worker_kyc`) to enforce pre-shift identity, liveness, consent, and geofence validation before a worker can be authorized for an infrastructure work zone shift.

Spring Boot acts as the **sole policy and authorization authority**. The Python Video KYC microservice returns structured biometric, OCR, and liveness telemetry only; it never issues site permits or unlocks scheduling DAG tasks on its own.

---

## 2. Database Schema (`V19__workertrust_video_kyc.sql`)

Stage 3 adds Flyway migration [V19__workertrust_video_kyc.sql](../backend/src/main/resources/db/migration/V19__workertrust_video_kyc.sql) with full PostgreSQL and H2 (`MODE=PostgreSQL`) compatibility:

- **Sequences**: `worker_kyc_seq`, `worker_shift_seq`, `worker_auth_seq` (starting at `1001`).
- **`worker_trust_policies` extensions**: `kyc_enabled`, `kyc_face_match_threshold` (`0.62`), `kyc_weak_match_threshold` (`0.48`), `kyc_liveness_threshold` (`0.55`), `kyc_max_gps_accuracy_meters` (`50.0`), `kyc_challenge_ttl_seconds` (`180`), `kyc_auth_expiry_minutes` (`480`), `kyc_temp_retention_seconds` (`0`), `kyc_policy_version` (`WT-KYC-2026-V1`), `active_signing_key_version` (`WT-KEY-2026-V1`).
- **`worker_shifts`**: Shift schedule bound to `project_id`, `work_zone_id`, optional `vendor_id`, optional `worker_assignment_id`, `shift_code`, `shift_date`, `start_time`, `end_time`, and `shift_status`.
- **`worker_verification_consents`**: DPDP informed consent disclosures (`policy_version`, `purpose_notice`, `processing_service`, `retention_disclosure`, `alternative_method_notice`, `consent_status` `GRANTED`/`WITHDRAWN`, `consented_at`, `withdrawal_at`).
- **`worker_verification_challenges`**: Single-use server-generated liveness prompts (`BLINK`, `TURN_LEFT`, `TURN_RIGHT`, `LOOK_CENTER`) bound to `worker_id`, `project_id`, `work_zone_id`, and `shift_id`, protected by a cryptographic `nonce`, `expires_at`, and `consumed_at` timestamp to defeat replay attacks.
- **`worker_kyc_sessions`, `worker_kyc_attempts`, `worker_kyc_results`**: Tracks verification state (`PENDING`, `VERIFIED`, `AUTHORIZED`, `EXPIRED`, `REVOKED`, `FAILED`, `INCONCLUSIVE`, `MANUAL_REVIEW_REQUIRED`), geofence decision, masked document reference, OCR confidence, face match tier/score, liveness score, model/policy versions, and manual review queue state (`review_status`).
- **`worker_shift_authorizations`, `worker_authorization_revocations`, `worker_verification_audit_events`**: Provisioned in V19 for Stage 4 signed shift JWT issuance, revocation, and SHA-256 deterministic hash-chain receipts.

---

## 3. Ten-Point Pre-Biometric Eligibility Validation

Before accepting ID photographs or live selfie frames, `WorkerKycService` enforces the following checks server-side:

1. **Worker Active**: Worker record is not archived and `currentStatus` is not `INACTIVE`, `REJECTED`, or `EXPIRED`.
2. **Registration Complete**: Mandatory profile fields (`fullName`, `mobileNumber`, `jobRole`) are populated.
3. **Not Suspended**: Worker is not `SUSPENDED` and has no `ACTIVE` record in `worker_access_suspensions`.
4. **Manager Approved**: Worker status is `APPROVED`, `ASSIGNED`, or `ACTIVE_ON_SITE`.
5. **Identity Verification**: When required by `WorkerTrustPolicy`, worker has a `VERIFIED` `WorkerIdentityVerification` record.
6. **Vendor Association**: Worker holds an `ACTIVE` `WorkerVendorAssociation` matching both the shift vendor (when specified) and the calling `VENDOR` user (IDOR prevention).
7. **Project & Work-Zone Assignment**: Target `workZone` belongs to `project`, and worker holds an `ACTIVE` `WorkerProjectAssignment` covering `LocalDate.now()` for that exact project and zone.
8. **Shift Eligibility**: Shift belongs to the same project/zone, has `shiftStatus = ACTIVE`, matches `workerAssignment` (if bound), and `Instant.now()` falls within `[startTime - 30 min, endTime]`.
9. **Safety Certifications Valid**: Zero expired certifications on file; when safety training is required by policy, at least one non-expired `VERIFIED` safety certification is present.
10. **DPDP Informed Consent**: Prior active `GRANTED` `WorkerVerificationConsent` record exists (unless disabled by policy) AND explicit `consent_confirmed=true` accompanies submission.

---

## 4. Backend API Endpoints

### Primary Gate Endpoint (`WorkerKycController`)
- **`POST /api/workers/verify`** (also mapped at `/api/v1/workertrust/kyc/verify`, `multipart/form-data`)
  - **Authorized Roles**: `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `FIELD_ENGINEER`, and `VENDOR` (strictly scoped to own workers). `FINANCE_OFFICER` receives `403 Forbidden`.
  - **Form Fields**: `worker_id`, `assigned_project_id`, `zone_id`, `shift_id`, `gps_lat`, `gps_lng`, `gps_accuracy`, `challenge_id`, `document_type`, `consent_confirmed`, `capture_metadata`.
  - **File Parts**: `id_image` (JPEG/PNG/WEBP), `selfie_frames` (1–12 JPEG/PNG/WEBP frames). Validated via MIME allowlist, size limit, and magic-byte header verification.
  - **Security Rule**: Client-supplied `liveness_passed` or `face_match_score` parameters are ignored by Spring Boot; outcomes are derived strictly from `WorkerKycClient` and `GeofenceVerificationService` evaluated against `WorkerTrustPolicy`.

### Supporting Stage 3 Endpoints (`/api/v1/workertrust/...`)
- `GET /api/v1/workertrust/workers/{workerId}/kyc/eligibility?projectId=...&workZoneId=...&shiftId=...`
- `GET /api/v1/workertrust/kyc/consent-notice?workerId=...`
- `POST /api/v1/workertrust/workers/{workerId}/kyc/consent`
- `POST /api/v1/workertrust/workers/{workerId}/kyc/consent/withdraw`
- `POST /api/v1/workertrust/workers/{workerId}/kyc/challenge`
- `GET /api/v1/workertrust/workers/{workerId}/kyc/sessions`
- `GET /api/v1/workertrust/kyc/sessions/{sessionId}`
- `GET /api/v1/workertrust/kyc/sessions` (paginated filter by `projectId` / `status`; vendor-scoped for `VENDOR`)
- `GET /api/v1/workertrust/kyc/shifts` (`projectId`, `workZoneId`, `activeOnly`)
- `POST /api/v1/workertrust/kyc/shifts`
- `GET /api/v1/workertrust/kyc/health`

---

## 5. Configuration & Internal Communication

`application.yml` & `docker-compose.yml` bind Spring Boot to Python via:
- `WORKER_KYC_ENABLED` (`true`)
- `WORKER_KYC_SERVICE_URL` (`http://localhost:8001` default; `http://worker-kyc:8001` in Docker; `http://localhost:8000` in `local` profile when mounted on unified `ai-service`)
- `WORKER_KYC_SERVICE_SECRET` (transmitted strictly via internal `X-Worker-KYC-Secret` header; never exposed to React)
- `WORKER_KYC_PROCESSING_TIMEOUT_SECONDS` (`60`)

If the Python service is unreachable, timed out, disabled, or returns inconclusive biometric scores, `WorkerKycService` **never** grants `VERIFIED` status and **never** throws an unhandled error bypassing controls; it persists a `MANUAL_REVIEW_REQUIRED` (or `INCONCLUSIVE`) session with `manualFallbackAvailable=true` and notifies `PROJECT_MANAGER` / `FIELD_ENGINEER`.

---

## 6. Explicit Privacy & Verification Limitations

1. **No Raw Biometrics Retained**: Spring Boot never persists uploaded ID card photographs, live selfie frames, raw facial embeddings, or unmasked Aadhaar/PAN numbers. Only masked document references (`XXXX-XXXX-1234`), confidence scores, model versions, and audit summaries are stored.
2. **OCR Is Not Government Verification**: Printed document extraction reads visible card text only and does **not** perform live UIDAI or Income Tax database verification.
3. **Browser Liveness Scope**: Challenge-response frame checks mitigate static photo replays but cannot guarantee full immunity against sophisticated deepfakes or virtual cameras.
