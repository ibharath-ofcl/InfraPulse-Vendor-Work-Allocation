package com.infrapulse.modules.publicvision.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.publicvision.dto.*;
import com.infrapulse.modules.publicvision.dto.CitizenConnectDtos.*;
import com.infrapulse.modules.publicvision.enums.CitizenReportCategory;
import com.infrapulse.modules.publicvision.enums.CitizenReportStatus;
import com.infrapulse.modules.publicvision.enums.PublicMediaType;
import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;
import com.infrapulse.modules.publicvision.service.CitizenConnectService;
import com.infrapulse.modules.publicvision.service.PublicVisionPortalService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Unauthenticated read-only REST API layer for InfraPulse Public Vision.
 * All endpoints strictly enforce PUBLISHED visibility, DTO isolation, and rate limiting.
 */
@RestController
@RequestMapping("/api/public/v1")
public class PublicPortalController {

    private final PublicVisionPortalService portalService;
    private CitizenConnectService citizenConnectService;

    public PublicPortalController(PublicVisionPortalService portalService) {
        this.portalService = portalService;
    }

    @Autowired(required = false)
    public void setCitizenConnectService(CitizenConnectService citizenConnectService) {
        this.citizenConnectService = citizenConnectService;
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<PublicOverviewResponse>> getOverview() {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getOverview()));
    }

    @GetMapping("/projects")
    public ResponseEntity<ApiResponse<Page<PublicProjectCardResponse>>> listProjects(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) String city,
        @RequestParam(required = false) String pincode,
        @RequestParam(required = false) String category,
        @RequestParam(required = false) PublicProjectStatus status,
        @RequestParam(required = false) String phase,
        @RequestParam(defaultValue = "updated_desc") String sort,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "9") int size
    ) {
        Page<PublicProjectCardResponse> result = portalService.listProjects(
            search, city, pincode, category, status, phase, sort, page, size
        );
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(result));
    }

    @GetMapping("/projects/{publicId}")
    public ResponseEntity<ApiResponse<PublicProjectDetailResponse>> getProjectDetail(
        @PathVariable String publicId
    ) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getProjectDetail(publicId)));
    }

    @GetMapping("/projects/{publicId}/progress")
    public ResponseEntity<ApiResponse<PublicProgressResponse>> getProjectProgress(
        @PathVariable String publicId
    ) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getProjectProgress(publicId)));
    }

    @GetMapping("/projects/{publicId}/milestones")
    public ResponseEntity<ApiResponse<List<PublicMilestoneResponse>>> getProjectMilestones(
        @PathVariable String publicId
    ) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getProjectMilestones(publicId)));
    }

    @GetMapping("/projects/{publicId}/timeline")
    public ResponseEntity<ApiResponse<List<PublicTimelineEventResponse>>> getProjectTimeline(
        @PathVariable String publicId
    ) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getProjectTimeline(publicId)));
    }

    @GetMapping("/projects/{publicId}/media")
    public ResponseEntity<ApiResponse<List<PublicMediaItemResponse>>> getProjectMedia(
        @PathVariable String publicId,
        @RequestParam(required = false) PublicMediaType mediaType
    ) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getProjectMedia(publicId, mediaType)));
    }

    @GetMapping("/projects/{publicId}/models")
    public ResponseEntity<ApiResponse<List<PublicModelSummaryResponse>>> getProjectModels(
        @PathVariable String publicId
    ) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getProjectModels(publicId)));
    }

    @GetMapping("/projects/{publicId}/map")
    public ResponseEntity<ApiResponse<List<PublicMapZoneResponse>>> getProjectMapZones(
        @PathVariable String publicId
    ) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(portalService.getProjectMapZones(publicId)));
    }

    @GetMapping("/media/{publicMediaCode}/content")
    public ResponseEntity<Resource> getPublishedMediaContent(
        @PathVariable String publicMediaCode
    ) throws IOException {
        PublicVisionPortalService.MediaBinaryPayload payload = portalService.loadPublishedMediaBinary(publicMediaCode);
        MediaType contentType = MediaType.parseMediaType(payload.mimeType());
        return ResponseEntity.ok()
            .contentType(contentType)
            .cacheControl(CacheControl.maxAge(300, TimeUnit.SECONDS).cachePublic())
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + payload.publicMediaCode() + "\"")
            .header("X-Content-Type-Options", "nosniff")
            .body(payload.resource());
    }

    @PostMapping("/citizen-reports")
    public ResponseEntity<ApiResponse<PublicCitizenReportResponse>> submitCitizenReport(
        @Valid @RequestBody SubmitCitizenReportRequest request
    ) {
        if (citizenConnectService == null) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(ApiResponse.error("Citizen Connect service unavailable"));
        }
        PublicCitizenReportResponse saved = citizenConnectService.submitPublicReport(request);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Civic issue submitted successfully", saved));
    }

    @GetMapping("/citizen-reports")
    public ResponseEntity<ApiResponse<Page<PublicCitizenReportResponse>>> listCitizenReports(
        @RequestParam(required = false) String publicProjectId,
        @RequestParam(required = false) CitizenReportStatus status,
        @RequestParam(required = false) CitizenReportCategory category,
        @RequestParam(required = false) String pinCode,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        if (citizenConnectService == null) {
            return ResponseEntity.ok(ApiResponse.success(Page.empty()));
        }
        Page<PublicCitizenReportResponse> result = citizenConnectService.listPublicReports(
            publicProjectId,
            status,
            category,
            pinCode,
            PageRequest.of(page, Math.min(size, 50), Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(15, TimeUnit.SECONDS).cachePublic())
            .body(ApiResponse.success(result));
    }

    @GetMapping("/citizen-reports/{reportCode}")
    public ResponseEntity<ApiResponse<PublicCitizenReportResponse>> trackCitizenReport(
        @PathVariable String reportCode
    ) {
        return ResponseEntity.ok(ApiResponse.success(citizenConnectService.getPublicReportByCode(reportCode)));
    }
}
