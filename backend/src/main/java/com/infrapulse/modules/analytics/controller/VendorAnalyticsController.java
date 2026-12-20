package com.infrapulse.modules.analytics.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.analytics.dto.VendorComparisonDto;
import com.infrapulse.modules.analytics.dto.VendorPerformanceDto;
import com.infrapulse.modules.analytics.dto.VendorRankingDto;
import com.infrapulse.modules.analytics.service.VendorPerformanceAnalyticsService;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.security.TenantAccessGuard;
import com.infrapulse.security.UserPrincipal;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/analytics/vendors")
public class VendorAnalyticsController {

    private final VendorPerformanceAnalyticsService analyticsService;
    private final TenantAccessGuard tenantAccessGuard;

    public VendorAnalyticsController(
            VendorPerformanceAnalyticsService analyticsService,
            TenantAccessGuard tenantAccessGuard
    ) {
        this.analyticsService = analyticsService;
        this.tenantAccessGuard = tenantAccessGuard;
    }

    private User extractUser(UserPrincipal principal) {
        if (principal == null || principal.getUser() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return principal.getUser();
    }

    @GetMapping
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<VendorPerformanceDto>>> getAllVendorsPerformance(
            @RequestParam(required = false) String projectId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        if (projectId != null && !projectId.isBlank()) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        }
        // Vendors can only view their own analytics (resolve Vendor entity ID, never User ID)
        if (user.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = tenantAccessGuard.requireVendorAccount(user);
            VendorPerformanceDto dto = analyticsService.getVendorPerformance(callerVendor.getId(), projectId, null, null);
            return ResponseEntity.ok(ApiResponse.success(List.of(dto)));
        }

        List<VendorPerformanceDto> list = analyticsService.getAllVendorsPerformance(projectId);
        if (user.getRole() == UserRole.PROJECT_MANAGER) {
            list = list.stream()
                .filter(dto -> tenantAccessGuard.canAccessVendor(dto.getVendorId(), user))
                .toList();
        }
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @GetMapping("/{vendorId}")
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<VendorPerformanceDto>> getVendorPerformance(
            @PathVariable String vendorId,
            @RequestParam(required = false) String projectId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        tenantAccessGuard.assertCanAccessVendor(vendorId, user);
        if (projectId != null && !projectId.isBlank()) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        }

        VendorPerformanceDto dto = analyticsService.getVendorPerformance(vendorId, projectId, startDate, endDate);
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @GetMapping("/{vendorId}/performance")
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<VendorPerformanceDto>> getVendorDeepPerformance(
            @PathVariable String vendorId,
            @RequestParam(required = false) String projectId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        tenantAccessGuard.assertCanAccessVendor(vendorId, user);
        if (projectId != null && !projectId.isBlank()) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        }

        VendorPerformanceDto dto = analyticsService.getVendorPerformance(vendorId, projectId, startDate, endDate);
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @GetMapping("/comparison")
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<VendorComparisonDto>> compareVendors(
            @RequestParam List<String> vendorIds,
            @RequestParam(required = false) String projectId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        if (user.getRole() == UserRole.VENDOR) {
            throw new AccessDeniedException("Vendors do not have authorization to view comparative multi-vendor benchmarks");
        }
        if (projectId != null && !projectId.isBlank()) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        }
        if (user.getRole() == UserRole.PROJECT_MANAGER) {
            for (String vId : vendorIds) {
                tenantAccessGuard.assertCanAccessVendor(vId, user);
            }
        }

        VendorComparisonDto comparison = analyticsService.compareVendors(vendorIds, projectId);
        return ResponseEntity.ok(ApiResponse.success(comparison));
    }

    @GetMapping("/rankings")
    @PreAuthorize("hasAnyAuthority('VIEW_ANALYTICS', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<VendorRankingDto>>> getVendorRankings(
            @RequestParam(required = false) String projectId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        if (user.getRole() == UserRole.VENDOR) {
            throw new AccessDeniedException("Vendors do not have authorization to view full vendor rankings");
        }
        if (projectId != null && !projectId.isBlank()) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        }

        List<VendorRankingDto> rankings = analyticsService.getVendorRankings(projectId);
        if (user.getRole() == UserRole.PROJECT_MANAGER) {
            rankings = rankings.stream()
                .filter(r -> tenantAccessGuard.canAccessVendor(r.getVendorId(), user))
                .toList();
        }
        return ResponseEntity.ok(ApiResponse.success(rankings));
    }
}
