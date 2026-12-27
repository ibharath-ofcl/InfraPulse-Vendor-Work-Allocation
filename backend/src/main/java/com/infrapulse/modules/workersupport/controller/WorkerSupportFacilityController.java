package com.infrapulse.modules.workersupport.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.enums.FacilityCategory;
import com.infrapulse.modules.workersupport.enums.FacilityIssueStatus;
import com.infrapulse.modules.workersupport.enums.FacilityOwnershipType;
import com.infrapulse.modules.workersupport.service.WorkerSupportFacilityService;
import com.infrapulse.modules.workersupport.service.WorkerSupportRoutingService;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/worker-support")
public class WorkerSupportFacilityController {

    private final WorkerSupportFacilityService facilityService;
    private final WorkerSupportRoutingService routingService;

    public WorkerSupportFacilityController(
        WorkerSupportFacilityService facilityService,
        WorkerSupportRoutingService routingService
    ) {
        this.facilityService = facilityService;
        this.routingService = routingService;
    }

    @GetMapping("/facilities")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<NearbyFacilitiesResponse>> discoverFacilities(
        Authentication authentication,
        @RequestParam(required = false) String workerId,
        @RequestParam(required = false) BigDecimal lat,
        @RequestParam(required = false) BigDecimal lng,
        @RequestParam(required = false) Double radiusKm,
        @RequestParam(required = false) FacilityCategory category,
        @RequestParam(required = false) String search,
        @RequestParam(required = false) FacilityOwnershipType ownershipType,
        @RequestParam(required = false) BigDecimal maxPriceInr,
        @RequestParam(required = false) BigDecimal minRating,
        @RequestParam(required = false) Boolean vegetarianOnly,
        @RequestParam(required = false) Boolean verifiedOnly,
        @RequestParam(defaultValue = "false") boolean syncOsm
    ) {
        NearbyFacilitiesResponse response = facilityService.discoverNearby(
            authentication, workerId, lat, lng, radiusKm, category, search,
            ownershipType, maxPriceInr, minRating, vegetarianOnly, verifiedOnly, syncOsm
        );
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/facilities/{facilityId}")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<FacilityDto>> getFacilityDetail(
        Authentication authentication,
        @PathVariable String facilityId,
        @RequestParam(required = false) String workerId
    ) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.getFacilityById(authentication, workerId, facilityId)));
    }

    @PostMapping("/facilities")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<FacilityDto>> createCuratedFacility(
        @Valid @RequestBody CreateFacilityRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        FacilityDto dto = facilityService.createCuratedFacility(request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Essential facility registered and verified", dto));
    }

    @PatchMapping("/facilities/{facilityId}/verify")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<FacilityDto>> verifyFacility(
        @PathVariable String facilityId,
        @Valid @RequestBody VerifyFacilityRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        FacilityDto dto = facilityService.verifyFacility(facilityId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Facility verification updated", dto));
    }

    @GetMapping("/facilities/{facilityId}/directions")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<FacilityDirectionsResponse>> getDirections(
        Authentication authentication,
        @PathVariable String facilityId,
        @RequestParam(required = false) String workerId,
        @RequestParam(required = false) BigDecimal originLat,
        @RequestParam(required = false) BigDecimal originLng,
        @RequestParam(defaultValue = "WALKING") String travelMode
    ) {
        FacilityDirectionsResponse response = routingService.getDirections(
            authentication, workerId, facilityId, originLat, originLng, travelMode
        );
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/locations/search")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<LocationSearchCandidateDto>>> searchLocations(
        @RequestParam("q") String query
    ) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.searchLocations(query)));
    }

    @GetMapping("/saved-facilities")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<FacilityDto>>> listSavedFacilities(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.listSavedFacilities(authentication, workerId)));
    }

    @PostMapping("/saved-facilities/{facilityId}")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<FacilityDto>> saveFacility(
        Authentication authentication,
        @PathVariable String facilityId,
        @RequestParam(required = false) String workerId,
        @RequestBody(required = false) SaveFacilityRequest request
    ) {
        FacilityDto dto = facilityService.saveFacility(authentication, workerId, facilityId, request);
        return ResponseEntity.ok(ApiResponse.success("Facility saved to your list", dto));
    }

    @DeleteMapping("/saved-facilities/{facilityId}")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<Void>> unsaveFacility(
        Authentication authentication,
        @PathVariable String facilityId,
        @RequestParam(required = false) String workerId
    ) {
        facilityService.unsaveFacility(authentication, workerId, facilityId);
        return ResponseEntity.ok(ApiResponse.success("Facility removed from saved places", null));
    }

    @PostMapping("/facilities/{facilityId}/issues")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<FacilityIssueReportDto>> reportIssue(
        Authentication authentication,
        @PathVariable String facilityId,
        @RequestParam(required = false) String workerId,
        @Valid @RequestBody ReportFacilityIssueRequest request
    ) {
        FacilityIssueReportDto dto = facilityService.reportIssue(authentication, workerId, facilityId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Facility issue report submitted", dto));
    }

    @GetMapping("/issues/my")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<FacilityIssueReportDto>>> listMyIssues(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.listMyIssues(authentication, workerId)));
    }

    @GetMapping("/issues")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<FacilityIssueReportDto>>> listOperatorIssues(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(required = false) FacilityIssueStatus status,
        @RequestParam(required = false) String projectId
    ) {
        return ResponseEntity.ok(ApiResponse.success(facilityService.listOperatorIssues(principal.getUser(), status, projectId)));
    }

    @PatchMapping("/issues/{issueId}/resolve")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<FacilityIssueReportDto>> resolveIssue(
        @PathVariable String issueId,
        @Valid @RequestBody ResolveFacilityIssueRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        FacilityIssueReportDto dto = facilityService.resolveIssue(issueId, request, principal.getUser());
        return ResponseEntity.ok(ApiResponse.success("Facility issue report updated", dto));
    }
}
