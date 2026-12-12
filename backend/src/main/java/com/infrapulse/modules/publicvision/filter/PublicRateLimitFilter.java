package com.infrapulse.modules.publicvision.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Per-IP fixed-window rate limiter protecting read-only Public Vision API endpoints
 * from scraping/flooding while leaving internal authenticated endpoints unaffected.
 */
@Component
public class PublicRateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MILLIS = 60_000L;

    private final int maxRequestsPerMinute;
    private volatile int dynamicLimitOverride = -1;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    public PublicRateLimitFilter(
        @Value("${app.public-vision.rate-limit-per-minute:240}") int maxRequestsPerMinute
    ) {
        this.maxRequestsPerMinute = Math.max(10, maxRequestsPerMinute);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri == null || !uri.startsWith("/api/public/v1/");
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        int limit = dynamicLimitOverride > 0 ? dynamicLimitOverride : maxRequestsPerMinute;
        String clientIp = extractClientIp(request);
        long now = System.currentTimeMillis();

        WindowCounter bucket = counters.compute(clientIp, (k, existing) -> {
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
                "{\"success\":false,\"message\":\"Public API rate limit exceeded. Please retry shortly.\",\"data\":null,\"timestamp\":\""
                    + Instant.now() + "\"}"
            );
            return;
        }

        // Prevent unbounded growth on long-running servers
        if (counters.size() > 5000) {
            counters.entrySet().removeIf(entry -> now - entry.getValue().windowStartMs >= WINDOW_MILLIS);
        }

        filterChain.doFilter(request, response);
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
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
