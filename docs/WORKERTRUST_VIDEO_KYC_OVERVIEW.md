# InfraPulse WorkerTrust — Video KYC & Pre-Shift Identity Verification Gate

## 1. Executive Summary

InfraPulse WorkerTrust embeds a **Pre-Shift Video KYC & Authorization Gate** directly inside the existing **WorkerTrust & Safety** module (`Workers -> WorkerTrust Safety -> Video KYC Verification`). Rather than operating as a standalone KYC portal or introducing a sixth user role, it connects InfraPulse's existing five-role RBAC hierarchy, worker registration & manager approval workflow, project/work-zone allocations, PostGIS `EPSG:4326` boundary polygons, SHA-256 append-only audit ledger, and operational gatekeepers.

---

## 2. End-to-End Verification & Enforcement Flow

```
[React Operator UI: WorkerVideoKycPanel]
  1. Select Approved & Assigned Worker + Project + EPSG:4326 Zone + Active Shift
  2. Display DPDP Biometric Consent Notice & Record Explicit Consent
  3. Request Server-Issued Randomized Single-Use Challenge (TTL 90s)
  4. Capture Live Multi-Frame Webcam Sequence (or Fallback Upload) + ID Photo + Optional GPS
        |
        v multipart/form-data -> POST /api/workers/verify (Authenticated Spring Boot Gateway)
[Spring Boot Backend: WorkerKycController -> WorkerKycService]
  5. Pre-Biometric 10-Point Eligibility & File Validation (MIME, magic bytes, max size, single-use nonce)
  6. GPS & PostGIS/Polygon Zone Check via GeofenceVerificationService (EPSG:4326, configurable accuracy limit)
  7. Internal Authenticated Service-to-Service Dispatch (X-Worker-Kyc-Secret header)
        |
        v POST /internal/worker-kyc/verify
[Python AI Service: FastAPI app/worker_kyc]
  8. CPU-First Image Validation & Optional Conditional ESRGAN Enhancement (ImageEnhancementService)
  9. Masked Government ID OCR Extraction (OcrExtractionService + privacy.py)
 10. Multi-Frame Challenge-Response Liveness Check (LivenessDetectionService — MediaPipe / CPU Fallback)
 11. Face Detection & Similarity Scoring (FaceVerificationService — OpenCV YuNet + SFace / FaceNet ONNX)
 12. Ephemeral Workdir Destroyed Immediately (0s default retention; zero raw images/embeddings kept)
        |
        v Structured Stage Verdicts + Confidence Metadata (No Raw Embeddings)
[Spring Boot Decision & Governance Layer: WorkerAuthorizationService & WorkerVerificationAuditService]
 13. Policy Evaluation: AUTHORIZED vs INCONCLUSIVE / MANUAL_REVIEW_REQUIRED / FAILED
 14. Mint Shift-Bound RS256 Credential (WORKER-AUTH-YYYY-NNNNNN) + Append SHA-256 Global Audit Event
 15. Enforce Valid Shift Authorization at Site Entry Gate, Geo-Tagged Evidence Upload & Work Execution Start/Release
```

---

## 3. Existing InfraPulse Module Integrations

| Existing Module | Integration Behavior |
|---|---|
| **Worker Registration & Approval (`WorkerService`)** | Rejects pre-shift verification unless worker is registered, manager-approved, unarchived, unsuspended, and holds active valid safety certifications. |
| **Work Zones & Geospatial (`WorkZone`, `GeofenceVerificationService`)** | Validates device GPS against the specific assigned `EPSG:4326` work-zone polygon (never PIN-code fallback alone) and rejects low-accuracy coordinates into manual fallback. |
| **Site Entry Gate (`WorkerSiteAccessService`)** | Enforces active pre-shift authorization (`PRE_SHIFT_KYC_REQUIRED` / `PRE_SHIFT_KYC_REVOKED`) when policy `requirePreShiftKycForSiteEntry` is enabled. |
| **Evidence Submission (`WorkEvidenceService`)** | Rejects geo-tagged trench/cable progress uploads unless an authorized pre-shift record matches worker, project, zone, and shift when `requirePreShiftKycForEvidence` is active. |
| **DAG Execution & Release (`WorkAssignmentService`)** | Gates `WORK_EXECUTION_START` (`IN_PROGRESS`) and `PREREQUISITE_RELEASE` when `requirePreShiftKycForWorkExecution` is active while keeping downstream dependency unlocking intact. |
| **SHA-256 Audit Ledger (`AuditIntegrityService`)** | Records canonical verification, revocation, and manual review decisions directly in the `GLOBAL` hash chain (`worker_verification_audit_events` + `audit_events`). |
| **Notifications (`WorkerNotificationService`)** | Emits role-appropriate operational alerts for manual review routing, authorizations, revocations, and policy events. |

