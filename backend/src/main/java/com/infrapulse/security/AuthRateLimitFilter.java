package com.infrapulse.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Per-IP fixed-window rate limiter protecting authentication endpoints and expensive AI/KYC
 * execution endpoints against brute-force attacks and denial-of-wallet abuse.
 */
@Component
public class AuthRateLimitFilter extends AbstractFixedWindowRateLimitFilter {

    private final int aiRequestsPerMinute;
    private volatile int dynamicLimitOverride = -1;

    public AuthRateLimitFilter(
        @Value("${app.security.auth-rate-limit-per-minute:60}") int authRequestsPerMinute,
        @Value("${app.security.ai-rate-limit-per-minute:40}") int aiRequestsPerMinute,
        ClientIpResolver clientIpResolver
    ) {
        super(Math.max(10, authRequestsPerMinute), clientIpResolver);
        this.aiRequestsPerMinute = Math.max(10, aiRequestsPerMinute);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (uri == null) {
            return true;
        }
        return !(isAuthSensitiveEndpoint(uri, request.getMethod()) || isAiCostlyEndpoint(uri, request.getMethod()));
    }

    @Override
    protected String bucketKey(HttpServletRequest request) {
        String ip = super.bucketKey(request);
        String scope = isAuthSensitiveEndpoint(request.getRequestURI(), request.getMethod()) ? "AUTH:" : "AI:";
        return scope + ip;
    }

    @Override
    protected int effectiveLimit(HttpServletRequest request) {
        if (dynamicLimitOverride > 0) {
            return dynamicLimitOverride;
        }
        if (isAiCostlyEndpoint(request.getRequestURI(), request.getMethod())) {
            return aiRequestsPerMinute;
        }
        return super.effectiveLimit(request);
    }

    @Override
    protected String rateLimitExceededMessage() {
        return "Too many authentication or AI requests. Please retry after the cooldown window.";
    }

    @Override
    public void setLimitOverrideForTests(int limit) {
        this.dynamicLimitOverride = limit;
        super.setLimitOverrideForTests(limit);
    }

    @Override
    public void resetBuckets() {
        this.dynamicLimitOverride = -1;
        super.resetBuckets();
    }

    private boolean isAuthSensitiveEndpoint(String uri, String method) {
        if (!"POST".equalsIgnoreCase(method)) {
            return false;
        }
        return "/api/auth/login".equals(uri)
            || "/api/auth/register".equals(uri)
            || "/api/auth/refresh".equals(uri)
            || "/api/v1/worker-support/auth/session".equals(uri)
            || "/api/v1/worker-support/auth/qr-session".equals(uri);
    }

    private boolean isAiCostlyEndpoint(String uri, String method) {
        if (!"POST".equalsIgnoreCase(method)) {
            return false;
        }
        return uri.startsWith("/api/v1/nano-studio/generate")
            || uri.equals("/api/workers/verify")
            || uri.equals("/api/v1/workertrust/kyc/verify")
            || uri.equals("/api/workertrust/kyc/verify")
            || uri.equals("/api/v1/worker-support/assistant/query")
            || uri.equals("/api/smartbid/tenders/extract-boq")
            || uri.equals("/api/v1/smartbid/tenders/extract-boq")
            || (uri.startsWith("/api/v1/evidence/") && uri.endsWith("/analyze"));
    }
}
