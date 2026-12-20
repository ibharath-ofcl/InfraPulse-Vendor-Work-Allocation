package com.infrapulse.common.audit;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.security.TenantAccessGuard;
import com.infrapulse.security.UserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class AuditController {

    private final AuditService auditService;
    private final AuditEventRepository auditEventRepository;
    private final AuditIntegrityService integrityService;
    private final TenantAccessGuard tenantAccessGuard;

    public AuditController(
            AuditService auditService,
            AuditEventRepository auditEventRepository,
            AuditIntegrityService integrityService,
            TenantAccessGuard tenantAccessGuard
    ) {
        this.auditService = auditService;
        this.auditEventRepository = auditEventRepository;
        this.integrityService = integrityService;
        this.tenantAccessGuard = tenantAccessGuard;
    }

    private User extractUser(UserPrincipal principal) {
        if (principal == null || principal.getUser() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return principal.getUser();
    }

    @GetMapping("/audit-events")
    @PreAuthorize("hasRole('PLATFORM_ADMIN') or hasAuthority('VIEW_AUDIT_TRAIL')")
    public ResponseEntity<ApiResponse<Page<AuditEvent>>> getAuditEvents(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) AuditCategory category,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String actorId,
            @RequestParam(required = false) String projectId,
            @RequestParam(required = false) String vendorId,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) AuditOutcome outcome,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        Collection<String> allowedProjects = null;
        String scopedActorId = null;

        if (user.getRole() == UserRole.VENDOR) {
            vendorId = tenantAccessGuard.requireVendorAccount(user).getId();
            if (projectId != null && !projectId.isBlank()) {
                tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
            }
        } else if (user.getRole() == UserRole.PROJECT_MANAGER) {
            if (projectId != null && !projectId.isBlank()) {
                tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
            } else {
                allowedProjects = tenantAccessGuard.resolveManagedProjectIds(user);
                scopedActorId = user.getId();
            }
            if (vendorId != null && !vendorId.isBlank()) {
                tenantAccessGuard.assertCanAccessVendor(vendorId, user);
            }
        }

        Instant startInstant = startDate != null ? startDate.atStartOfDay().toInstant(ZoneOffset.UTC) : null;
        Instant endInstant = endDate != null ? endDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC) : null;

        Page<AuditEvent> results = auditService.searchAuditEvents(
                search, category, eventType, actorId, projectId, vendorId, entityType, outcome,
                startInstant, endInstant, allowedProjects, scopedActorId, pageable
        );
        return ResponseEntity.ok(ApiResponse.success(results));
    }

    @GetMapping("/audit-events/{eventId}")
    @PreAuthorize("hasAnyAuthority('VIEW_AUDIT_TRAIL', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<AuditEvent>> getAuditEventById(
            @PathVariable String eventId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        AuditEvent event = auditEventRepository.findById(eventId)
                .or(() -> auditEventRepository.findByEventCode(eventId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Audit event not found: " + eventId));

        assertCanReadAuditEvent(event, user);
        return ResponseEntity.ok(ApiResponse.success(event));
    }

    @GetMapping("/audit-events/entity/{entityType}/{entityId}")
    @PreAuthorize("hasAnyAuthority('VIEW_AUDIT_TRAIL', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<List<AuditEvent>>> getEntityAuditTrail(
            @PathVariable String entityType,
            @PathVariable String entityId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        List<AuditEvent> trail = auditService.getEntityAuditTrail(entityType.toUpperCase(), entityId);
        if (user.getRole() == UserRole.VENDOR) {
            String callerVendorId = tenantAccessGuard.requireVendorAccount(user).getId();
            trail = trail.stream()
                .filter(e -> callerVendorId.equals(e.getVendorId()) || user.getId().equals(e.getActorId()))
                .toList();
        } else if (user.getRole() == UserRole.PROJECT_MANAGER) {
            var managedIds = tenantAccessGuard.resolveManagedProjectIds(user);
            trail = trail.stream()
                .filter(e -> (e.getProjectId() != null && managedIds.contains(e.getProjectId()))
                    || user.getId().equals(e.getActorId()))
                .toList();
        }
        return ResponseEntity.ok(ApiResponse.success(trail));
    }

    @GetMapping("/audit-events/users/{userId}")
    @PreAuthorize("hasAnyAuthority('VIEW_AUDIT_TRAIL', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<Page<AuditEvent>>> getUserActivity(
            @PathVariable String userId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        if (user.getRole() == UserRole.VENDOR && !user.getId().equals(userId)) {
            throw new AccessDeniedException("Vendors can only view their own user activity");
        }
        if (user.getRole() == UserRole.PROJECT_MANAGER && !user.getId().equals(userId)) {
            throw new AccessDeniedException("Project Managers can only query their own operator activity endpoint");
        }

        Page<AuditEvent> activity = auditService.getUserActivity(userId, pageable);
        return ResponseEntity.ok(ApiResponse.success(activity));
    }

    @GetMapping("/projects/{projectId}/activity")
    @PreAuthorize("hasAnyAuthority('VIEW_PROJECTS', 'VIEW_AUDIT_TRAIL', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<Page<AuditEvent>>> getProjectActivity(
            @PathVariable String projectId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        tenantAccessGuard.assertCanAccessProjectId(projectId, user, true, true);
        Page<AuditEvent> activity = auditService.getProjectActivity(projectId, pageable);
        return ResponseEntity.ok(ApiResponse.success(activity));
    }

    @GetMapping("/vendors/{vendorId}/activity")
    @PreAuthorize("hasAnyAuthority('VENDOR_VIEW', 'VIEW_AUDIT_TRAIL', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<Page<AuditEvent>>> getVendorActivity(
            @PathVariable String vendorId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        tenantAccessGuard.assertCanAccessVendor(vendorId, user);

        Page<AuditEvent> activity = auditService.getVendorActivity(vendorId, pageable);
        return ResponseEntity.ok(ApiResponse.success(activity));
    }

    @GetMapping("/audit-events/integrity")
    @PreAuthorize("hasAnyAuthority('VIEW_AUDIT_TRAIL', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<AuditIntegrityReport>> getIntegrityStatus(
            @RequestParam(defaultValue = "GLOBAL") String chainScope,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        extractUser(principal);
        AuditIntegrityReport report = integrityService.verifyChain(chainScope);
        return ResponseEntity.ok(ApiResponse.success(report));
    }

    @GetMapping("/audit-events/integrity/{eventId}")
    @PreAuthorize("hasAnyAuthority('VIEW_AUDIT_TRAIL', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<Boolean>> verifySingleEvent(
            @PathVariable String eventId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        AuditEvent event = auditEventRepository.findById(eventId)
                .or(() -> auditEventRepository.findByEventCode(eventId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found: " + eventId));

        assertCanReadAuditEvent(event, user);
        boolean valid = integrityService.verifySingleEvent(event);
        return ResponseEntity.ok(ApiResponse.success(valid));
    }

    private void assertCanReadAuditEvent(AuditEvent event, User user) {
        if (user.getRole() == UserRole.VENDOR) {
            String userVendorId = tenantAccessGuard.requireVendorAccount(user).getId();
            if (!userVendorId.equals(event.getVendorId()) && !user.getId().equals(event.getActorId())) {
                throw new AccessDeniedException("Unauthorized to view unrelated vendor or system audit record");
            }
        } else if (user.getRole() == UserRole.PROJECT_MANAGER) {
            var managedIds = tenantAccessGuard.resolveManagedProjectIds(user);
            boolean ownedByProject = event.getProjectId() != null && managedIds.contains(event.getProjectId());
            boolean ownedByActor = user.getId().equals(event.getActorId());
            if (!ownedByProject && !ownedByActor) {
                throw new AccessDeniedException("Project Manager is not authorized for this audit event");
            }
        }
    }

    @PostMapping("/audit-events/integrity/verify")
    @PreAuthorize("hasAnyAuthority('VERIFY_AUDIT_INTEGRITY', 'PLATFORM_ADMIN')")
    public ResponseEntity<ApiResponse<AuditIntegrityReport>> verifyAuditChain(
            @RequestParam(defaultValue = "GLOBAL") String chainScope,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        User user = extractUser(principal);
        if (user.getRole() != UserRole.PLATFORM_ADMIN) {
            throw new AccessDeniedException("Only platform administrators can trigger manual audit chain verification");
        }

        AuditIntegrityReport report = integrityService.verifyChain(chainScope);
        auditService.recordRichEvent(
                user, AuditCategory.SYSTEM, "AUDIT_CHAIN_VERIFIED", "VERIFY_INTEGRITY",
                "AUDIT_CHAIN", chainScope, chainScope, null, null,
                report.getStatus() == AuditIntegrityStatus.VALID ? AuditOutcome.SUCCESS : AuditOutcome.WARNING,
                "Audit chain integrity verified: status=" + report.getStatus() + ", checked=" + report.getTotalEventsChecked(),
                report.getViolations().isEmpty() ? "No violations found" : String.join("; ", report.getViolations()),
                null, "AUDIT_MODULE", null, null, null
        );

        return ResponseEntity.ok(ApiResponse.success(report));
    }
}
