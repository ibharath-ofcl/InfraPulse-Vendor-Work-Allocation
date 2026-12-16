# Worker Biometric Privacy, Consent & Data-Minimization Controls

## 1. Privacy Architecture Overview

InfraPulse WorkerTrust processes identity cards and short webcam frames **strictly for ephemeral pre-shift identity confirmation** prior to high-risk infrastructure site entry and geo-tagged evidence submission. The system embeds privacy-by-design and statutory data-minimization safeguards aligned with Indian Digital Personal Data Protection (DPDP) principles across Frontend, Spring Boot, and FastAPI tiers.

---

## 2. Explicit Informed Consent (`worker_verification_consents`)

Before generating a liveness challenge or uploading biometric images, operators view and obtain worker acknowledgement of `GET /api/v1/workertrust/workers/{id}/kyc/consent-notice`:

- **Purpose Disclosure:** Explains exactly why an ID photograph and short multi-frame selfie sequence are processed for shift authorization.
- **Data Scope & Processors:** Explicitly names uploaded ID crop, transient webcam frames, masked ID reference, and optional device GPS processed by `InfraPulse Worker KYC Service (Local CPU Pipeline)`.
- **Retention Disclosure:** Clarifies transient zero-retention handling of raw captures vs. retained masked verification metadata and SHA-256 audit hashes.
- **Right to Withdraw & Alternative Method:** Workers can grant or withdraw biometric consent (`POST /api/v1/workertrust/workers/{id}/kyc/consent`), or request supervised manual verification from an authorized Project Manager / Field Engineer without adverse action.
- **Consent Auditability:** Every grant or withdrawal is permanently stamped with `policyVersion`, `consentedAt` / `withdrawalAt`, and recording actor.

---

## 3. Data Minimization & Ephemeral Processing

| Data Element | Handling Policy | Storage / Exposure |
|---|---|---|
| **Uploaded ID Card Image & Live Selfie Frames** | Validated in memory (`JPEG`/`PNG`/`WEBP`, magic bytes checked), processed inside Python `ephemeral_kyc_workdir()` with `WORKER_KYC_TEMP_RETENTION_SECONDS=0`, immediately deleted after response. | **Zero permanent storage** in DB columns, filesystem buckets, or frontend `localStorage` (preview blob URLs revoked cleanly after submit/clear/unmount). |
| **Face Embeddings / Landmarks** | Computed transiently in RAM inside `FaceVerificationService` / `LivenessDetectionService` for cosine similarity & pose/EAR calculation only. | **Never returned** in FastAPI JSON, Spring Boot DTOs, receipts, or logs, and **never persisted** in PostgreSQL. |
| **Aadhaar / PAN / Govt ID Numbers** | Immediately masked via `ai-service/app/worker_kyc/utils/privacy.py` (`mask_aadhaar` -> `XXXX-XXXX-****`, `mask_pan` -> `XX*******`) and masked in `WorkerKycService` before storage or response serialization. | Only masked reference & document category recorded (`worker_kyc_results.masked_document_reference`). Aadhaar/PAN is **never** used as a database primary key (`INF-WRK-...` internal Worker ID is authoritative). |
| **Application & Microservice Logs** | Sanitized with `scrub_sensitive_text(...)` and `build_safe_audit_metadata(...)` regex scrubbers covering 12-digit Aadhaar and 10-character PAN patterns. | Raw biometric data, compact JWTs, and full ID strings stripped from logs. |
| **GPS Telemetry** | Optional browser `navigator.geolocation`; validates `EPSG:4326` polygon intersection and `kycMaxGpsAccuracyMeters` threshold. | Stored only as verification metadata (`geofenceStatus`, distance, reported coordinates) with explicit disclosure that browser GPS is not cryptographic proof of physical location. |

---

## 4. Upload Security & Spoof Immunity Controls

1. **Client Pre-Flight Guards (`WorkerVideoKycPanel.tsx`):** Rejects non-`JPEG/PNG/WEBP` files and files above `10 MB`, enforces duplicate-submit lock while in flight, stops `MediaStream` tracks cleanly on `Stop`, tab navigation, or unmount, and revokes preview URLs after `AUTHORIZED`/`VERIFIED`.
2. **Authoritative Backend File Validation (`WorkerKycService.java`):** Validates MIME content-type (`image/jpeg`, `image/jpg`, `image/png`, `image/webp`), magic-byte headers (rejecting `.exe`/scripts with spoofed extensions before touching the Python AI service), max upload size (`worker-kyc.max-image-size-mb`, default `5 MB`), and frame count bounds (`min` / `max` `WORKER_KYC_MAX_SELFIE_FRAMES`).
3. **Zero Trust in Client Verdict Flags:** `POST /api/workers/verify` ignores any client-injected flags (`liveness_passed`, `face_match_score`); all decisions originate exclusively from server-verified Python results + backend policy.
4. **Service-to-Service Secret (`X-Worker-Kyc-Secret`):** Internal Python endpoint `/internal/worker-kyc/verify` requires matching `WORKER_KYC_SERVICE_SECRET` whenever `WORKER_KYC_REQUIRE_SECRET=true` (enforced by default in production or whenever secret is set) and stays private behind Nginx/Spring Boot.

---

## 5. Non-Discrimination, Fairness & Ethical Boundaries

InfraPulse WorkerTrust strictly prohibits misuse of financial or personal metadata in worker screening:

- **Prohibited Inference:** Never inspects bank transaction amounts, transaction frequencies, recipients, PAN tax history, political affiliation, or socio-economic profiles to score, categorize, or blacklist workers as security threats or criminals.
- **Non-Punitive Retry Fairness:** A failed biometric, glare, frame-diversity, or GPS check returns `FAILED` or `INCONCLUSIVE` for that shift attempt **only**—never auto-suspending (`SUSPENDED`) or rejecting the worker's WorkerTrust registration (`APPROVED`/`ASSIGNED`). Workers may immediately retry with a fresh challenge or complete supervised manual verification at the site gate.
- **No Automated Final Rejections Without Human Review:** Uncertain/degraded AI pipeline or microservice outage scenarios route deterministically to `MANUAL_REVIEW_REQUIRED` for evidence-based human review by authorized supervisors.
