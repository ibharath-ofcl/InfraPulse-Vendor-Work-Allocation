package com.infrapulse.modules.workersupport.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workersupport.dto.SelectActiveSiteRequest;
import com.infrapulse.modules.workersupport.dto.WorkerSupportHomeResponse;
import com.infrapulse.modules.workersupport.dto.WorkerWelfareNotificationDto;
import com.infrapulse.modules.workersupport.service.WorkerSupportHomeService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/worker-support")
public class WorkerSupportHomeController {

    private final WorkerSupportHomeService homeService;

    public WorkerSupportHomeController(WorkerSupportHomeService homeService) {
        this.homeService = homeService;
    }

    @GetMapping("/home")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerSupportHomeResponse>> getHome(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        WorkerSupportHomeResponse response = homeService.getHome(authentication, workerId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/home/active-site")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerSupportHomeResponse>> selectActiveSite(
        Authentication authentication,
        @RequestParam(required = false) String workerId,
        @Valid @RequestBody SelectActiveSiteRequest request
    ) {
        WorkerSupportHomeResponse response = homeService.selectActiveSite(authentication, workerId, request);
        return ResponseEntity.ok(ApiResponse.success("Active construction site updated for Worker Support", response));
    }

    @GetMapping("/notifications")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<WorkerWelfareNotificationDto>>> getNotifications(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        return ResponseEntity.ok(ApiResponse.success(homeService.getNotifications(authentication, workerId)));
    }

    @PutMapping("/notifications/{notificationId}/read")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerWelfareNotificationDto>> markNotificationRead(
        Authentication authentication,
        @PathVariable String notificationId,
        @RequestParam(required = false) String workerId
    ) {
        WorkerWelfareNotificationDto dto = homeService.markNotificationRead(authentication, workerId, notificationId);
        return ResponseEntity.ok(ApiResponse.success("Notification marked as read", dto));
    }
}
