package com.infrapulse.modules.workertrust.service;

import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerShift;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.project.entity.Project;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Component
public class WorkerShiftJwtProvider {

    private static final Logger log = LoggerFactory.getLogger(WorkerShiftJwtProvider.class);

    public record MintedShiftToken(
        String compactJwt,
        String jti,
        Instant issuedAt,
        Instant expiresAt,
        String keyVersion,
        String algorithm
    ) {}

    public record VerificationOutcome(
        boolean valid,
        String reason,
        String jti,
        String workerId,
        String projectId,
        String zoneId,
        String shiftId,
        String authorizationId,
        String publicReference,
        Instant issuedAt,
        Instant expiresAt
    ) {
        public static VerificationOutcome rejected(String reason) {
            return new VerificationOutcome(false, reason, null, null, null, null, null, null, null, null, null);
        }
    }

    private final PrivateKey privateKey;
    private final PublicKey publicKey;
    private final String issuer;
    private final String audience;

    public WorkerShiftJwtProvider(
        String issuer,
        String audience,
        String privateKeyPem,
        String publicKeyPem
    ) {
        this(issuer, audience, privateKeyPem, publicKeyPem, null);
    }

    @Autowired
    public WorkerShiftJwtProvider(
        @Value("${worker-kyc.auth-token-issuer:InfraPulse WorkerTrust}") String issuer,
        @Value("${worker-kyc.auth-token-audience:infrapulse-site-gate}") String audience,
        @Value("${worker-kyc.signing.private-key-pem:}") String privateKeyPem,
        @Value("${worker-kyc.signing.public-key-pem:}") String publicKeyPem,
        Environment environment
    ) {
        this.issuer = (issuer != null && !issuer.isBlank()) ? issuer.trim() : "InfraPulse WorkerTrust";
        this.audience = (audience != null && !audience.isBlank()) ? audience.trim() : "infrapulse-site-gate";

        boolean strictProfile = environment != null && environment.acceptsProfiles(Profiles.of("prod", "staging"));
        KeyPair pair = resolveOrGenerateKeyPair(privateKeyPem, publicKeyPem, strictProfile);
        this.privateKey = pair.getPrivate();
        this.publicKey = pair.getPublic();
    }

    public MintedShiftToken mintShiftToken(
        String authorizationId,
        String publicReference,
        Worker worker,
        Project project,
        WorkZone workZone,
        WorkerShift shift,
        String policyVersion,
        String keyVersion,
        Instant issuedAt,
        Instant expiresAt
    ) {
        return mintShiftToken(
            authorizationId, publicReference, UUID.randomUUID().toString(),
            worker, project, workZone, shift, policyVersion, keyVersion, issuedAt, expiresAt
        );
    }

    public MintedShiftToken mintShiftToken(
        String authorizationId,
        String publicReference,
        String jti,
        Worker worker,
        Project project,
        WorkZone workZone,
        WorkerShift shift,
        String policyVersion,
        String keyVersion,
        Instant issuedAt,
        Instant expiresAt
    ) {
        String effectiveJti = (jti != null && !jti.isBlank()) ? jti : UUID.randomUUID().toString();
        String effectiveKeyVersion = (keyVersion != null && !keyVersion.isBlank()) ? keyVersion : "WT-KEY-2026-V1";

        // Strictly zero PII, identity numbers, or biometric data inside JWT claims
        String compact = Jwts.builder()
            .header().keyId(effectiveKeyVersion).and()
            .issuer(issuer)
            .audience().add(audience).and()
            .subject(worker.getId())
            .id(effectiveJti)
            .issuedAt(Date.from(issuedAt))
            .expiration(Date.from(expiresAt))
            .claims(Map.of(
                "authorizationId", authorizationId,
                "publicReference", publicReference,
                "workerId", worker.getId(),
                "workerCode", worker.getWorkerCode(),
                "projectId", project.getId(),
                "zoneId", workZone.getId(),
                "shiftId", shift.getId(),
                "policyVersion", policyVersion != null ? policyVersion : "WT-KYC-2026-V1",
                "keyVersion", effectiveKeyVersion
            ))
            .signWith(privateKey, Jwts.SIG.RS256)
            .compact();

        return new MintedShiftToken(compact, effectiveJti, issuedAt, expiresAt, effectiveKeyVersion, "RS256");
    }

