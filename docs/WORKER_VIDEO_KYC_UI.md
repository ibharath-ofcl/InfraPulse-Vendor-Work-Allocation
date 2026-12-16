# InfraPulse WorkerTrust — Video KYC & Pre-Shift Gate UI (Stage 6)

## 1. Overview
Stage 6 integrates **WorkerTrust & Safety → Video KYC Gate** directly into the existing InfraPulse React/TypeScript SPA while preserving all five internal role workflows (`PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, `FIELD_ENGINEER`, and strict least-privilege isolation for `FINANCE_OFFICER`).

All verification scores, OCR extraction, liveness outcomes, geofence decisions, shift authorizations, and SHA-256 receipts are produced exclusively by the Spring Boot backend (`WorkerKycController`) and internal Python FastAPI service (`worker_kyc`). The frontend never fabricates `liveness_passed`, `face_match_score`, private signing keys, or raw JWT strings.

---

## 2. Frontend Modules Added & Updated

### 2.1 Types & API Clients
- [workertrust.ts](../frontend/src/types/workertrust.ts)
  - Extended `SiteBlockingReason` with `PRE_SHIFT_KYC_REQUIRED`, `PRE_SHIFT_KYC_EXPIRED`, and `PRE_SHIFT_KYC_REVOKED`.
  - Extended `SiteCheckInPayload` and `SiteAccessScanResult` with `shiftAuthorizationRef`.
  - Added Stage 3–5 types: `KycDocumentCategory`, `LivenessChallengeType`, `KycStageStatus`, `KycReviewDecisionStatus`, `KycAuthorizationStatus`, `GeofenceStatus`, `KycEligibilityResponse`, `KycConsentNoticeResponse`, `KycConsentResponse`, `KycChallengeResponse`, `VerificationReceiptDto`, `WorkerVerifyResponse`, `WorkerShiftDto`, `CreateWorkerShiftPayload`, `WorkerShiftAuthorizationDto`, `ShiftAuthorizationValidationResponse`, `PythonKycHealthDto`, `WorkerKycPolicyDto`, `UpdateWorkerKycPolicyPayload`, `ManualKycReviewPayload`, and `VerifyWorkerPreShiftPayload`.
- [workertrustService.ts](../frontend/src/services/workertrustService.ts)
  - Added endpoints for `/v1/workertrust/workers/{workerId}/kyc/eligibility`, `/v1/workertrust/kyc/consent-notice`, `/v1/workertrust/workers/{workerId}/kyc/consent`, `/consent/withdraw`, `/kyc/challenge`, multipart `POST /workers/verify` (`65s` timeout), `/kyc/shifts`, `/kyc/health`, `/kyc/sessions`, `/manual-decision`, `/kyc/authorizations` (`validate`, `revoke`), `/kyc/receipts/{sessionOrAuthRef}`, and `/kyc/policy` (`GET`/`PUT`).
- [evidenceService.ts](../frontend/src/services/evidenceService.ts), [evidence.ts](../frontend/src/types/evidence.ts), & [workAssignment.ts](../frontend/src/types/workAssignment.ts)
  - Added optional `workerId` and `shiftAuthorizationRef` fields so geo-tagged evidence submissions and work status transitions pass valid pre-shift authorization references through to backend enforcement gates.

### 2.2 UI Components
- [WorkerVideoKycPanel.tsx](../frontend/src/pages/workertrust/components/WorkerVideoKycPanel.tsx)
  - **Pre-Shift Verification Gate Wizard**:
    - Scope selector (`Worker`, `Project`, `Work Zone`, `Shift`) with inline **Schedule Shift** creation (`createKycShift`) and real-time 10-point **Eligibility Checklist** (`checkKycEligibility`).
    - **DPDP Biometric Consent Disclosure**: displays `purposeNotice`, `processingService`, `retentionDisclosure`, `alternativeMethodNotice`, and explicit `Record Informed Consent` / `Withdraw Consent` actions.
    - **Randomized Server Challenge**: requests single-use challenges (`BLINK`, `TURN_LEFT`, `TURN_RIGHT`, `LOOK_CENTER`) with live countdown TTL indicator.
    - **Document Upload & Cross-Browser Webcam Capture**: standard `navigator.mediaDevices.getUserMedia` + `<video>` + offscreen `<canvas>` JPEG frame extraction (`drawImage` / `toBlob`) with guaranteed `MediaStream` track cleanup on unmount, paired with an accessible **Fallback Selfie Frame Upload** input when cameras are unavailable or denied.
    - **Optional Device GPS Disclosure**: attaches browser coordinates (`EPSG:4326`) with explicit accuracy/limitations notice and routes low-accuracy or missing-GPS captures cleanly to manual supervisor review.
    - **Structured Outcome Card & Worker History**: displays per-stage results (`OCR`, `Face Comparison`, `Challenge Liveness`, `Zone Geofence`) and opens the **SHA-256 Verification Receipt** modal.
- [WorkerKycGovernancePanel.tsx](../frontend/src/pages/workertrust/components/WorkerKycGovernancePanel.tsx)
  - Filterable Pre-Shift Verification Sessions & Manual Review Queue (`MANUAL_REVIEW_REQUIRED` / `INCONCLUSIVE`), Shift Authorizations table with revocation dialog, and backend reference validator (`validateShiftAuthorization`).
  - Manual review approve/reject and revocation actions render only for `PLATFORM_ADMIN`, `PROJECT_MANAGER`, and `FIELD_ENGINEER` (`canReviewOrRevoke=true`), never for `VENDOR` or `FINANCE_OFFICER`.
- [WorkerKycReceiptDialog.tsx](../frontend/src/pages/workertrust/components/WorkerKycReceiptDialog.tsx)
  - Accessible native `<dialog>` (`showModal()` with `overscroll-behavior: contain` styling in [index.css](../frontend/src/styles/index.css), Escape dismissal, and initial focus on Close button) presenting `WORKER-AUTH-...`, masked scope metadata, `RS256` key version, token fingerprint, and SHA-256 hash chain fields without exposing raw JWTs or private keys.

### 2.3 Cross-Module Integration
- [WorkerTrustDashboardPage.tsx](../frontend/src/pages/workertrust/WorkerTrustDashboardPage.tsx): added `Video KYC Gate` (`video-kyc`) tab for `PLATFORM_ADMIN`, `PROJECT_MANAGER`, `VENDOR`, and `FIELD_ENGINEER` (hidden from `FINANCE_OFFICER`), supporting `?tab=video-kyc` navigation.
- [WorkerSiteSecurityPanels.tsx](../frontend/src/pages/workertrust/components/WorkerSiteSecurityPanels.tsx): extended `GateTerminalPanel` with optional `shiftAuthorizationRef` input and clear display of `PRE_SHIFT_KYC_*` blocking reasons.
- [WorkerAdminFinancePanels.tsx](../frontend/src/pages/workertrust/components/WorkerAdminFinancePanels.tsx): added **Video KYC & Pre-Shift Verification Gate Policy** configuration card (`PLATFORM_ADMIN` write access; read-only for `PROJECT_MANAGER`) displaying signing key fingerprint, biometric/GPS thresholds, and Stage 5 enforcement toggles.
- [EvidenceUploadPanel.tsx](../frontend/src/components/evidence/EvidenceUploadPanel.tsx), [EvidenceGallery.tsx](../frontend/src/components/evidence/EvidenceGallery.tsx), & [WorkAssignmentDetailPage.tsx](../frontend/src/pages/WorkAssignmentDetailPage.tsx): wired optional `shiftAuthorizationRef` / `workerId` parameters and prevented HTTP 4xx policy rejections from silently falling back to demo local state.

---

## 3. Automated Testing
- [workerKyc.test.tsx](../frontend/src/tests/workerKyc.test.tsx): Vitest suite covering multipart form serialization without client biometric flags, evidence `shiftAuthorizationRef` upload forwarding, native `<dialog>` SHA-256 receipt rendering without token/key leakage, and role-based UI controls (`canReviewOrRevoke` gating).
