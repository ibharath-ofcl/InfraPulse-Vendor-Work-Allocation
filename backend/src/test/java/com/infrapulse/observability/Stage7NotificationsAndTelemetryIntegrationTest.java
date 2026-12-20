package com.infrapulse.observability;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.notifications.dto.PlatformNotificationDto;
import com.infrapulse.modules.notifications.service.PlatformNotificationService;
import com.infrapulse.security.JwtTokenProvider;
import io.micrometer.core.instrument.MeterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Stage7NotificationsAndTelemetryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PlatformNotificationService notificationService;

    @Autowired
    private MeterRegistry meterRegistry;

    @Test
    void notificationsLifecycleDeduplicationAndCrossUserIdorProtection() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User vendor = userRepository.save(new User(
            null,
            "Notif Vendor " + suffix,
            "notif.vendor." + suffix + "@test.com",
            "hash",
            "+919900001001",
            UserRole.VENDOR,
            UserStatus.ACTIVE
        ));
        User pm = userRepository.save(new User(
            null,
            "Notif PM " + suffix,
            "notif.pm." + suffix + "@test.com",
            "hash",
            "+919900001002",
            UserRole.PROJECT_MANAGER,
            UserStatus.ACTIVE
        ));

        String vendorToken = jwtTokenProvider.generateAccessToken(vendor);
        String pmToken = jwtTokenProvider.generateAccessToken(pm);

        // Unauthenticated requests must be rejected with 401
        mockMvc.perform(get("/api/v1/notifications")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/notifications/stream")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/telemetry/client-errors")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boundary\":\"ROOT\",\"errorName\":\"TypeError\",\"message\":\"boom\"}"))
            .andExpect(status().isUnauthorized());

        // Publish twice with identical dedupeKey -> persisted once
        String dedupeKey = "test-dedupe-" + suffix;
        Optional<PlatformNotificationDto> first = notificationService.publishToUser(
            vendor.getId(),
            "SMARTBID",
            "SUCCESS",
            "CONTRACT_AWARDED",
            "Award Notice " + suffix,
            "Your bid was selected for Stage 7 verification.",
            "TENDER",
            "t-" + suffix,
            "/smartbid/tenders/t-" + suffix,
            dedupeKey
        );
        Optional<PlatformNotificationDto> second = notificationService.publishToUser(
            vendor.getId(),
            "SMARTBID",
            "SUCCESS",
            "CONTRACT_AWARDED",
            "Duplicate Award " + suffix,
            "Should be deduplicated.",
            "TENDER",
            "t-" + suffix,
            "/smartbid/tenders/t-" + suffix,
            dedupeKey
        );

        assertThat(first).isPresent();
        assertThat(second).isPresent();
        assertThat(second.get().id()).isEqualTo(first.get().id());
        assertThat(notificationService.getUnreadCount(vendor.getId())).isEqualTo(1L);

        // Cross-user IDOR check: PM cannot mark vendor's notification as read
        mockMvc.perform(post("/api/v1/notifications/{id}/read", first.get().id())
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isForbidden());

        // Vendor lists unread notifications and marks one read
        mockMvc.perform(get("/api/v1/notifications")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.unreadCount").value(1))
            .andExpect(jsonPath("$.data.items[0].id").value(first.get().id()))
            .andExpect(jsonPath("$.data.items[0].category").value("SMARTBID"));

        mockMvc.perform(post("/api/v1/notifications/{id}/read", first.get().id())
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.read").value(true));

        assertThat(notificationService.getUnreadCount(vendor.getId())).isZero();

        // Publish role broadcast and test mark-all-read
        int fannedOut = notificationService.publishToRoles(
            List.of(UserRole.PROJECT_MANAGER),
            "FINANCE",
            "INFO",
            "PAYMENT_READY",
            "Escrow Milestone " + suffix,
            "Milestone payment request awaiting approval.",
            "MILESTONE",
            "m-" + suffix,
            "/milestones",
            "role-test-" + suffix
        );
        assertThat(fannedOut).isGreaterThanOrEqualTo(1);
        assertThat(notificationService.getUnreadCount(pm.getId())).isGreaterThanOrEqualTo(1L);

        mockMvc.perform(post("/api/v1/notifications/read-all")
                .header("Authorization", "Bearer " + pmToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.unreadCount").value(0));

        // SSE subscription registration & HTTP async dispatch check
        SseEmitter emitter = notificationService.subscribe(vendor);
        assertThat(emitter).isNotNull();
        assertThat(notificationService.getActiveStreamCount(vendor.getId())).isEqualTo(1);
        emitter.complete();

        mockMvc.perform(get("/api/v1/notifications/stream")
                .header("Authorization", "Bearer " + vendorToken))
            .andExpect(request().asyncStarted())
            .andExpect(status().isOk());
    }

    @Test
    void clientErrorTelemetryRecordsMicrometerMetricAndValidatesPayload() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User pm = userRepository.save(new User(
            null,
            "Telemetry PM " + suffix,
            "telemetry.pm." + suffix + "@test.com",
            "hash",
            "+919900001003",
            UserRole.PROJECT_MANAGER,
            UserStatus.ACTIVE
        ));
        String token = jwtTokenProvider.generateAccessToken(pm);

        double before = meterRegistry.find("infrapulse.frontend.client.errors")
            .tag("boundary", "APP_SHELL")
            .counter() != null
            ? meterRegistry.find("infrapulse.frontend.client.errors").tag("boundary", "APP_SHELL").counter().count()
            : 0.0;

        mockMvc.perform(post("/api/v1/telemetry/client-errors")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "boundary": "APP_SHELL",
                      "errorName": "TypeError",
                      "message": "Cannot read properties of undefined Bearer secret.tok123 email@example.com",
                      "route": "/command-center?token=abc"
                    }
                    """))
            .andExpect(status().isAccepted())
            .andExpect(jsonPath("$.data.accepted").value(true))
            .andExpect(jsonPath("$.data.boundary").value("APP_SHELL"));

        double after = meterRegistry.find("infrapulse.frontend.client.errors")
            .tag("boundary", "APP_SHELL")
            .counter()
            .count();
        assertThat(after).isEqualTo(before + 1.0);

        // Invalid blank payload rejected with 400
        mockMvc.perform(post("/api/v1/telemetry/client-errors")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"boundary\":\"\",\"errorName\":\"\",\"message\":\"\"}"))
            .andExpect(status().isBadRequest());
    }
}
