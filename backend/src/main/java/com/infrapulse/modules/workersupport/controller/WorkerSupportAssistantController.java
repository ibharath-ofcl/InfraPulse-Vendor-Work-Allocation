package com.infrapulse.modules.workersupport.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.workersupport.dto.WelfareAssistantLogItemDto;
import com.infrapulse.modules.workersupport.dto.WelfareAssistantQueryRequest;
import com.infrapulse.modules.workersupport.dto.WelfareAssistantQueryResponse;
import com.infrapulse.modules.workersupport.service.WorkerSupportAssistantService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/worker-support/assistant")
public class WorkerSupportAssistantController {

    private final WorkerSupportAssistantService assistantService;

    public WorkerSupportAssistantController(WorkerSupportAssistantService assistantService) {
        this.assistantService = assistantService;
    }

    @PostMapping("/query")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<WelfareAssistantQueryResponse>> queryAssistant(
        Authentication authentication,
        @RequestParam(required = false) String workerId,
        @Valid @RequestBody WelfareAssistantQueryRequest request
    ) {
        WelfareAssistantQueryResponse response = assistantService.query(authentication, workerId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/history")
    @PreAuthorize("hasAnyRole('WORKER_SUPPORT', 'PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
    public ResponseEntity<ApiResponse<List<WelfareAssistantLogItemDto>>> getHistory(
        Authentication authentication,
        @RequestParam(required = false) String workerId
    ) {
        return ResponseEntity.ok(ApiResponse.success(assistantService.getHistory(authentication, workerId)));
    }
}
