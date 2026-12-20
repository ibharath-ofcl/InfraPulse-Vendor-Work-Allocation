package com.infrapulse.modules.publicvision.filter;

import com.infrapulse.security.AbstractFixedWindowRateLimitFilter;
import com.infrapulse.security.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Per-IP fixed-window rate limiter protecting read-only Public Vision and Citizen Connect endpoints
 * from scraping/flooding while leaving internal authenticated endpoints unaffected.
 */
@Component
public class PublicRateLimitFilter extends AbstractFixedWindowRateLimitFilter {

    @Autowired
    public PublicRateLimitFilter(
        @Value("${app.public-vision.rate-limit-per-minute:240}") int maxRequestsPerMinute,
        ClientIpResolver clientIpResolver
    ) {
        super(Math.max(10, maxRequestsPerMinute), clientIpResolver);
    }

    public PublicRateLimitFilter(int maxRequestsPerMinute) {
        this(maxRequestsPerMinute, new ClientIpResolver(false));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri == null || !uri.startsWith("/api/public/v1/");
    }

    @Override
    protected String rateLimitExceededMessage() {
        return "Public API rate limit exceeded. Please retry shortly.";
    }
}
