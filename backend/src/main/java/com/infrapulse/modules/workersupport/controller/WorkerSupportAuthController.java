package com.infrapulse.modules.workersupport.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workersupport.dto.WorkerIdentitySummaryDto;
import com.infrapulse.modules.workersupport.dto.WorkerSupportAuthResponse;
import com.infrapulse.modules.workersupport.dto.WorkerSupportQrSessionRequest;
import com.infrapulse.modules.workersupport.dto.WorkerSupportSessionRequest;
import com.infrapulse.modules.workersupport.service.WorkerSupportAuthService;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/worker-support")
public class WorkerSupportAuthController {

    private final WorkerSupportAuthService authService;

    public WorkerSupportAuthController(WorkerSupportAuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/auth/session")
    public ResponseEntity<ApiResponse<WorkerSupportAuthResponse>> createSession(
        @Valid @RequestBody WorkerSupportSessionRequest request
    ) {
        WorkerSupportAuthResponse response = authService.authenticateByCodeAndPhone(request);
        return ResponseEntity.ok(ApiResponse.success("Worker Support session authenticated", response));
    }

    @PostMapping("/auth/qr-session")
    public ResponseEntity<ApiResponse<WorkerSupportAuthResponse>> createQrSession(
        @Valid @RequestBody WorkerSupportQrSessionRequest request
    ) {
        WorkerSupportAuthResponse response = authService.authenticateByQr(request);
        return ResponseEntity.ok(ApiResponse.success("Worker Support QR credential authenticated", response));
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerIdentitySummaryDto>> getCurrentWorker(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        WorkerIdentitySummaryDto summary = authService.getCurrentWorkerSummary(authentication, workerId);
        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    @GetMapping("/workers/eligible")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<WorkerIdentitySummaryDto>>> listEligibleWorkersForOperator(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<WorkerIdentitySummaryDto> workers = authService.listAccessibleWorkersForOperator(principal);
        return ResponseEntity.ok(ApiResponse.success(workers));
    }
}
