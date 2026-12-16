package com.infrapulse.modules.workertrust;

import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerShift;
import com.infrapulse.modules.workertrust.service.WorkerShiftJwtProvider;
import com.infrapulse.modules.workzone.entity.WorkZone;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.Test;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class WorkerShiftJwtProviderTest {

    private Worker dummyWorker() {
        Worker w = new Worker();
        w.setId(UUID.randomUUID().toString());
        w.setWorkerCode("INF-WRK-2026-000101");
        w.setFullName("Ramesh Test");
        return w;
    }

    private Project dummyProject() {
        Project p = new Project();
        p.setId(UUID.randomUUID().toString());
        p.setProjectCode("PRJ-TST-01");
        return p;
    }

    private WorkZone dummyZone(Project p) {
        WorkZone z = new WorkZone();
        z.setId(UUID.randomUUID().toString());
        z.setZoneCode("WZ-TST-01");
        z.setProject(p);
        return z;
    }

    private WorkerShift dummyShift(Project p, WorkZone z) {
        WorkerShift s = new WorkerShift();
        s.setId(UUID.randomUUID().toString());
        s.setShiftCode("INF-SHF-2026-000001");
        s.setProject(p);
        s.setWorkZone(z);
        return s;
    }

    @Test
    void mintsAsymmetricRs256JwtWithoutPiiAndVerifiesSignature() {
        WorkerShiftJwtProvider provider = new WorkerShiftJwtProvider(
            "InfraPulse WorkerTrust", "infrapulse-site-gate", "", ""
        );
        Worker w = dummyWorker();
        Project p = dummyProject();
        WorkZone z = dummyZone(p);
        WorkerShift s = dummyShift(p, z);
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);

        var minted = provider.mintShiftToken(
            "auth-123", "WORKER-AUTH-2026-001001", w, p, z, s,
            "WT-KYC-2026-V1", "WT-KEY-2026-V1", now, now.plusSeconds(3600)
        );

        assertEquals("RS256", minted.algorithm());
        assertNotNull(minted.compactJwt());
        assertNotNull(provider.getPublicKeySha256Fingerprint());

        var outcome = provider.parseAndValidate(minted.compactJwt());
        assertTrue(outcome.valid());
        assertEquals(w.getId(), outcome.workerId());
        assertEquals(p.getId(), outcome.projectId());
        assertEquals(z.getId(), outcome.zoneId());
        assertEquals(s.getId(), outcome.shiftId());
        assertEquals("auth-123", outcome.authorizationId());
        assertEquals("WORKER-AUTH-2026-001001", outcome.publicReference());

        // Inspect claims with public key to verify zero PII/biometric claims
        Claims rawClaims = Jwts.parser()
            .verifyWith(provider.getPublicKey())
            .build()
            .parseSignedClaims(minted.compactJwt())
            .getPayload();
        assertNull(rawClaims.get("aadhaar"));
        assertNull(rawClaims.get("pan"));
        assertNull(rawClaims.get("embedding"));
        assertNull(rawClaims.get("mobileNumber"));
    }

    @Test
    void rejectsTamperedTokenAndExpiredToken() {
        WorkerShiftJwtProvider provider = new WorkerShiftJwtProvider(
            "InfraPulse WorkerTrust", "infrapulse-site-gate", "", ""
        );
        Worker w = dummyWorker();
        Project p = dummyProject();
        WorkZone z = dummyZone(p);
        WorkerShift s = dummyShift(p, z);
        Instant now = Instant.now();

        var minted = provider.mintShiftToken(
            "auth-1", "WORKER-AUTH-2026-001002", w, p, z, s,
            "WT-KYC-2026-V1", "WT-KEY-2026-V1", now, now.plusSeconds(600)
        );

        // Tamper payload character cleanly
        String[] parts = minted.compactJwt().split("\\.");
        String tampered = parts[0] + "." + parts[1] + "X." + parts[2];
        assertFalse(provider.parseAndValidate(tampered).valid());

        // Expired token rejected
        var expired = provider.mintShiftToken(
            "auth-2", "WORKER-AUTH-2026-001003", w, p, z, s,
            "WT-KYC-2026-V1", "WT-KEY-2026-V1", now.minusSeconds(1200), now.minusSeconds(60)
        );
        assertFalse(provider.parseAndValidate(expired.compactJwt()).valid());
    }

    @Test
    void loadsConfiguredPkcs8AndX509PemKeyPairCleanly() throws Exception {
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
        kpg.initialize(2048);
        KeyPair kp = kpg.generateKeyPair();

        String privPem = "-----BEGIN PRIVATE KEY-----\n" +
            Base64.getEncoder().encodeToString(kp.getPrivate().getEncoded()) +
            "\n-----END PRIVATE KEY-----";
        String pubPem = "-----BEGIN PUBLIC KEY-----\n" +
            Base64.getEncoder().encodeToString(kp.getPublic().getEncoded()) +
            "\n-----END PUBLIC KEY-----";

        WorkerShiftJwtProvider provider = new WorkerShiftJwtProvider(
            "InfraPulse WorkerTrust", "infrapulse-site-gate", privPem, pubPem
        );

        Worker w = dummyWorker();
        Project p = dummyProject();
        WorkZone z = dummyZone(p);
        WorkerShift s = dummyShift(p, z);
        Instant now = Instant.now();
        var minted = provider.mintShiftToken(
            "auth-pem", "WORKER-AUTH-2026-001099", w, p, z, s,
            "WT-KYC-2026-V1", "WT-KEY-CUSTOM", now, now.plusSeconds(600)
        );

        var outcome = provider.parseAndValidate(minted.compactJwt());
        assertTrue(outcome.valid());
        assertEquals("auth-pem", outcome.authorizationId());
    }
}
