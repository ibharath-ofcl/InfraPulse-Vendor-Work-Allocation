package com.infrapulse.modules.nanostudio.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.nanostudio.service.NanoStudioService;
import com.infrapulse.modules.nanostudio.service.NanoStudioService.NanoStudioGenerateRequest;
import com.infrapulse.modules.nanostudio.service.NanoStudioService.NanoStudioGenerateResult;
import com.infrapulse.modules.nanostudio.service.NanoStudioService.NanoStudioStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/nano-studio")
public class NanoStudioController {

    private final NanoStudioService nanoStudioService;

    public NanoStudioController(NanoStudioService nanoStudioService) {
        this.nanoStudioService = nanoStudioService;
    }

    @GetMapping("/status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<NanoStudioStatus>> getStatus() {
        return ResponseEntity.ok(ApiResponse.success("Nano Studio configuration retrieved", nanoStudioService.getStatus()));
    }

    @PostMapping("/generate")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<NanoStudioGenerateResult>> generateVisual(@RequestBody NanoStudioGenerateRequest request) {
        NanoStudioGenerateResult result = nanoStudioService.generateVisual(request);
        return ResponseEntity.ok(ApiResponse.success("Nano Banana visual processed", result));
    }
}
