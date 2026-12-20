package com.infrapulse.observability;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Component;

import java.util.concurrent.TimeUnit;

/**
 * Central Micrometer operational metrics facade across InfraPulse workflows.
 */
@Component
public class InfraPulseMetricsRecorder {

    private final MeterRegistry meterRegistry;

    public InfraPulseMetricsRecorder(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
    }

    public void recordAuthLogin(String outcome) {
        Counter.builder("infrapulse.auth.login.attempts")
            .description("Authentication login outcomes grouped by status")
            .tag("outcome", safeTag(outcome))
            .register(meterRegistry)
            .increment();
    }

    public void recordAiAsyncJob(String outcome, long durationMs) {
        Counter.builder("infrapulse.ai.async.jobs")
            .description("Async AI processing jobs grouped by outcome")
            .tag("outcome", safeTag(outcome))
            .register(meterRegistry)
            .increment();
        Timer.builder("infrapulse.ai.async.duration")
            .description("Async AI job execution duration")
            .tag("outcome", safeTag(outcome))
            .register(meterRegistry)
            .record(Math.max(0L, durationMs), TimeUnit.MILLISECONDS);
    }

    public void recordWorkerKycVerification(String status, long durationMs) {
        Counter.builder("infrapulse.workerkyc.verifications")
            .description("WorkerTrust Video KYC verification attempts grouped by outcome")
            .tag("status", safeTag(status))
            .register(meterRegistry)
            .increment();
        Timer.builder("infrapulse.workerkyc.duration")
            .description("WorkerTrust Video KYC processing latency")
            .tag("status", safeTag(status))
            .register(meterRegistry)
            .record(Math.max(0L, durationMs), TimeUnit.MILLISECONDS);
    }

    public void recordAuditEvent(String category, String outcome) {
        Counter.builder("infrapulse.audit.events")
            .description("Append-only audit chain events committed")
            .tag("category", safeTag(category))
            .tag("outcome", safeTag(outcome))
            .register(meterRegistry)
            .increment();
    }

    public void recordNotificationDelivered(String channel, String category) {
        Counter.builder("infrapulse.notifications.delivered")
            .description("Persistent and real-time SSE notifications dispatched")
            .tag("channel", safeTag(channel))
            .tag("category", safeTag(category))
            .register(meterRegistry)
            .increment();
    }

    public void recordClientError(String boundary) {
        Counter.builder("infrapulse.frontend.client.errors")
            .description("Sanitized React UI boundary error reports received")
            .tag("boundary", safeTag(boundary))
            .register(meterRegistry)
            .increment();
    }

    private String safeTag(String value) {
        if (value == null || value.isBlank()) {
            return "UNKNOWN";
        }
        return value.trim().toUpperCase().replaceAll("[^A-Z0-9_]", "_");
    }
}
