package com.infrapulse.modules.notifications.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.notifications.dto.PlatformNotificationDto;
import com.infrapulse.modules.notifications.service.PlatformNotificationService;
import com.infrapulse.security.UserPrincipal;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;

@RestController
@RequestMapping({"/api/v1/notifications", "/api/notifications"})
@PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'VENDOR', 'FIELD_ENGINEER', 'FINANCE_OFFICER')")
public class PlatformNotificationController {

    private final PlatformNotificationService notificationService;

    public PlatformNotificationController(PlatformNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> listNotifications(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "false") boolean unreadOnly,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        Map<String, Object> result = notificationService.getNotificationsForUser(
            principal.getUser().getId(),
            unreadOnly,
            page,
            size
        );
        return ResponseEntity.ok(ApiResponse.success("Notifications retrieved", result));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<Map<String, Long>>> getUnreadCount(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        long count = notificationService.getUnreadCount(principal.getUser().getId());
        return ResponseEntity.ok(ApiResponse.success("Unread notification count retrieved", Map.of("unreadCount", count)));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<ApiResponse<PlatformNotificationDto>> markAsRead(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        PlatformNotificationDto updated = notificationService.markAsRead(id, principal.getUser().getId());
        return ResponseEntity.ok(ApiResponse.success("Notification marked as read", updated));
    }

    @PostMapping("/read-all")
    public ResponseEntity<ApiResponse<Map<String, Object>>> markAllAsRead(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Map<String, Object> result = notificationService.markAllAsRead(principal.getUser().getId());
        return ResponseEntity.ok(ApiResponse.success("All notifications marked as read", result));
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamNotifications(@AuthenticationPrincipal UserPrincipal principal) {
        return notificationService.subscribe(principal.getUser());
    }
}
