package com.infrapulse.security;

import com.infrapulse.modules.auth.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Set;

@Component
public class JwtTokenProvider {

    private static final Set<String> KNOWN_DEFAULT_SECRETS = Set.of(
        "infrapulse-super-secure-production-jwt-signing-secret-key-256-bits-minimum!",
        "test-jwt-secret-key-for-unit-testing-purposes-must-be-256-bits-long!",
        "changeme"
    );

    private final SecretKey key;
    private final long accessTokenExpirationMs;
    private final String issuer;

    public JwtTokenProvider(
        String secret,
        long accessTokenExpirationMs,
        String issuer
    ) {
        this(secret, accessTokenExpirationMs, issuer, null);
    }

    @Autowired
    public JwtTokenProvider(
        @Value("${security.jwt.secret:}") String secret,
        @Value("${security.jwt.access-token-expiration-ms:900000}") long accessTokenExpirationMs,
        @Value("${security.jwt.issuer:InfraPulse AI}") String issuer,
        Environment environment
    ) {
        String resolvedSecret = secret != null ? secret.trim() : "";
        boolean strictProfile = environment != null && environment.acceptsProfiles(Profiles.of("prod", "staging"));
        if (resolvedSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException(
                "security.jwt.secret must be configured with at least 256 bits (32 UTF-8 bytes)."
            );
        }
        if (strictProfile && KNOWN_DEFAULT_SECRETS.contains(resolvedSecret)) {
            throw new IllegalStateException(
                "Refusing to start in prod/staging profile with a known fallback JWT signing secret. Configure INFRAPULSE_JWT_SECRET."
            );
        }

        this.key = Keys.hmacShaKeyFor(resolvedSecret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenExpirationMs = accessTokenExpirationMs;
        this.issuer = (issuer != null && !issuer.isBlank()) ? issuer.trim() : "InfraPulse AI";
    }

    public String generateAccessToken(User user) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(accessTokenExpirationMs);

        return Jwts.builder()
            .subject(user.getId())
            .issuer(issuer)
            .claim("email", user.getEmail())
            .claim("role", user.getRole().name())
            .claim("fullName", user.getFullName())
            .issuedAt(Date.from(now))
            .expiration(Date.from(expiry))
            .signWith(key)
            .compact();
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parser()
                .verifyWith(key)
                .requireIssuer(issuer)
                .build()
                .parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public Claims getClaims(String token) {
        return Jwts.parser()
            .verifyWith(key)
            .requireIssuer(issuer)
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }

    public String getUserId(String token) {
        return getClaims(token).getSubject();
    }

    public String getEmail(String token) {
        return getClaims(token).get("email", String.class);
    }

    public String getRole(String token) {
        return getClaims(token).get("role", String.class);
    }

    public long getAccessTokenExpirationSeconds() {
        return accessTokenExpirationMs / 1000;
    }
}
