package com.infrapulse.modules.workersupport.security;

import com.infrapulse.modules.workertrust.entity.Worker;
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
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Component
public class WorkerSupportTokenProvider {

    public static final String TOKEN_TYPE_WORKER_SUPPORT = "WORKER_SUPPORT";

    private static final Set<String> KNOWN_DEFAULT_SECRETS = Set.of(
        "infrapulse-super-secure-production-jwt-signing-secret-key-256-bits-minimum!",
        "test-jwt-secret-key-for-unit-testing-purposes-must-be-256-bits-long!",
        "changeme"
    );

    private final SecretKey key;
    private final long tokenExpirationMs;
    private final String issuer;

    public WorkerSupportTokenProvider(String secret, long tokenExpirationMs, String issuer) {
        this(secret, tokenExpirationMs, issuer, null);
    }

    @Autowired
    public WorkerSupportTokenProvider(
        @Value("${security.jwt.secret:}") String secret,
        @Value("${worker-support.auth.token-expiration-ms:28800000}") long tokenExpirationMs,
        @Value("${worker-support.auth.issuer:InfraPulse Worker Support}") String issuer,
        Environment environment
    ) {
        String resolvedSecret = secret != null ? secret.trim() : "";
        boolean strictProfile = environment != null && environment.acceptsProfiles(Profiles.of("prod", "staging"));
        if (resolvedSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("security.jwt.secret must be at least 32 UTF-8 bytes for Worker Support tokens.");
        }
        if (strictProfile && KNOWN_DEFAULT_SECRETS.contains(resolvedSecret)) {
            throw new IllegalStateException("Refusing to start in prod/staging profile with default Worker Support JWT secret.");
        }
        this.key = Keys.hmacShaKeyFor(resolvedSecret.getBytes(StandardCharsets.UTF_8));
        this.tokenExpirationMs = tokenExpirationMs > 0 ? tokenExpirationMs : 28800000L;
        this.issuer = (issuer != null && !issuer.isBlank()) ? issuer.trim() : "InfraPulse Worker Support";
    }

    public String generateWorkerSupportToken(Worker worker) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(tokenExpirationMs);
        return Jwts.builder()
            .id(UUID.randomUUID().toString())
            .subject(worker.getId())
            .issuer(issuer)
            .claim("tokenType", TOKEN_TYPE_WORKER_SUPPORT)
            .claim("workerId", worker.getId())
            .claim("workerCode", worker.getWorkerCode())
            .claim("fullName", worker.getFullName())
            .issuedAt(Date.from(now))
            .expiration(Date.from(expiry))
            .signWith(key)
            .compact();
    }

    public Optional<Claims> parseAndValidateWorkerToken(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        try {
            Claims claims = Jwts.parser()
                .verifyWith(key)
                .requireIssuer(issuer)
                .build()
                .parseSignedClaims(token)
                .getPayload();
            if (!TOKEN_TYPE_WORKER_SUPPORT.equals(claims.get("tokenType", String.class))) {
                return Optional.empty();
            }
            if (claims.getSubject() == null || claims.getSubject().isBlank()) {
                return Optional.empty();
            }
            return Optional.of(claims);
        } catch (JwtException | IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    public long getTokenExpirationSeconds() {
        return tokenExpirationMs / 1000L;
    }
}
