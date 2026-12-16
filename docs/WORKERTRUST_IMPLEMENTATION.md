# InfraPulse WorkerTrust — Worker Identity, Verification, Approval & Site Security Management

**Module Name:** InfraPulse WorkerTrust  
**Branch:** `feature/workertrust-management`  
**Compliance Standards:** Digital Personal Data Protection (DPDP) Act 2023 guidelines, Aadhaar Offline Verification safeguards, least-privilege RBAC, and non-punitive evidence-based site safety review  

---

## 1. Architecture & Shared Multi-Profile Design

WorkerTrust is built directly into the existing InfraPulse Spring Boot backend and React TypeScript SPA as a shared module across all **five existing profiles** (`PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, `FINANCE_OFFICER`) — not a sixth user role.

```mermaid
flowchart TD
    Vendor[Vendor Portal] -->|1. Register Worker + Informed Consent| Reg[WorkerService]
    Reg -->|Atomic Sequence INF-WRK-YYYY-XXXXXX| DB[(PostgreSQL / H2 Local)]
    Vendor -->|2. Multipart Photo & Docs Vault + Verification Ref| Vault[WorkerDocumentStorageService]
    PM[Project Manager] -->|3. Review Docs, Identity & Certs -> Approve / Reject| Approval[PM Approval Workflow]
    Approval -->|4. Opaque Non-PII QR Token SHA-256| QR[QR Credential Service]
    VendorOrPM[Vendor / PM] -->|5. Assign Approved Worker to Zone| Assign[WorkerAssignmentService]
    Field[Field Engineer Gate] -->|6. Validate QR + Compare Photo| Gate[WorkerSiteAccessService]
    Gate -->|Passed| CheckIn[ALLOW_ENTRY + Exit Tracking + Optional GPS]
    Gate -->|Failed| Block[BLOCK_ENTRY + Alert]
```

---

## 2. Role-Based Permissions (Backend `@PreAuthorize` & Frontend Guards)

| Capability / Operation | `PLATFORM_ADMIN` | `PROJECT_MANAGER` | `VENDOR` | `FIELD_ENGINEER` | `FINANCE_OFFICER` |
|:---|:---:|:---:|:---:|:---:|:---:|
| Register & edit workers | Yes | Via API/Admin | Own Vendor Only | No | No |
| View workers directory/detail | Full | Full | Own Vendor Only | Gate/Safety Ops | Commercial Redacted Only |
| Upload/download verification documents | Yes | Yes | Own Vendor Only | Blocked (`403`) | Blocked (`403`) |
| Submit/resubmit identity verification | Yes | Yes | Own Vendor Only | No | No |
| Review docs/certs & Approve/Reject/Suspend | Yes | Yes | No | No | No |
| Assign approved workers to project/zone | Yes | Yes | Own Vendor & Associated Project Only | No | No |
| View QR badge (`GET`) | Yes | Yes | Own Vendor Only | Yes (Scanning) | Hidden |
| Revoke & regenerate QR credentials | Yes | Yes | No | No | No |
| QR validate, site check-in/out & headcount | Yes | Yes | No | Yes | Headcount Read-Only |
| Report & resolve safety incidents | Report & Resolve | Report & Resolve | Report | Report | Hidden (`403`) |
| Configure verification & QR policies | Yes (`PUT`) | Read-Only (`GET`) | No | No | No |
| Audit log & commercial linkage | Yes (Global) | Yes | Own Worker Audit | No | Commercial Linkage Only |

---

## 3. Database Schema & Migrations

### `V14__workertrust_module.sql` (Core Tables & Sequences)
- Sequences: `worker_code_seq` (`INF-WRK-YYYY-XXXXXX`), `worker_incident_seq` (`INC-YYYY-XXXX`)
- Tables:
  - `workers` (`worker_code` unique internal key — never Aadhaar/PAN)
  - `worker_vendor_associations`
  - `worker_consents`
  - `worker_documents`
  - `worker_identity_verifications`
  - `worker_certifications`
  - `worker_approvals`
  - `worker_project_assignments`
  - `worker_qr_credentials` (stores SHA-256 hash `token_hash` & opaque payload only)
  - `worker_site_access`
  - `worker_incidents`
  - `worker_access_suspensions`
  - `worker_notifications`

### `V16__workertrust_enhancements.sql` (Profile, Vault, Verification, GPS, Incident Evidence & Policy Extensions)
- `workers`: `address_summary`, `experience_years`, `qualifications`, `safety_training_details`, `archived`, `archived_at`
- `worker_documents`: `sha256_checksum`, `storage_key`
- `worker_identity_verifications`: `consent_id` FK (`worker_consents`), `purpose_explanation`, `encrypted_reference` (AES-256-GCM at rest), `expiry_date`
- `worker_site_access`: `action_type` (`ENTRY`/`EXIT`/`DENIED`), `gps_latitude`, `gps_longitude`, `location_source` (`DEVICE_REPORTED`, `INDEPENDENTLY_VERIFIED`, `NOT_PROVIDED`)
- `worker_incidents`: `evidence_reference`, `involved_worker_ids`
- `worker_trust_policies`: configurable consent, Aadhaar offline toggle, PAN tax-only toggle, safety training requirement, strict QR-only check-in, QR validity/rotation days, and max document upload size.

---

## 4. Privacy, Identity Verification & Security Controls

1. **Informed Consent & Minimum Collection:** Worker registration (`POST /workers`) and identity verification (`POST /workers/{id}/verifications`) require explicit informed consent and store purpose explanations.
2. **Encryption & Masking (No PII Exposure):** Sensitive identity references are masked (`XXXX-XXXX-<last4>`) for display/API responses and encrypted with AES-256-GCM before storage in `encrypted_reference`. Never used as primary keys, never logged in audit logs or analytics.
3. **Real File Vault Storage:** Multipart uploads (`WorkerDocumentStorageService`) validate MIME allowlists (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`), enforce size limits (default 10 MB), compute SHA-256 checksums, guard against path traversal, and require role-authorized JWT tokens on file download (`403` for Finance & Field Engineer on sensitive documents).
4. **Cross-Vendor IDOR Isolation:** Vendor accounts are strictly scoped to workers with an active `worker_vendor_associations` link on list, view, edit, document upload/download, QR retrieval, assignment, cancellation, and audit queries.
5. **Non-Punitive Incident & Risk Governance:** No automated criminal/extremist scoring or PAN/financial profiling exists anywhere in the platform. All incidents require evidence-based review and human investigator resolution (`PATCH /incidents/{id}/resolve`).
6. **Finance Least-Privilege Isolation:** Finance responses redact `mobileNumber` (`RESTRICTED`), `email`, `dateOfBirth`, `addressSummary`, emergency contacts, documents, verifications, incidents, suspensions, and QR credentials, while exposing `GET /finance/workforce-records` linking Worker ID, vendor, project/zone allocation, attendance shift count, and linked payment request status.