---

## 4. Role-Based Access Control Matrix (5 Existing Profiles)

| Role | Allowed Capabilities | Strictly Blocked |
|---|---|---|
| **Vendor (`VENDOR`)** | View eligibility for own workers, manage own worker consent, request liveness challenges, submit pre-shift KYC, view masked results & own authorization receipts. | Cannot self-approve manual reviews, cannot alter thresholds/policy, cannot revoke credentials, cannot access other vendors' workers (IDOR 403). |
| **Field Engineer (`FIELD_ENGINEER`)** | Run pre-shift verification at gate, inspect worker readiness, validate shift authorizations at QR/site check-in, perform supervised manual gate review decisions (`APPROVED` / `REJECTED`). | Cannot inspect unrelated commercial/admin configurations or alter KYC security thresholds. |
| **Project Manager (`PROJECT_MANAGER`)** | Full visibility across managed projects, inspect KYC sessions/history, resolve `MANUAL_REVIEW_REQUIRED` cases, revoke compromised shift authorizations (`POST .../revoke`). | Cannot bypass backend authorization rules on unassigned projects (IDOR 403). |
| **Platform Admin (`PLATFORM_ADMIN`)** | Inspect Python service health, manage KYC policy & signing key version (`PUT /api/v1/workertrust/kyc/policy`), review sessions/audit integrity, resolve manual review queue, revoke tokens. | Cannot inspect unmasked Aadhaar/PAN numbers or raw biometric embeddings (none stored). |
| **Finance Officer (`FINANCE_OFFICER`)** | Access permitted payment/workforce status metrics via existing WorkerTrust commercial endpoint (`/finance/workforce`). | Blocked (`403 Forbidden`) from KYC biometric verification, selfie/ID review queues, liveness challenges, and authorization management endpoints. |

---

## 5. Honest System Boundaries & Disclaimers

1. **No Unlicensed Government API Simulation:** OCR extraction (`PAN`, `AADHAAR_OFFLINE`, `DRIVING_LICENSE`, `VOTER_ID`, `PASSPORT`, `GOVT_ID`) runs locally on uploaded photographs and extracts masked references solely for operator review. InfraPulse does not fabricate UIDAI CIDR or Income Tax PAN API checks.
2. **CPU-First Model Preloading & Fallback:** If optional local ONNX weights (OpenCV YuNet/SFace or FaceNet), MediaPipe FaceMesh, or EasyOCR weights are not present in `WORKER_KYC_MODEL_DIR` (`allow_runtime_model_downloads=false` by default), stages return `REQUIRES_MANUAL_REVIEW` or `INCONCLUSIVE` honestly instead of spoofing passing confidence scores.
3. **Webcam & GPS Limitations:** Multi-frame browser liveness checks frame diversity and optional pose/EAR cues; they cannot stop every physical presentation attack or virtual webcam attack. Browser GPS coordinates are unverified device telemetry bounded by accuracy checks—never cryptographic proof of physical presence.
4. **Non-Punitive Fairness Guarantee:** Automated failures due to glare, poor lighting, or weak GPS never auto-suspend or penalize workers; workers can immediately retry with a fresh challenge or use the supervised manual gate review workflow.

---

## 6. Related Technical Documents

- [Architecture Design](./VIDEO_KYC_ARCHITECTURE.md)
- [Model & Dependency Guide](./VIDEO_KYC_MODEL_AND_DEPENDENCY_GUIDE.md)
- [Pre-Shift Verification Workflow](./WORKER_PRE_SHIFT_VERIFICATION.md)
- [Polygon Geofence Validation](./WORKER_GEOFENCE_VALIDATION.md)
- [Authorization Token Specification](./WORKER_AUTHORIZATION_TOKEN.md)
- [SHA-256 Audit Ledger Integration](./WORKER_KYC_AUDIT_INTEGRATION.md)
- [Authorization & Ledger Summary](./WORKER_AUTHORIZATION_AND_LEDGER.md)
- [Biometric Privacy & DPDP Compliance](./WORKER_BIOMETRIC_PRIVACY.md)
- [Gate Enforcement Controls](./WORKER_GATE_ENFORCEMENT.md)
- [Frontend UI Guide](./WORKER_VIDEO_KYC_UI.md)
- [QA & Verification Report](./WORKER_KYC_TEST_REPORT.md)
