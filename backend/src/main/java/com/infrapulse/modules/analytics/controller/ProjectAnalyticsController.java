package com.infrapulse.modules.analytics.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.analytics.dto.ProjectPerformanceDto;
import com.infrapulse.modules.analytics.service.ProjectPerformanceAnalyticsService;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.security.TenantAccessGuard;
import com.infrapulse.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/analytics/projects")
public class ProjectAnalyticsController {

    private final ProjectPerformanceAnalyticsService projectAnalyticsService;
    private final TenantAccessGuard tenantAccessGuard;

    public ProjectAnalyticsController(
            ProjectPerformanceAnalyticsService projectAnalyticsService,
            TenantAccessGuard tenantAccessGuard
    ) {
        this.projectAnalyticsService = projectAnalyticsService;
        this.tenantAccessGuard = tenantAccessGuard;
    }

    private User extractUser(UserPrincipal principal) {
        if (principal == null || principal.getUser() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return principal.getUser();
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'VIEW_PROJECTS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<ProjectPerformanceDto>>> getAllProjectsPerformance(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        List<ProjectPerformanceDto> list = projectAnalyticsService.getAllProjectsPerformance();
        if (user.getRole() == UserRole.VENDOR) {
            Set<String> allowed = tenantAccessGuard.resolveVendorAssociatedProjectIds(user);
            list = list.stream().filter(p -> allowed.contains(p.getProjectId())).toList();
        } else if (user.getRole() == UserRole.PROJECT_MANAGER) {
            Set<String> allowed = tenantAccessGuard.resolveManagedProjectIds(user);
            list = list.stream().filter(p -> allowed.contains(p.getProjectId())).toList();
        }
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @GetMapping("/{projectId}")
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'VIEW_PROJECTS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<ProjectPerformanceDto>> getProjectPerformance(
            @PathVariable String projectId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        ProjectPerformanceDto dto = projectAnalyticsService.getProjectPerformance(projectId);
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @GetMapping("/{projectId}/performance")
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'VIEW_PROJECTS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<ProjectPerformanceDto>> getProjectDeepPerformance(
            @PathVariable String projectId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        ProjectPerformanceDto dto = projectAnalyticsService.getProjectPerformance(projectId);
        return ResponseEntity.ok(ApiResponse.success(dto));
    }
}