---

## 5. REST API Endpoints (`/api/v1/workertrust`)

- `POST /workers`, `GET /workers`, `GET /workers/{id}`, `PUT /workers/{id}`
- `POST /workers/{id}/photo`, `GET /workers/{id}/photo`
- `POST /workers/{id}/documents/upload`, `POST /workers/{id}/documents`, `GET /documents/{documentId}/file`, `PATCH /documents/{documentId}/review`
- `POST /workers/{id}/verifications`, `PATCH /verifications/{verificationId}/review`
- `POST /workers/{id}/certifications`, `PATCH /certifications/{certId}/verify`
- `POST /workers/{id}/approval`, `POST /workers/{id}/suspend`, `POST /workers/{id}/reactivate`
- `GET /workers/{id}/qr-badge`, `POST /workers/{id}/qr-badge/revoke`, `POST /workers/{id}/qr-badge/regenerate`
- `POST /workers/{id}/assignments`, `DELETE /assignments/{assignmentId}`
- `POST /site-access/validate-qr`, `POST /site-access/check-in`, `POST /site-access/check-out`
- `GET /site-access/emergency-headcount`, `GET /site-access/attendance`
- `POST /incidents`, `POST /incidents/{id}/evidence`, `GET /incidents`, `PATCH /incidents/{id}/resolve`
- `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/{id}/read`
- `GET /audit`, `GET /admin/policies`, `PUT /admin/policies`
- `GET /finance/workforce-records`, `GET /analytics`

---

## 6. QR Validation, Site Access & Assignment Rules

