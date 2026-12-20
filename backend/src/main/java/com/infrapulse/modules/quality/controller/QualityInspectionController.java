package com.infrapulse.modules.quality.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.quality.dto.QualityAssessmentResponse;
import com.infrapulse.modules.quality.dto.QualityTemplateDto;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.quality.service.QualityInspectionService;
import com.infrapulse.security.UserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class QualityInspectionController {

    private final QualityInspectionService qualityInspectionService;

    public QualityInspectionController(QualityInspectionService qualityInspectionService) {
        this.qualityInspectionService = qualityInspectionService;
    }

    @PostMapping("/work-assignments/{assignmentId}/quality-assessments")
    @PreAuthorize("hasAnyAuthority('REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<QualityAssessmentResponse>> triggerAssessment(
            @PathVariable String assignmentId,
            @RequestParam(value = "predecessorAssessmentId", required = false) String predecessorAssessmentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        User currentUser = principal != null ? principal.getUser() : null;
        QualityAssessmentResponse response = qualityInspectionService.assessAssignmentQuality(
                assignmentId, predecessorAssessmentId, currentUser
        );
        return ResponseEntity.ok(ApiResponse.success("Quality inspection assessment generated successfully", response));
    }

    @GetMapping("/work-assignments/{assignmentId}/quality-assessments")
    @PreAuthorize("hasAnyAuthority('VIEW_ASSIGNED_WORK', 'WORK_ASSIGNMENT_VIEW', 'REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<QualityAssessmentResponse>>> getAssignmentAssessments(
            @PathVariable String assignmentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        User currentUser = principal != null ? principal.getUser() : null;
        List<QualityAssessmentResponse> list = qualityInspectionService.getAssignmentAssessments(assignmentId, currentUser);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @GetMapping("/quality/assessments")
    @PreAuthorize("hasAnyAuthority('VIEW_ASSIGNED_WORK', 'WORK_ASSIGNMENT_VIEW', 'REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<Page<QualityAssessmentResponse>>> listAssessments(
            @RequestParam(required = false) String projectId,
            @RequestParam(required = false) AssessmentStatus status,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 25, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal UserPrincipal principal) {
        User currentUser = principal != null ? principal.getUser() : null;
        Page<QualityAssessmentResponse> page = qualityInspectionService.listAssessments(projectId, status, search, pageable, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Quality assessments retrieved", page));
    }

    @GetMapping("/quality/assessments/{assessmentId}")
    @PreAuthorize("hasAnyAuthority('VIEW_ASSIGNED_WORK', 'WORK_ASSIGNMENT_VIEW', 'REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<QualityAssessmentResponse>> getAssessmentById(
            @PathVariable String assessmentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        User currentUser = principal != null ? principal.getUser() : null;
        QualityAssessmentResponse response = qualityInspectionService.getAssessmentById(assessmentId, currentUser);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/quality/assessments/{assessmentId}/reassess")
    @PreAuthorize("hasAnyAuthority('REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<QualityAssessmentResponse>> reassessAssessment(
            @PathVariable String assessmentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        User currentUser = principal != null ? principal.getUser() : null;
        QualityAssessmentResponse response = qualityInspectionService.reassessAssessment(assessmentId, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Assessment reassessment generated successfully", response));
    }

    @GetMapping("/quality/assessments/{assessmentId}/revisions")
    @PreAuthorize("hasAnyAuthority('VIEW_ASSIGNED_WORK', 'WORK_ASSIGNMENT_VIEW', 'REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<QualityAssessmentResponse>>> getAssessmentRevisions(
            @PathVariable String assessmentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        User currentUser = principal != null ? principal.getUser() : null;
        List<QualityAssessmentResponse> list = qualityInspectionService.getAssessmentRevisions(assessmentId, currentUser);
        return ResponseEntity.ok(ApiResponse.success("Assessment revisions retrieved", list));
    }

    @GetMapping("/quality/templates")
    @PreAuthorize("hasAnyAuthority('VIEW_ASSIGNED_WORK', 'WORK_ASSIGNMENT_VIEW', 'REVIEW_EVIDENCE', 'APPROVE_QUALITY_REVIEW', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<QualityTemplateDto>>> getAllTemplates() {
        List<QualityTemplateDto> templates = qualityInspectionService.getAllTemplates();
        return ResponseEntity.ok(ApiResponse.success(templates));
    }
}
