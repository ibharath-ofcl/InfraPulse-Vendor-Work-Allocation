package com.infrapulse.modules.workertrust.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.common.dto.AuditEventDto;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.service.*;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping({"/api/v1/workertrust", "/api/workertrust"})
public class WorkerTrustController {

    private final WorkerService workerService;
    private final WorkerAssignmentService assignmentService;
    private final WorkerSiteAccessService siteAccessService;
    private final WorkerIncidentService incidentService;
    private final WorkerAnalyticsService analyticsService;
    private final WorkerNotificationService notificationService;

    public WorkerTrustController(
        WorkerService workerService,
        WorkerAssignmentService assignmentService,
        WorkerSiteAccessService siteAccessService,
        WorkerIncidentService incidentService,
        WorkerAnalyticsService analyticsService,
        WorkerNotificationService notificationService
    ) {
        this.workerService = workerService;
        this.assignmentService = assignmentService;
        this.siteAccessService = siteAccessService;
        this.incidentService = incidentService;
        this.analyticsService = analyticsService;
        this.notificationService = notificationService;
    }

    // --- Worker Lifecycle & Directory ---

    @PostMapping("/workers")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR') or hasAuthority('WORKER_REGISTER')")
    public ResponseEntity<ApiResponse<WorkerSummaryResponse>> registerWorker(
        @Valid @RequestBody RegisterWorkerRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerSummaryResponse response = workerService.registerWorker(request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Worker registered successfully with unique ID", response));
    }

    @PutMapping("/workers/{id}")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'VENDOR') or hasAuthority('WORKER_REGISTER')")
    public ResponseEntity<ApiResponse<WorkerDetailResponse>> updateWorker(
        @PathVariable String id,
        @Valid @RequestBody UpdateWorkerRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDetailResponse response = workerService.updateWorker(id, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker profile updated successfully", response));
    }

    @GetMapping("/workers")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER') or hasAuthority('WORKER_VIEW')")
    public ResponseEntity<ApiResponse<Page<WorkerSummaryResponse>>> listWorkers(
        @RequestParam(required = false) WorkerStatus status,
        @RequestParam(required = false) String search,
        @RequestParam(required = false) String vendorId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "15") int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Page<WorkerSummaryResponse> response = workerService.listWorkers(status, search, vendorId, page, size, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Workers retrieved successfully", response));
    }

    @GetMapping("/workers/{id}")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER') or hasAuthority('WORKER_VIEW')")
    public ResponseEntity<ApiResponse<WorkerDetailResponse>> getWorkerDetail(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDetailResponse response = workerService.getWorkerDetail(id, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker details retrieved successfully", response));
    }

    // --- Profile Photograph & Real Multipart Document Vault ---

    @PostMapping(value = "/workers/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR') or hasAuthority('WORKER_REGISTER')")
    public ResponseEntity<ApiResponse<WorkerDetailResponse>> uploadPhoto(
        @PathVariable String id,
        @RequestParam("file") MultipartFile file,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDetailResponse response = workerService.uploadWorkerPhoto(id, file, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker profile photograph uploaded securely", response));
    }

    @GetMapping("/workers/{id}/photo")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER') or hasAuthority('WORKER_VIEW')")
    public ResponseEntity<Resource> getWorkerPhoto(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerService.DocumentFilePayload payload = workerService.loadWorkerPhoto(id, principal.getUser());
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(payload.contentType()))
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + payload.originalFilename() + "\"")
            .body(payload.resource());
    }

    @PostMapping(value = "/workers/{id}/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR') or hasAuthority('WORKER_REGISTER')")
    public ResponseEntity<ApiResponse<WorkerDocumentDto>> uploadDocumentFile(
        @PathVariable String id,
        @RequestParam("documentType") DocumentType documentType,
        @RequestParam("file") MultipartFile file,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDocumentDto response = workerService.uploadDocumentFile(id, documentType, file, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Document file persisted securely in WorkerTrust vault", response));
    }

    @PostMapping("/workers/{id}/documents")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR') or hasAuthority('WORKER_REGISTER')")
    public ResponseEntity<ApiResponse<WorkerDocumentDto>> uploadDocument(
        @PathVariable String id,
        @RequestParam DocumentType documentType,
        @RequestParam String originalFilename,
        @RequestParam String contentType,
        @RequestParam Long fileSize,
        @RequestParam(required = false) String secureStorageReference,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDocumentDto response = workerService.uploadDocument(
            id, documentType, originalFilename, contentType, fileSize, secureStorageReference, principal.getUser()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Document uploaded successfully to secure vault", response));
    }

    @GetMapping("/documents/{documentId}/file")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR')")
    public ResponseEntity<Resource> downloadDocumentFile(
        @PathVariable String documentId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerService.DocumentFilePayload payload = workerService.loadDocumentFile(documentId, principal.getUser());
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(payload.contentType()))
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + payload.originalFilename() + "\"")
            .body(payload.resource());
    }

    @PatchMapping("/documents/{documentId}/review")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_VERIFY')")
    public ResponseEntity<ApiResponse<WorkerDocumentDto>> reviewDocument(
        @PathVariable String documentId,
        @Valid @RequestBody ReviewDocumentRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDocumentDto response = workerService.reviewDocument(documentId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Document review updated successfully", response));
    }

    // --- Consented Identity Verification ---

    @PostMapping("/workers/{id}/verifications")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'VENDOR', 'PROJECT_MANAGER') or hasAuthority('WORKER_REGISTER')")
    public ResponseEntity<ApiResponse<WorkerVerificationDto>> submitVerification(
        @PathVariable String id,
        @Valid @RequestBody SubmitVerificationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerVerificationDto response = workerService.submitVerification(id, request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Identity verification submission recorded with informed consent", response));
    }

    @PatchMapping("/verifications/{verificationId}/review")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_VERIFY')")
    public ResponseEntity<ApiResponse<WorkerVerificationDto>> reviewVerification(
        @PathVariable String verificationId,
        @Valid @RequestBody UpdateVerificationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerVerificationDto response = workerService.reviewVerification(verificationId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Verification status updated successfully", response));
    }

    // --- Certifications ---

    @PostMapping("/workers/{id}/certifications")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR') or hasAuthority('WORKER_REGISTER')")
    public ResponseEntity<ApiResponse<WorkerCertificationDto>> addCertification(
        @PathVariable String id,
        @Valid @RequestBody AddCertificationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerCertificationDto response = workerService.addCertification(id, request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Certification added successfully", response));
    }

    @PatchMapping("/certifications/{certId}/verify")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_VERIFY')")
    public ResponseEntity<ApiResponse<WorkerCertificationDto>> verifyCertification(
        @PathVariable String certId,
        @RequestParam CertificationStatus status,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerCertificationDto response = workerService.verifyCertification(certId, status, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Certification verification updated", response));
    }

    // --- Approval & Lifecycle Management ---

    @PostMapping("/workers/{id}/approval")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_APPROVE')")
    public ResponseEntity<ApiResponse<WorkerDetailResponse>> approveWorker(
        @PathVariable String id,
        @Valid @RequestBody WorkerApprovalRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDetailResponse response = workerService.approveOrRejectWorker(id, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker approval decision recorded successfully", response));
    }

    @PostMapping("/workers/{id}/suspend")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_SAFETY')")
    public ResponseEntity<ApiResponse<WorkerDetailResponse>> suspendWorker(
        @PathVariable String id,
        @Valid @RequestBody SuspendWorkerRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDetailResponse response = workerService.suspendWorker(id, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker access suspended successfully", response));
    }

    @PostMapping("/workers/{id}/reactivate")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_SAFETY')")
    public ResponseEntity<ApiResponse<WorkerDetailResponse>> reactivateWorker(
        @PathVariable String id,
        @Valid @RequestBody ReactivateWorkerRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerDetailResponse response = workerService.reactivateWorker(id, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker reactivated and cleared for assignment", response));
    }

    // --- QR Credential & Badges ---

    @GetMapping("/workers/{id}/qr-badge")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<WorkerQrBadgeResponse>> getWorkerQrBadge(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerQrBadgeResponse response = siteAccessService.generateOrGetQrBadge(id, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker QR badge retrieved successfully", response));
    }

    @PostMapping("/workers/{id}/qr-badge/revoke")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_APPROVE')")
    public ResponseEntity<ApiResponse<WorkerQrBadgeResponse>> revokeWorkerQrBadge(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerQrBadgeResponse response = siteAccessService.revokeQrBadge(id, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker QR credential revoked", response));
    }

    @PostMapping("/workers/{id}/qr-badge/regenerate")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_APPROVE')")
    public ResponseEntity<ApiResponse<WorkerQrBadgeResponse>> regenerateWorkerQrBadge(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerQrBadgeResponse response = siteAccessService.regenerateQrBadge(id, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker QR credential regenerated", response));
    }

    // --- Project & Work Zone Allocation ---

    @PostMapping("/workers/{id}/assignments")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR') or hasAuthority('WORKER_ASSIGN')")
    public ResponseEntity<ApiResponse<WorkerAssignmentDto>> assignWorker(
        @PathVariable String id,
        @Valid @RequestBody AssignWorkerRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerAssignmentDto response = assignmentService.assignWorker(id, request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Worker assigned to project work zone successfully", response));
    }

    @DeleteMapping("/assignments/{assignmentId}")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR') or hasAuthority('WORKER_ASSIGN')")
    public ResponseEntity<ApiResponse<WorkerAssignmentDto>> cancelAssignment(
        @PathVariable String assignmentId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerAssignmentDto response = assignmentService.cancelAssignment(assignmentId, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Worker assignment cancelled successfully", response));
    }

    // --- Site Entry, Exit & Attendance Operations ---

    @PostMapping("/site-access/validate-qr")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER') or hasAuthority('WORKER_SITE_ACCESS')")
    public ResponseEntity<ApiResponse<SiteAccessScanResult>> validateQrAccess(
        @Valid @RequestBody SiteCheckInRequest request
    ) {
        SiteAccessScanResult result = siteAccessService.validateQrAccess(request);
        String msg = result.allowed() ? "QR Validation PASSED" : "QR Validation BLOCKED: " + result.blockingReason();
        return ResponseEntity.ok(ApiResponse.success(msg, result));
    }

    @PostMapping("/site-access/check-in")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER') or hasAuthority('WORKER_SITE_ACCESS')")
    public ResponseEntity<ApiResponse<SiteAccessScanResult>> checkIn(
        @Valid @RequestBody SiteCheckInRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        SiteAccessScanResult result = siteAccessService.checkIn(request, principal.getUser());
        String msg = result.allowed() ? "Site entry ALLOWED" : "Site entry BLOCKED: " + result.blockingReason();
        return ResponseEntity.ok(ApiResponse.success(msg, result));
    }

    @PostMapping("/site-access/check-out")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER') or hasAuthority('WORKER_SITE_ACCESS')")
    public ResponseEntity<ApiResponse<SiteAccessScanResult>> checkOut(
        @Valid @RequestBody SiteCheckOutRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        SiteAccessScanResult result = siteAccessService.checkOut(request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Site check-out recorded successfully", result));
    }

    @GetMapping("/site-access/emergency-headcount")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'FINANCE_OFFICER') or hasAuthority('WORKER_HEADCOUNT')")
    public ResponseEntity<ApiResponse<EmergencyHeadcountResponse>> getEmergencyHeadcount(
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) String workZoneId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        EmergencyHeadcountResponse response = siteAccessService.getEmergencyHeadcount(projectId, workZoneId, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Emergency workforce headcount generated", response));
    }

    @GetMapping("/site-access/attendance")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER') or hasAuthority('WORKER_VIEW')")
    public ResponseEntity<ApiResponse<Page<WorkerSiteAccessDto>>> getAttendanceHistory(
        @RequestParam(required = false) String vendorId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Page<WorkerSiteAccessDto> response = siteAccessService.getAttendanceHistory(vendorId, page, size, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Attendance history retrieved successfully", response));
    }

    // --- Safety & Incident Management ---

    @PostMapping("/incidents")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR') or hasAuthority('WORKER_SAFETY')")
    public ResponseEntity<ApiResponse<WorkerIncidentDto>> reportIncident(
        @Valid @RequestBody ReportIncidentRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerIncidentDto response = incidentService.reportIncident(request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Safety incident reported successfully", response));
    }

    @PostMapping(value = "/incidents/{id}/evidence", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR') or hasAuthority('WORKER_SAFETY')")
    public ResponseEntity<ApiResponse<WorkerIncidentDto>> attachIncidentEvidence(
        @PathVariable String id,
        @RequestParam("file") MultipartFile file,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerIncidentDto response = incidentService.attachIncidentEvidence(id, file, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Incident evidence attached securely", response));
    }

    @GetMapping("/incidents")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER', 'VENDOR') or hasAuthority('WORKER_SAFETY')")
    public ResponseEntity<ApiResponse<Page<WorkerIncidentDto>>> listIncidents(
        @RequestParam(required = false) IncidentStatus status,
        @RequestParam(required = false) IncidentSeverity severity,
        @RequestParam(required = false) String projectId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "15") int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Page<WorkerIncidentDto> response = incidentService.listIncidents(status, severity, projectId, page, size, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Incidents retrieved successfully", response));
    }

    @PatchMapping("/incidents/{id}/resolve")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER') or hasAuthority('WORKER_SAFETY')")
    public ResponseEntity<ApiResponse<WorkerIncidentDto>> resolveIncident(
        @PathVariable String id,
        @Valid @RequestBody ResolveIncidentRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerIncidentDto response = incidentService.resolveIncident(id, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Incident resolved and closed", response));
    }

    // --- Notifications, Audit History, Admin Policy & Finance View ---

    @GetMapping("/notifications")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Page<WorkerNotificationDto>>> listNotifications(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Page<WorkerNotificationDto> response = notificationService.listForUser(principal.getUser(), page, size);
        return ResponseEntity.ok(ApiResponse.success("Notifications retrieved", response));
    }

    @GetMapping("/notifications/unread-count")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<Map<String, Long>>> getUnreadNotificationCount(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        long count = notificationService.countUnreadForUser(principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Unread notification count retrieved", Map.of("unreadCount", count)));
    }

    @PatchMapping("/notifications/{id}/read")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<WorkerNotificationDto>> markNotificationRead(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkerNotificationDto response = notificationService.markRead(id, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Notification marked as read", response));
    }

    @GetMapping("/audit")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR')")
    public ResponseEntity<ApiResponse<Page<AuditEventDto>>> listWorkerTrustAuditEvents(
        @RequestParam(required = false) String workerId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "25") int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Page<AuditEventDto> response = workerService.listAuditEvents(workerId, page, size, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("WorkerTrust audit events retrieved", response));
    }

    @GetMapping("/admin/policies")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<WorkerTrustPolicyDto>> getWorkerTrustPolicies() {
        return ResponseEntity.ok(ApiResponse.success("WorkerTrust policies retrieved", workerService.getDefaultPolicy()));
    }

    @PutMapping("/admin/policies")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<WorkerTrustPolicyDto>> updateWorkerTrustPolicies(
        @Valid @RequestBody UpdateWorkerTrustPolicyRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("WorkerTrust policies updated", workerService.updateDefaultPolicy(request, principal.getUser())));
    }

    @GetMapping("/finance/workforce-records")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'FINANCE_OFFICER', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<List<FinanceWorkforceRecordDto>>> getFinanceWorkforceRecords(
        @RequestParam(required = false) String vendorId,
        @RequestParam(required = false) String projectId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Commercial workforce records retrieved",
            analyticsService.getFinanceWorkforceRecords(vendorId, projectId, principal.getUser())
        ));
    }

    // --- Workforce Analytics ---

    @GetMapping("/analytics")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FINANCE_OFFICER', 'VENDOR', 'FIELD_ENGINEER') or hasAuthority('WORKER_ANALYTICS')")
    public ResponseEntity<ApiResponse<WorkforceAnalyticsResponse>> getAnalytics(
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) String vendorId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorkforceAnalyticsResponse response = analyticsService.getAnalytics(projectId, vendorId, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Workforce analytics retrieved successfully", response));
    }
}
