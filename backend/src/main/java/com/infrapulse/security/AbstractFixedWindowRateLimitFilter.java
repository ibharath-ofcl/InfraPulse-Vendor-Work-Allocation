package com.infrapulse.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Shared thread-safe per-IP/bucket fixed-window HTTP rate limiter.
 */
public abstract class AbstractFixedWindowRateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MILLIS = 60_000L;

    private final int maxRequestsPerMinute;
    private final ClientIpResolver clientIpResolver;
    private volatile int dynamicLimitOverride = -1;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    protected AbstractFixedWindowRateLimitFilter(
        int maxRequestsPerMinute,
        ClientIpResolver clientIpResolver
    ) {
        this.maxRequestsPerMinute = Math.max(1, maxRequestsPerMinute);
        this.clientIpResolver = clientIpResolver;
    }

    protected String bucketKey(HttpServletRequest request) {
        return clientIpResolver.resolve(request);
    }

    protected int effectiveLimit(HttpServletRequest request) {
        return dynamicLimitOverride > 0 ? dynamicLimitOverride : maxRequestsPerMinute;
    }

    protected abstract String rateLimitExceededMessage();

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        int limit = Math.max(1, effectiveLimit(request));
        String key = bucketKey(request);
        long now = System.currentTimeMillis();

        WindowCounter bucket = counters.compute(key, (k, existing) -> {
            if (existing == null || now - existing.windowStartMs >= WINDOW_MILLIS) {
                return new WindowCounter(now, new AtomicInteger(1));
            }
            existing.count.incrementAndGet();
            return existing;
        });

        int currentCount = bucket.count.get();
        int remaining = Math.max(0, limit - currentCount);
        response.setHeader("X-RateLimit-Limit", String.valueOf(limit));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(remaining));

        if (currentCount > limit) {
            long retrySeconds = Math.max(1L, (WINDOW_MILLIS - (now - bucket.windowStartMs)) / 1000L);
            response.setStatus(429);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setHeader("Retry-After", String.valueOf(retrySeconds));
            response.getWriter().write(
                "{\"success\":false,\"message\":\""
                    + rateLimitExceededMessage()
                    + "\",\"data\":null,\"timestamp\":\""
                    + Instant.now()
                    + "\"}"
            );
            return;
        }

        if (counters.size() > 5000) {
            counters.entrySet().removeIf(entry -> now - entry.getValue().windowStartMs >= WINDOW_MILLIS);
        }

        filterChain.doFilter(request, response);
    }

    public void setLimitOverrideForTests(int limit) {
        this.dynamicLimitOverride = limit;
        this.counters.clear();
    }

    public void resetBuckets() {
        this.dynamicLimitOverride = -1;
        this.counters.clear();
    }

    private static final class WindowCounter {
        final long windowStartMs;
        final AtomicInteger count;

        WindowCounter(long windowStartMs, AtomicInteger count) {
            this.windowStartMs = windowStartMs;
            this.count = count;
        }
    }
}
