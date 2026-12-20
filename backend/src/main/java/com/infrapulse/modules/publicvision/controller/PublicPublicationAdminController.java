package com.infrapulse.modules.publicvision.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.publicvision.dto.admin.*;
import com.infrapulse.modules.publicvision.enums.PublicMediaType;
import com.infrapulse.modules.publicvision.service.PublicPublicationAdminService;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/**
 * Authenticated Admin & designated Project Manager curation APIs for InfraPulse Public Vision.
 */
@RestController
@RequestMapping("/api/v1/public-publications")
public class PublicPublicationAdminController {

    private final PublicPublicationAdminService adminService;

    public PublicPublicationAdminController(PublicPublicationAdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/project/{projectId}")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> getPublicationConfig(
        @PathVariable String projectId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(adminService.getPublicationConfig(projectId, principal.getUser())));
    }

    @PutMapping("/project/{projectId}")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> upsertProfile(
        @PathVariable String projectId,
        @Valid @RequestBody UpsertPublicProfileRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Public Vision profile saved",
            adminService.upsertProfile(projectId, request, principal.getUser())
        ));
    }

    @PostMapping("/project/{projectId}/initialize-demo")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> initializeProjectDemonstration(
        @PathVariable String projectId,
        @RequestParam(defaultValue = "false") boolean publish,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            publish ? "Project demonstration initialized and published" : "Project demonstration initialized",
            adminService.initializeProjectDemonstration(projectId, publish, principal.getUser())
        ));
    }

    @PatchMapping("/project/{projectId}/transition")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> transitionPublicationStatus(
        @PathVariable String projectId,
        @Valid @RequestBody PublicationTransitionRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Public publication status updated",
            adminService.transitionPublicationStatus(projectId, request, principal.getUser())
        ));
    }

    @PutMapping("/project/{projectId}/milestones/{milestoneId}")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> curateMilestone(
        @PathVariable String projectId,
        @PathVariable String milestoneId,
        @Valid @RequestBody CurateMilestoneDisclosureRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Public milestone disclosure updated",
            adminService.curateMilestone(projectId, milestoneId, request, principal.getUser())
        ));
    }

    @PostMapping("/project/{projectId}/timeline")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> addTimelineEvent(
        @PathVariable String projectId,
        @Valid @RequestBody CreateTimelineEventRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(
                "Public timeline event added",
                adminService.addTimelineEvent(projectId, request, principal.getUser())
            ));
    }

    @PatchMapping("/timeline/{eventId}/visibility")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> toggleTimelineVisibility(
        @PathVariable String eventId,
        @RequestParam boolean published,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Timeline event visibility updated",
            adminService.toggleTimelineEventVisibility(eventId, published, principal.getUser())
        ));
    }

    @PostMapping("/project/{projectId}/media/from-evidence/{evidenceId}")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> promoteEvidenceMedia(
        @PathVariable String projectId,
        @PathVariable String evidenceId,
        @RequestParam(required = false) String title,
        @RequestParam(required = false) String caption,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(
                "Field evidence submitted for public media approval",
                adminService.promoteEvidenceToPublicMedia(projectId, evidenceId, title, caption, principal.getUser())
            ));
    }

    @PostMapping(value = "/project/{projectId}/media/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> uploadPublicMedia(
        @PathVariable String projectId,
        @RequestParam("file") MultipartFile file,
        @RequestParam("mediaType") PublicMediaType mediaType,
        @RequestParam(value = "title", required = false) String title,
        @RequestParam(value = "caption", required = false) String caption,
        @AuthenticationPrincipal UserPrincipal principal
    ) throws IOException {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(
                "Public media visual uploaded for review",
                adminService.uploadPublicMedia(projectId, file, mediaType, title, caption, principal.getUser())
            ));
    }

    @PatchMapping("/media/{mediaId}/transition")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER')")
    public ResponseEntity<ApiResponse<PublicPublicationConfigResponse>> transitionMediaStatus(
        @PathVariable String mediaId,
        @Valid @RequestBody MediaTransitionRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            "Public media approval status updated",
            adminService.transitionMediaStatus(mediaId, request, principal.getUser())
        ));
    }
}
