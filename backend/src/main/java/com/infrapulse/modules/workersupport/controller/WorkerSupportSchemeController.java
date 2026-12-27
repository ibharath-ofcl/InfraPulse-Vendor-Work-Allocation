package com.infrapulse.modules.workersupport.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.enums.GovernmentLevel;
import com.infrapulse.modules.workersupport.enums.SchemeCategory;
import com.infrapulse.modules.workersupport.enums.SchemeStatus;
import com.infrapulse.modules.workersupport.service.WorkerSupportSchemeService;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/worker-support")
public class WorkerSupportSchemeController {

    private final WorkerSupportSchemeService schemeService;

    public WorkerSupportSchemeController(WorkerSupportSchemeService schemeService) {
        this.schemeService = schemeService;
    }

    @GetMapping("/schemes")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<SchemeCatalogueResponse>> listSchemes(
        Authentication authentication,
        @RequestParam(required = false) String workerId,
        @RequestParam(required = false) GovernmentLevel governmentLevel,
        @RequestParam(required = false) String stateCode,
        @RequestParam(required = false) SchemeCategory category,
        @RequestParam(required = false) SchemeStatus status,
        @RequestParam(required = false) String search,
        @RequestParam(required = false) Boolean bookmarkedOnly,
        @RequestParam(defaultValue = "en") String languageCode
    ) {
        SchemeCatalogueResponse response = schemeService.discoverSchemes(
            authentication,
            workerId,
            governmentLevel,
            stateCode,
            category,
            status,
            search,
            bookmarkedOnly,
            languageCode
        );
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/schemes/{schemeId}")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<GovernmentSchemeDto>> getSchemeDetail(
        Authentication authentication,
        @PathVariable String schemeId,
        @RequestParam(required = false) String workerId,
        @RequestParam(defaultValue = "en") String languageCode
    ) {
        GovernmentSchemeDto dto = schemeService.getSchemeById(authentication, workerId, schemeId, languageCode);
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @GetMapping("/schemes/{schemeId}/versions")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<GovernmentSchemeVersionDto>>> getSchemeVersions(
        @PathVariable String schemeId
    ) {
        return ResponseEntity.ok(ApiResponse.success(schemeService.getSchemeVersions(schemeId)));
    }

    @PostMapping("/schemes/{schemeId}/interactions")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<SchemeInteractionDto>> recordInteraction(
        Authentication authentication,
        @PathVariable String schemeId,
        @RequestParam(required = false) String workerId,
        @Valid @RequestBody RecordSchemeInteractionRequest request
    ) {
        SchemeInteractionDto dto = schemeService.recordInteraction(authentication, workerId, schemeId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Scheme interaction recorded", dto));
    }

    @GetMapping("/schemes/interactions/my")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<SchemeInteractionDto>>> listMyInteractions(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        return ResponseEntity.ok(ApiResponse.success(schemeService.listMyInteractions(authentication, workerId)));
    }

    @PostMapping("/schemes")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<GovernmentSchemeDto>> createScheme(
        @Valid @RequestBody CreateGovernmentSchemeRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        GovernmentSchemeDto created = schemeService.createScheme(request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Government welfare scheme published to catalogue", created));
    }

    @PutMapping("/schemes/{schemeId}")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<GovernmentSchemeDto>> updateScheme(
        @PathVariable String schemeId,
        @Valid @RequestBody UpdateGovernmentSchemeRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        GovernmentSchemeDto updated = schemeService.updateScheme(schemeId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Government welfare scheme updated cleanly", updated));
    }

    @PatchMapping("/schemes/{schemeId}/status")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<GovernmentSchemeDto>> transitionSchemeStatus(
        @PathVariable String schemeId,
        @Valid @RequestBody UpdateSchemeStatusRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        GovernmentSchemeDto updated = schemeService.transitionSchemeStatus(schemeId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Scheme lifecycle status updated", updated));
    }
}
