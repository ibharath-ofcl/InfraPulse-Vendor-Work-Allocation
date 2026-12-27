package com.infrapulse.modules.workersupport.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.modules.workersupport.entity.GovernmentScheme;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Set;

/**
 * Enforces strict HTTPS-only official portal URL rules so welfare catalogue records
 * and redirect telemetry cannot expose workers to HTTP downgrade, javascript:, or private-host SSRF/phishing links.
 */
@Component
public class OfficialSchemeUrlValidator {

    private static final Set<String> BLOCKED_HOSTS = Set.of(
        "localhost",
        "127.0.0.1",
        "::1",
        "0.0.0.0"
    );

    public String normalizeAndValidateRequiredHttpsUrl(String rawUrl, String fieldLabel) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new BadRequestException(fieldLabel + " is required and must use HTTPS.");
        }
        return parseAndValidateHttps(rawUrl.trim(), fieldLabel);
    }

    public String normalizeAndValidateOptionalHttpsUrl(String rawUrl, String fieldLabel) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        return parseAndValidateHttps(rawUrl.trim(), fieldLabel);
    }

    public String resolveVerifiedRedirectTarget(GovernmentScheme scheme, String requestedUrl) {
        String canonicalDefault = (scheme.getOfficialApplicationUrl() != null && !scheme.getOfficialApplicationUrl().isBlank())
            ? scheme.getOfficialApplicationUrl()
            : scheme.getOfficialWebsiteUrl();

        if (requestedUrl == null || requestedUrl.isBlank()) {
            return normalizeAndValidateRequiredHttpsUrl(canonicalDefault, "officialWebsiteUrl");
        }

        String normalizedRequested = normalizeAndValidateRequiredHttpsUrl(requestedUrl, "officialUrlVisited");
        String requestedHost = extractNormalizedHost(normalizedRequested);
        String websiteHost = extractNormalizedHost(scheme.getOfficialWebsiteUrl());
        String appHost = scheme.getOfficialApplicationUrl() != null && !scheme.getOfficialApplicationUrl().isBlank()
            ? extractNormalizedHost(scheme.getOfficialApplicationUrl())
            : null;

        if (!requestedHost.equals(websiteHost) && !requestedHost.equals(appHost)) {
            throw new BadRequestException(
                "Redirect URL host '" + requestedHost + "' does not match this scheme's verified official government portal host."
            );
        }
        return normalizedRequested;
    }

    private String parseAndValidateHttps(String candidate, String fieldLabel) {
        URI uri;
        try {
            uri = new URI(candidate);
        } catch (URISyntaxException ex) {
            throw new BadRequestException(fieldLabel + " is not a valid HTTPS URL.");
        }

        String scheme = uri.getScheme();
        if (scheme == null || !"https".equalsIgnoreCase(scheme)) {
            throw new BadRequestException(fieldLabel + " must use strict https:// protocol.");
        }
        if (uri.getRawUserInfo() != null && !uri.getRawUserInfo().isBlank()) {
            throw new BadRequestException(fieldLabel + " must not embed credentials.");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new BadRequestException(fieldLabel + " must include a valid public hostname.");
        }
        String normalizedHost = host.toLowerCase(Locale.ROOT);
        if (BLOCKED_HOSTS.contains(normalizedHost) || normalizedHost.endsWith(".local")) {
            throw new BadRequestException(fieldLabel + " cannot target localhost or internal hostnames.");
        }
        if (!host.contains(".")) {
            throw new BadRequestException(fieldLabel + " must include a valid public hostname.");
        }
        if (looksLikePrivateLiteralIp(normalizedHost)) {
            throw new BadRequestException(fieldLabel + " cannot target private/loopback IP addresses.");
        }
        return uri.toASCIIString();
    }

    private String extractNormalizedHost(String url) {
        URI uri = URI.create(url.trim());
        String host = uri.getHost();
        return host != null ? host.toLowerCase(Locale.ROOT) : "";
    }

    private boolean looksLikePrivateLiteralIp(String host) {
        if (host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("127.") || host.startsWith("169.254.")) {
            return true;
        }
        if (host.matches("\\d+\\.\\d+\\.\\d+\\.\\d+")) {
            try {
                InetAddress addr = InetAddress.getByName(host);
                return addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress() || addr.isAnyLocalAddress();
            } catch (Exception ignored) {
                return true;
            }
        }
        return false;
    }
}
