package com.infrapulse.observability;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping({"/api/v1/telemetry", "/api/telemetry"})
public class ClientTelemetryController {

    private static final Logger log = LoggerFactory.getLogger(ClientTelemetryController.class);
    private static final Pattern JWT_LIKE_PATTERN = Pattern.compile("eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+(\\.[A-Za-z0-9_-]+)?");
    private static final Pattern BEARER_PATTERN = Pattern.compile("Bearer\\s+[A-Za-z0-9._-]+", Pattern.CASE_INSENSITIVE);
    private static final Pattern EMAIL_PATTERN = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");

    private final InfraPulseMetricsRecorder metricsRecorder;

    public ClientTelemetryController(InfraPulseMetricsRecorder metricsRecorder) {
        this.metricsRecorder = metricsRecorder;
    }

    public record ClientErrorTelemetryRequest(
        @NotBlank @Size(max = 64) String boundary,
        @NotBlank @Size(max = 80) String errorName,
        @NotBlank @Size(max = 320) String message,
        @Size(max = 160) String route,
        @Size(max = 64) String appVersion,
        @Size(max = 64) String componentHint
    ) {}

    @PostMapping("/client-errors")
    public ResponseEntity<ApiResponse<Map<String, Object>>> recordClientError(
        @Valid @RequestBody ClientErrorTelemetryRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        String safeBoundary = sanitizeBounded(request.boundary(), 64);
        String safeErrorName = sanitizeBounded(request.errorName(), 80);
        String safeMessage = sanitizeText(request.message(), 240);
        String safeRoute = sanitizeRoute(request.route());
        String role = principal != null && principal.getUser() != null && principal.getUser().getRole() != null
            ? principal.getUser().getRole().name()
            : "ANONYMOUS";

        metricsRecorder.recordClientError(safeBoundary);

        log.warn(
            "Frontend boundary telemetry boundary={} role={} route={} errorName={} msg=\"{}\"",
            safeBoundary,
            role,
            safeRoute,
            safeErrorName,
            safeMessage
        );

        return ResponseEntity.status(HttpStatus.ACCEPTED).body(ApiResponse.success(
            "Client telemetry recorded",
            Map.of(
                "accepted", true,
                "boundary", safeBoundary,
                "recordedAt", Instant.now().toString()
            )
        ));
    }

    private String sanitizeRoute(String route) {
        if (route == null || route.isBlank()) {
            return "/";
        }
        String pathOnly = route.split("\\?")[0];
        pathOnly = pathOnly.replaceAll("[\\r\\n\\t]", "");
        return pathOnly.length() > 140 ? pathOnly.substring(0, 140) : pathOnly;
    }

    private String sanitizeBounded(String input, int maxLen) {
        String clean = sanitizeText(input, maxLen);
        return clean.isEmpty() ? "UNKNOWN" : clean;
    }

    private String sanitizeText(String input, int maxLen) {
        if (input == null) {
            return "";
        }
        String s = input.replaceAll("[\\r\\n\\t]+", " ").trim();
        s = BEARER_PATTERN.matcher(s).replaceAll("Bearer [REDACTED]");
        s = JWT_LIKE_PATTERN.matcher(s).replaceAll("[JWT_REDACTED]");
        s = EMAIL_PATTERN.matcher(s).replaceAll("[EMAIL_REDACTED]");
        return s.length() > maxLen ? s.substring(0, maxLen) : s;
    }
}
