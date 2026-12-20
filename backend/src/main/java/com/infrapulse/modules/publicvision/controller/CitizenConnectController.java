package com.infrapulse.modules.publicvision.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.publicvision.dto.CitizenConnectDtos.*;
import com.infrapulse.modules.publicvision.enums.CitizenReportCategory;
import com.infrapulse.modules.publicvision.enums.CitizenReportStatus;
import com.infrapulse.modules.publicvision.service.CitizenConnectService;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/citizen-reports")
public class CitizenConnectController {

    private final CitizenConnectService citizenConnectService;

    public CitizenConnectController(CitizenConnectService citizenConnectService) {
        this.citizenConnectService = citizenConnectService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<Page<CitizenReportAdminResponse>>> listInternalReports(
        @RequestParam(required = false) String publicProjectId,
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) CitizenReportStatus status,
        @RequestParam(required = false) CitizenReportCategory category,
        @RequestParam(required = false) String pinCode,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<CitizenReportAdminResponse> result = citizenConnectService.listInternalReports(
            publicProjectId, projectId, status, category, pinCode, pageable
        );
        return ResponseEntity.ok(ApiResponse.success("Citizen reports retrieved", result));
    }

    @PatchMapping("/{reportId}/status")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<CitizenReportAdminResponse>> updateReportStatus(
        @PathVariable String reportId,
        @Valid @RequestBody UpdateCitizenReportStatusRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        User actor = principal != null ? principal.getUser() : null;
        CitizenReportAdminResponse updated = citizenConnectService.updateReportStatus(reportId, request, actor);
        return ResponseEntity.ok(ApiResponse.success("Citizen report updated", updated));
    }
}
