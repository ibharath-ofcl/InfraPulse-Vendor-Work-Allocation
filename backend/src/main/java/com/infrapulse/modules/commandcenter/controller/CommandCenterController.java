package com.infrapulse.modules.commandcenter.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.commandcenter.dto.*;
import com.infrapulse.modules.commandcenter.enums.AlertCategory;
import com.infrapulse.modules.commandcenter.enums.AlertSeverity;
import com.infrapulse.modules.commandcenter.enums.AlertStatus;
import com.infrapulse.modules.commandcenter.service.CommandCenterService;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/command-center")
public class CommandCenterController {

    private final CommandCenterService commandCenterService;

    public CommandCenterController(CommandCenterService commandCenterService) {
        this.commandCenterService = commandCenterService;
    }

    private User requireUser(UserPrincipal principal) {
        return principal.getUser();
    }

    @GetMapping("/overview")
    @PreAuthorize("hasAnyAuthority('VIEW_OVERVIEW', 'VIEW_ASSIGNED_WORK', 'VIEW_MILESTONES', 'REVIEW_EVIDENCE', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<CommandCenterOverviewResponse>> getOverview(
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) String pincode,
        @RequestParam(required = false) String workZoneId,
        @RequestParam(required = false) String vendorId,
        @RequestParam(required = false) WorkType workType,
        @RequestParam(required = false) String status,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
        @RequestParam(required = false) String search,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        CommandCenterOverviewResponse response = commandCenterService.getOverview(
            projectId, pincode, workZoneId, vendorId, workType, status, startDate, endDate, search, requireUser(principal)
        );
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/alerts")
    @PreAuthorize("hasAnyAuthority('VIEW_OVERVIEW', 'VIEW_ASSIGNED_WORK', 'VIEW_MILESTONES', 'REVIEW_EVIDENCE', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<OperationalAlertDto>>> getAlerts(
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) String workZoneId,
        @RequestParam(required = false) String vendorId,
        @RequestParam(required = false) AlertSeverity severity,
        @RequestParam(required = false) AlertCategory category,
        @RequestParam(required = false) AlertStatus status,
        @RequestParam(required = false) String search,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<OperationalAlertDto> alerts = commandCenterService.getAlerts(
            projectId, workZoneId, vendorId, severity, category, status, search, requireUser(principal)
        );
        return ResponseEntity.ok(ApiResponse.success(alerts));
    }

    @PostMapping("/alerts/{alertId}/acknowledge")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<OperationalAlertDto>> acknowledgeAlert(
        @PathVariable String alertId,
        @Valid @RequestBody(required = false) AlertActionRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        OperationalAlertDto updated = commandCenterService.acknowledgeAlert(alertId, request, requireUser(principal));
        return ResponseEntity.ok(ApiResponse.success("Operational alert acknowledged", updated));
    }

    @PostMapping("/alerts/{alertId}/resolve")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<OperationalAlertDto>> resolveAlert(
        @PathVariable String alertId,
        @Valid @RequestBody AlertActionRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        OperationalAlertDto updated = commandCenterService.resolveAlert(alertId, request, requireUser(principal));
        return ResponseEntity.ok(ApiResponse.success("Operational alert resolved", updated));
    }

    @PostMapping("/alerts/sync")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> syncAlerts() {
        int totalSynced = commandCenterService.synchronizeAlertsExplicit();
        return ResponseEntity.ok(ApiResponse.success("Operational alerts synchronized", java.util.Map.of("syncedAlertsCount", totalSynced)));
    }

    @GetMapping("/preferences")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<DashboardPreferenceDto>> getPreferences(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(commandCenterService.getPreferences(requireUser(principal))));
    }

    @PutMapping("/preferences")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<DashboardPreferenceDto>> updatePreferences(
        @Valid @RequestBody UpdateDashboardPreferenceRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Dashboard preferences updated",
            commandCenterService.updatePreferences(request, requireUser(principal))
        ));
    }
}
