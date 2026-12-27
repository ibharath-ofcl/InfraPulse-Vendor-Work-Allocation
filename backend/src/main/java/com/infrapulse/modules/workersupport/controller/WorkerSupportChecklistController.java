package com.infrapulse.modules.workersupport.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workersupport.dto.CreateWorksiteWelfareChecklistRequest;
import com.infrapulse.modules.workersupport.dto.WorksiteWelfareChecklistDto;
import com.infrapulse.modules.workersupport.service.WorksiteWelfareChecklistService;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/worker-support/checklists")
public class WorkerSupportChecklistController {

    private final WorksiteWelfareChecklistService checklistService;

    public WorkerSupportChecklistController(WorksiteWelfareChecklistService checklistService) {
        this.checklistService = checklistService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<WorksiteWelfareChecklistDto>> submitChecklist(
        @Valid @RequestBody CreateWorksiteWelfareChecklistRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        WorksiteWelfareChecklistDto dto = checklistService.submitChecklist(request, principal.getUser());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success("Worksite welfare checklist submitted", dto));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<WorksiteWelfareChecklistDto>>> listChecklists(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(required = false) String projectId,
        @RequestParam(required = false) String workZoneId
    ) {
        return ResponseEntity.ok(ApiResponse.success(checklistService.listChecklists(principal.getUser(), projectId, workZoneId)));
    }
}
