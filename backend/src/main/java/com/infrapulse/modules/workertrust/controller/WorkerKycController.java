package com.infrapulse.modules.workertrust.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;
import com.infrapulse.modules.workertrust.enums.KycDocumentCategory;
import com.infrapulse.modules.workertrust.service.WorkerAuthorizationService;
import com.infrapulse.modules.workertrust.service.WorkerKycService;
import com.infrapulse.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.List;

@RestController
public class WorkerKycController {

    private final WorkerKycService workerKycService;
    private final WorkerAuthorizationService workerAuthorizationService;

    public WorkerKycController(
        WorkerKycService workerKycService,
        WorkerAuthorizationService workerAuthorizationService
    ) {
        this.workerKycService = workerKycService;
        this.workerAuthorizationService = workerAuthorizationService;
    }

    @PostMapping(
        value = {"/api/workers/verify", "/api/v1/workertrust/kyc/verify", "/api/workertrust/kyc/verify"},
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<WorkerVerifyResponse>> verifyWorkerPreShift(
        @RequestParam(name = "worker_id", required = false) String workerId,
        @RequestParam(name = "workerId", required = false) String workerIdCamel,
        @RequestParam(name = "assigned_project_id", required = false) String assignedProjectId,
        @RequestParam(name = "project_id", required = false) String projectIdSnake,
        @RequestParam(name = "projectId", required = false) String projectIdCamel,
        @RequestParam(name = "zone_id", required = false) String zoneId,
        @RequestParam(name = "work_zone_id", required = false) String workZoneIdSnake,
        @RequestParam(name = "workZoneId", required = false) String workZoneIdCamel,
        @RequestParam(name = "shift_id", required = false) String shiftId,
        @RequestParam(name = "shiftId", required = false) String shiftIdCamel,
        @RequestParam(name = "gps_lat", required = false) BigDecimal gpsLat,
        @RequestParam(name = "gps_lng", required = false) BigDecimal gpsLng,
        @RequestParam(name = "gps_accuracy", required = false) BigDecimal gpsAccuracy,
        @RequestParam(name = "challenge_id", required = false) String challengeId,
        @RequestParam(name = "challengeId", required = false) String challengeIdCamel,
        @RequestParam(name = "document_type", required = false) KycDocumentCategory documentType,
        @RequestParam(name = "consent_confirmed", required = false) Boolean consentConfirmed,
        @RequestParam(name = "consentConfirmed", required = false) Boolean consentConfirmedCamel,
        @RequestParam(name = "capture_metadata", required = false) String captureMetadata,
        @RequestPart(name = "id_image", required = false) MultipartFile idImage,
        @RequestPart(name = "selfie_frames", required = false) List<MultipartFile> selfieFrames,
        HttpServletRequest servletRequest,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        String effectiveWorkerId = firstNonBlank(workerId, workerIdCamel);
        String effectiveProjectId = firstNonBlank(assignedProjectId, projectIdSnake, projectIdCamel);
        String effectiveZoneId = firstNonBlank(zoneId, workZoneIdSnake, workZoneIdCamel);
        String effectiveShiftId = firstNonBlank(shiftId, shiftIdCamel);
        String effectiveChallengeId = firstNonBlank(challengeId, challengeIdCamel);
        Boolean effectiveConsent = consentConfirmed != null ? consentConfirmed : consentConfirmedCamel;

        boolean clientSpoofAttempt = servletRequest != null && (
            servletRequest.getParameter("liveness_passed") != null
            || servletRequest.getParameter("livenessPassed") != null
            || servletRequest.getParameter("face_match_score") != null
            || servletRequest.getParameter("faceMatchScore") != null
        );

        WorkerVerifyResponse result = workerKycService.verifyWorkerPreShift(
            effectiveWorkerId,
            effectiveProjectId,
            effectiveZoneId,
            effectiveShiftId,
            gpsLat,
            gpsLng,
            gpsAccuracy,
            effectiveChallengeId,
            documentType,
            effectiveConsent,
            captureMetadata,
            idImage,
            selfieFrames,
            clientSpoofAttempt,
            principal.getUser()
        );

        return ResponseEntity.ok(ApiResponse.success(
            "Pre-shift Video KYC verification completed with status: " + result.overallStatus().name(),
            result
        ));
    }

    @GetMapping({"/api/v1/workertrust/workers/{workerId}/kyc/eligibility", "/api/workertrust/workers/{workerId}/kyc/eligibility"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<KycEligibilityResponse>> checkEligibility(
        @PathVariable String workerId,
        @RequestParam String projectId,
        @RequestParam String workZoneId,
        @RequestParam String shiftId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        KycEligibilityResponse response = workerKycService.checkEligibility(
            workerId, projectId, workZoneId, shiftId, principal.getUser()
        );
        return ResponseEntity.ok(ApiResponse.success("Worker KYC eligibility evaluated", response));
    }

    @GetMapping({"/api/v1/workertrust/kyc/consent-notice", "/api/workertrust/kyc/consent-notice"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<KycConsentNoticeResponse>> getConsentNotice(
        @RequestParam(required = false) String workerId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        KycConsentNoticeResponse notice = workerKycService.getConsentNotice(workerId, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("DPDP Video KYC consent disclosure retrieved", notice));
    }

    @PostMapping({"/api/v1/workertrust/workers/{workerId}/kyc/consent", "/api/workertrust/workers/{workerId}/kyc/consent"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<KycConsentResponse>> recordConsent(
        @PathVariable String workerId,
        @Valid @RequestBody RecordKycConsentRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        KycConsentResponse response = workerKycService.recordConsent(workerId, request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Biometric verification consent recorded", response));
    }

    @PostMapping({"/api/v1/workertrust/workers/{workerId}/kyc/consent/withdraw", "/api/workertrust/workers/{workerId}/kyc/consent/withdraw"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<KycConsentResponse>> withdrawConsent(
        @PathVariable String workerId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        KycConsentResponse response = workerKycService.withdrawConsent(workerId, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Biometric verification consent withdrawn", response));
    }

    @PostMapping({"/api/v1/workertrust/workers/{workerId}/kyc/challenge", "/api/workertrust/workers/{workerId}/kyc/challenge"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<KycChallengeResponse>> issueChallenge(
        @PathVariable String workerId,
        @Valid @RequestBody CreateKycChallengeRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        KycChallengeResponse challenge = workerKycService.issueChallenge(workerId, request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Randomized single-use liveness challenge generated", challenge));
    }

    @GetMapping({"/api/v1/workertrust/workers/{workerId}/kyc/sessions", "/api/workertrust/workers/{workerId}/kyc/sessions"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<List<WorkerVerifyResponse>>> getWorkerKycHistory(
        @PathVariable String workerId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<WorkerVerifyResponse> history = workerKycService.getWorkerKycHistory(workerId, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker KYC verification history retrieved", history));
    }

    @GetMapping({"/api/v1/workertrust/kyc/sessions/{sessionId}", "/api/workertrust/kyc/sessions/{sessionId}"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<WorkerVerifyResponse>> getSessionById(
        @PathVariable String sessionId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerVerifyResponse session = workerKycService.getSessionById(sessionId, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("KYC verification session retrieved", session));
    }

    @GetMapping({"/api/v1/workertrust/kyc/sessions", "/api/workertrust/kyc/sessions"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<Page<WorkerVerifyResponse>>> listSessions(
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) KycAuthorizationStatus status,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "15") int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Page<WorkerVerifyResponse> sessions = workerKycService.listSessions(projectId, status, page, size, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("KYC verification sessions retrieved", sessions));
    }

    @GetMapping({"/api/v1/workertrust/kyc/shifts", "/api/workertrust/kyc/shifts"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<List<WorkerShiftDto>>> listShifts(
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) String workZoneId,
        @RequestParam(defaultValue = "false") boolean activeOnly,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<WorkerShiftDto> shifts = workerKycService.listShifts(projectId, workZoneId, activeOnly, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker shifts retrieved", shifts));
    }

    @PostMapping({"/api/v1/workertrust/kyc/shifts", "/api/workertrust/kyc/shifts"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<WorkerShiftDto>> createShift(
        @Valid @RequestBody CreateWorkerShiftRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerShiftDto created = workerKycService.createShift(request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Worker shift created", created));
    }

    @GetMapping({"/api/v1/workertrust/kyc/health", "/api/workertrust/kyc/health"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<PythonKycHealthDto>> getServiceHealth() {
        return ResponseEntity.ok(ApiResponse.success("Worker KYC engine health status retrieved", workerKycService.getServiceHealth()));
    }

    // ---- Stage 4: Shift Authorizations, Manual Review Decisions, Revocation & Audit Receipts ----

    @PostMapping({"/api/v1/workertrust/kyc/sessions/{sessionId}/manual-decision", "/api/workertrust/kyc/sessions/{sessionId}/manual-decision"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<WorkerShiftAuthorizationDto>> processManualDecision(
        @PathVariable String sessionId,
        @Valid @RequestBody ManualKycReviewRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerShiftAuthorizationDto auth = workerAuthorizationService.processManualReviewDecision(sessionId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success(
            auth != null ? "Supervisor approved verification and issued shift authorization" : "Supervisor rejected verification session",
            auth
        ));
    }

    @PostMapping({"/api/v1/workertrust/kyc/authorizations/{referenceOrId}/revoke", "/api/workertrust/kyc/authorizations/{referenceOrId}/revoke"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<WorkerShiftAuthorizationDto>> revokeAuthorization(
        @PathVariable String referenceOrId,
        @Valid @RequestBody RevokeAuthorizationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerShiftAuthorizationDto revoked = workerAuthorizationService.revokeAuthorization(referenceOrId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Shift authorization revoked", revoked));
    }

    @PostMapping({"/api/v1/workertrust/kyc/authorizations/validate", "/api/workertrust/kyc/authorizations/validate"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR')")
    public ResponseEntity<ApiResponse<ShiftAuthorizationValidationResponse>> validateShiftAuthorization(
        @Valid @RequestBody ValidateShiftAuthorizationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        ShiftAuthorizationValidationResponse outcome = workerAuthorizationService.validateShiftAuthorization(request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Shift authorization validation evaluated", outcome));
    }

    @GetMapping({"/api/v1/workertrust/kyc/authorizations/{referenceOrId}", "/api/workertrust/kyc/authorizations/{referenceOrId}"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR')")
    public ResponseEntity<ApiResponse<WorkerShiftAuthorizationDto>> getAuthorization(
        @PathVariable String referenceOrId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Shift authorization retrieved",
            workerAuthorizationService.getAuthorization(referenceOrId, principal.getUser())
        ));
    }

    @GetMapping({"/api/v1/workertrust/workers/{workerId}/kyc/authorizations", "/api/workertrust/workers/{workerId}/kyc/authorizations"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR')")
    public ResponseEntity<ApiResponse<List<WorkerShiftAuthorizationDto>>> listWorkerAuthorizations(
        @PathVariable String workerId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Worker shift authorizations retrieved",
            workerAuthorizationService.listWorkerAuthorizations(workerId, principal.getUser())
        ));
    }

    @GetMapping({"/api/v1/workertrust/kyc/authorizations", "/api/workertrust/kyc/authorizations"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR')")
    public ResponseEntity<ApiResponse<Page<WorkerShiftAuthorizationDto>>> listAuthorizations(
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) KycAuthorizationStatus status,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "15") int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Shift authorizations retrieved",
            workerAuthorizationService.listAuthorizations(projectId, status, page, size, principal.getUser())
        ));
    }

    @GetMapping({"/api/v1/workertrust/kyc/receipts/{sessionOrAuthRef}", "/api/workertrust/kyc/receipts/{sessionOrAuthRef}"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR')")
    public ResponseEntity<ApiResponse<VerificationReceiptDto>> getVerificationReceipt(
        @PathVariable String sessionOrAuthRef,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "SHA-256 verification audit receipt retrieved",
            workerAuthorizationService.getVerificationReceipt(sessionOrAuthRef, principal.getUser())
        ));
    }

    @GetMapping({"/api/v1/workertrust/kyc/policy", "/api/workertrust/kyc/policy"})
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR')")
    public ResponseEntity<ApiResponse<WorkerKycPolicyDto>> getKycPolicy() {
        return ResponseEntity.ok(ApiResponse.success("Worker KYC policy retrieved", workerAuthorizationService.getKycPolicy()));
    }

    @PutMapping({"/api/v1/workertrust/kyc/policy", "/api/workertrust/kyc/policy"})
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<WorkerKycPolicyDto>> updateKycPolicy(
        @Valid @RequestBody UpdateKycPolicyRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Worker KYC policy updated",
            workerAuthorizationService.updateKycPolicy(request, principal.getUser())
        ));
    }

    private String firstNonBlank(String... candidates) {
        if (candidates == null) {
            return null;
        }
        for (String c : candidates) {
            if (c != null && !c.isBlank()) {
                return c.trim();
            }
        }
        return null;
    }
}