    public VerificationOutcome parseAndValidate(String compactJwt) {
        if (compactJwt == null || compactJwt.isBlank()) {
            return VerificationOutcome.rejected("Missing shift authorization token.");
        }
        try {
            Claims claims = Jwts.parser()
                .verifyWith(publicKey)
                .requireIssuer(issuer)
                .requireAudience(audience)
                .build()
                .parseSignedClaims(compactJwt.trim())
                .getPayload();

            return new VerificationOutcome(
                true,
                "Signature and standard claims verified (RS256)",
                claims.getId(),
                claims.get("workerId", String.class),
                claims.get("projectId", String.class),
                claims.get("zoneId", String.class),
                claims.get("shiftId", String.class),
                claims.get("authorizationId", String.class),
                claims.get("publicReference", String.class),
                claims.getIssuedAt() != null ? claims.getIssuedAt().toInstant() : null,
                claims.getExpiration() != null ? claims.getExpiration().toInstant() : null
            );
        } catch (JwtException | IllegalArgumentException ex) {
            return VerificationOutcome.rejected("Invalid or expired shift authorization token: " + ex.getMessage());
        }
    }

    public PublicKey getPublicKey() {
        return publicKey;
    }

    public String getPublicKeySha256Fingerprint() {
        try {
            byte[] encoded = publicKey.getEncoded();
            String b64 = Base64.getEncoder().encodeToString(encoded);
            return com.infrapulse.security.HashUtil.sha256(b64);
        } catch (Exception ex) {
            return null;
        }
    }

    private KeyPair resolveOrGenerateKeyPair(String privPem, String pubPem, boolean strictProfile) {
        if (privPem != null && !privPem.isBlank() && pubPem != null && !pubPem.isBlank()) {
            try {
                KeyFactory kf = KeyFactory.getInstance("RSA");
                byte[] privBytes = decodePem(privPem);
                byte[] pubBytes = decodePem(pubPem);
                PrivateKey priv = kf.generatePrivate(new PKCS8EncodedKeySpec(privBytes));
                PublicKey pub = kf.generatePublic(new X509EncodedKeySpec(pubBytes));
                log.info("Loaded configured RS256 RSA keypair for WorkerTrust shift authorizations.");
                return new KeyPair(pub, priv);
            } catch (Exception ex) {
                throw new IllegalStateException("Failed to load configured WORKER_AUTH RSA PEM keys", ex);
            }
        }
        if (strictProfile) {
            throw new IllegalStateException(
                "WORKER_AUTH_PRIVATE_KEY_PEM and WORKER_AUTH_PUBLIC_KEY_PEM must both be configured in prod/staging profiles."
            );
        }

        try {
            KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
            kpg.initialize(2048);
            KeyPair generated = kpg.generateKeyPair();
            log.info("Generated ephemeral runtime 2048-bit RS256 keypair for WorkerTrust shift authorizations (configure WORKER_AUTH_PRIVATE_KEY_PEM / WORKER_AUTH_PUBLIC_KEY_PEM for persistence across restarts).");
            return generated;
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to initialize RSA keypair for shift authorization signing", ex);
        }
    }

    private byte[] decodePem(String pem) {
        String normalized = pem
            .replaceAll("-----BEGIN [A-Z0-9 ]+-----", "")
            .replaceAll("-----END [A-Z0-9 ]+-----", "")
            .replaceAll("\\s+", "");
        return Base64.getDecoder().decode(normalized);
    }
}