- **QR Credential Payload:** Scannable QR badge encodes only `INFRAPULSE:WRK:<OPAQUE_RANDOM_TOKEN>:<WORKER_CODE>`. Revoked or expired tokens are rejected strictly with `INVALID_OR_REVOKED_QR` (no fallback bypass to `workerCode`).
- **Assignment Enforcement:** Backend blocks project/zone assignment when registration is incomplete, worker is unapproved or suspended, identity verification is pending/rejected/expired, safety training is expired or role certification is missing, vendor lacks active project association, or schedules overlap.
- **Gate Entry Blocking Rules:** Backend blocks site entry (`BLOCK_ENTRY`) if QR is invalid/revoked, worker is suspended, unapproved, unassigned to the project/zone, holds expired safety training, or already has an open on-site session.

---

## 7. Implemented Features vs. External Integrations Required

| Capability | Current Status | Notes / External Requirements |
|:---|:---|:---|
| Consented identity & manual verification | **Implemented (Manual Review Workflow)** | Clearly marked manual document & masked ref review; **no synthetic UIDAI/PAN checks** |
| UIDAI Aadhaar Offline e-KYC XML / OTP API | **External Integration Required** | Requires licensed ASA/AUA / UIDAI offline XML public key certificate verification |
| NSDL / Protean PAN Verification API | **External Integration Required** | Requires authorized PAN API credentials & lawful tax/payment purpose agreement |
| Official Background / Police Clearance API | **External Integration Required** | Requires state/central CCTNS or authorized verification agency integration |
| Hardware Turnstile / Dedicated BLE Scanner | **External Hardware Optional** | Web QR scanner & manual lookup implemented; turnstile relay webhook can call `POST /site-access/check-in` |

---

## 8. Verified Automated Testing

- **Backend (`mvn -f backend/pom.xml test`):** **177 tests run, 0 failures, 0 errors, 0 skipped**, including:
  - `WorkerTrustEndToEndIntegrationTest` — full end-to-end 17-step lifecycle with H2 PostgreSQL-mode database, duplicate mobile rejection, invalid MIME rejection, Finance/Field sensitive-document blocking (`403`), cross-vendor IDOR protection (`403`), opaque QR validation, revoked QR rejection (`INVALID_OR_REVOKED_QR`), suspension & expired-certification gate blocks, Admin policy updates, immutable audit retrieval, and Finance commercial redaction.
  - `WorkerServiceTest` & `WorkerSiteAccessServiceTest` — unit verification for sequence generation, consent enforcement, approval transitions, gate allow/block decisions, and check-out updates.
  - Full existing regression suite across auth, projects, vendors, work zones, work assignments, dependency engine, evidence, quality review, milestones/finance, analytics, and audit integrity.
- **Frontend (`npm --prefix frontend run build && npm --prefix frontend test -- --run`):** `tsc && vite build` succeeded cleanly and **11 Vitest files / 124 tests** passed (including 21 tests in `workertrust.test.ts`).
- **Live Browser Multi-Role Check:** Verified against live Vite (`:3000`) and Spring Boot (`:8080`) servers in headless Chrome across Vendor, Platform Admin, Field Engineer, and Finance profiles (role-scoped tabs, registration form, scannable QR badge generation, gate scanner, and Finance least-privilege view).

---

## 9. Video KYC & Pre-Shift Gate Documentation (Stages 1–6)
- Stage 1–2 Python FastAPI & Preprocessing: [VIDEO_KYC_ARCHITECTURE.md](VIDEO_KYC_ARCHITECTURE.md), [VIDEO_KYC_MODEL_AND_DEPENDENCY_GUIDE.md](VIDEO_KYC_MODEL_AND_DEPENDENCY_GUIDE.md)
- Stage 3–5 Spring Boot Verification, PostGIS EPSG:4326 Geofencing, RS256 Shift Authorizations, SHA-256 Audit Ledger & API Gate Enforcement: [WORKER_PRE_SHIFT_VERIFICATION.md](WORKER_PRE_SHIFT_VERIFICATION.md), [WORKER_GEOFENCE_VALIDATION.md](WORKER_GEOFENCE_VALIDATION.md), [WORKER_AUTHORIZATION_AND_LEDGER.md](WORKER_AUTHORIZATION_AND_LEDGER.md), [WORKER_GATE_ENFORCEMENT.md](WORKER_GATE_ENFORCEMENT.md)
- Stage 6 React Frontend Integration & Video KYC Gate UI: [WORKER_VIDEO_KYC_UI.md](WORKER_VIDEO_KYC_UI.md)
