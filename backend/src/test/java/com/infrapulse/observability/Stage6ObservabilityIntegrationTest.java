package com.infrapulse.observability;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.security.CorrelationIdFilter;
import com.infrapulse.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.client.RestTemplate;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Stage6ObservabilityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private InfraPulseMetricsRecorder metricsRecorder;

    @Autowired
    private AuditService auditService;

    @Test
    void prometheusAndMetricsEndpointsEnforcePlatformAdminAccessAndExposeMetrics() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User admin = new User(
            null,
            "Stage6 Admin " + suffix,
            "stage6.admin." + suffix + "@test.com",
            "hash",
            "+919900000001",
            UserRole.PLATFORM_ADMIN,
            UserStatus.ACTIVE
        );
        userRepository.save(admin);

        User vendor = new User(
            null,
            "Stage6 Vendor " + suffix,
            "stage6.vendor." + suffix + "@test.com",
            "hash",
            "+919900000002",
            UserRole.VENDOR,
            UserStatus.ACTIVE
        );
        userRepository.save(vendor);

        // Record representative operational metrics & audit event
        metricsRecorder.recordAuthLogin("LOGIN_SUCCESS");
        metricsRecorder.recordWorkerKycVerification("VERIFIED", 125L);
        metricsRecorder.recordAiAsyncJob("COMPLETED", 85L);
        auditService.recordEvent(admin.getId(), "STAGE6_OBS_TEST", "SYSTEM", "obs-1", "Stage 6 probe", "verification");

        // Public health remains accessible
        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());

        // Anonymous calls to /actuator/prometheus & /actuator/metrics must be rejected with 401
        mockMvc.perform(get("/actuator/prometheus")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/metrics")).andExpect(status().isUnauthorized());

        // Non-admin role must be rejected with 403
        String vendorToken = jwtTokenProvider.generateAccessToken(vendor);
        mockMvc.perform(get("/actuator/prometheus").header("Authorization", "Bearer " + vendorToken))
            .andExpect(status().isForbidden());

        // PLATFORM_ADMIN gets Prometheus exposition output containing live metrics
        String adminToken = jwtTokenProvider.generateAccessToken(admin);
        MvcResult promResult = mockMvc.perform(
                get("/actuator/prometheus")
                    .header("Authorization", "Bearer " + adminToken)
                    .header(CorrelationIdFilter.CORRELATION_HEADER, "obs-prom-trace-01")
            )
            .andExpect(status().isOk())
            .andExpect(header().string(CorrelationIdFilter.CORRELATION_HEADER, "obs-prom-trace-01"))
            .andReturn();

        String promBody = promResult.getResponse().getContentAsString();
        assertThat(promBody).contains("# TYPE ");
        assertThat(promBody).contains("infrapulse_auth_login_attempts_total");
        assertThat(promBody).contains("infrapulse_workerkyc_verifications_total");
        assertThat(promBody).contains("infrapulse_ai_async_jobs_total");
        assertThat(promBody).contains("infrapulse_audit_events_total");

        mockMvc.perform(get("/actuator/metrics").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk());
    }

    @Test
    void correlationIdInterceptorPropagatesMdcTraceToDownstreamAiServices() {
        RestTemplate rt = new RestTemplate();
        CorrelationIdPropagationInterceptor.attach(rt);
        MockRestServiceServer server = MockRestServiceServer.bindTo(rt).build();

        server.expect(requestTo("http://ai-service:8000/health"))
            .andExpect(method(HttpMethod.GET))
            .andExpect(header(CorrelationIdFilter.CORRELATION_HEADER, "stage6-e2e-corr-99"))
            .andRespond(withSuccess("{\"status\":\"UP\"}", MediaType.APPLICATION_JSON));

        MDC.put(CorrelationIdFilter.MDC_KEY, "stage6-e2e-corr-99");
        try {
            rt.getForEntity("http://ai-service:8000/health", String.class);
        } finally {
            MDC.remove(CorrelationIdFilter.MDC_KEY);
        }
        server.verify();
    }
}
