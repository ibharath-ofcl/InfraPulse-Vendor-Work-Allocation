package com.infrapulse.modules.workersupport.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.enums.EligibilityTier;
import com.infrapulse.modules.workersupport.service.WorkerSupportRecommendationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/worker-support")
public class WorkerSupportRecommendationController {

    private final WorkerSupportRecommendationService recommendationService;

    public WorkerSupportRecommendationController(WorkerSupportRecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @GetMapping("/profile")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerSupportProfileResponse>> getProfile(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        return ResponseEntity.ok(ApiResponse.success(recommendationService.getProfile(authentication, workerId)));
    }

    @PutMapping("/profile")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerSupportProfileResponse>> updateProfile(
        Authentication authentication,
        @RequestParam(required = false) String workerId,
        @Valid @RequestBody UpdateWorkerSupportProfileRequest request
    ) {
        WorkerSupportProfileResponse updated = recommendationService.updateProfile(authentication, workerId, request);
        return ResponseEntity.ok(ApiResponse.success("Worker Support eligibility profile updated cleanly", updated));
    }

    @GetMapping("/recommendations")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerRecommendationsResponse>> getRecommendations(
        Authentication authentication,
        @RequestParam(required = false) String workerId,
        @RequestParam(required = false) EligibilityTier tier,
        @RequestParam(defaultValue = "en") String languageCode
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            recommendationService.getRecommendations(authentication, workerId, tier, languageCode)
        ));
    }

    @PostMapping("/recommendations/recompute")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WorkerRecommendationsResponse>> recomputeRecommendations(
        Authentication authentication,
        @RequestParam(required = false) String workerId,
        @RequestParam(defaultValue = "en") String languageCode
    ) {
        WorkerRecommendationsResponse response = recommendationService.recomputeRecommendations(
            authentication, workerId, languageCode
        );
        return ResponseEntity.ok(ApiResponse.success("Explainable welfare recommendations recomputed cleanly", response));
    }
}
