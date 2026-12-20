package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;
import com.infrapulse.modules.workzone.entity.WorkZone;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_shift_authorizations")
public class WorkerShiftAuthorization {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "public_reference", length = 64, nullable = false, unique = true)
    private String publicReference;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false)
    private Worker worker;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_zone_id", nullable = false)
    private WorkZone workZone;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "shift_id", nullable = false)
    private WorkerShift shift;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private WorkerKycSession session;

    @Column(name = "jwt_jti", length = 64, nullable = false, unique = true)
    private String jwtJti;

    @Column(name = "token_hash", length = 64, nullable = false)
    private String tokenHash;

    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 40, nullable = false)
    private KycAuthorizationStatus status = KycAuthorizationStatus.AUTHORIZED;

    @Column(name = "audit_event_hash", length = 64)
    private String auditEventHash;

    @Column(name = "signing_key_version", length = 64, nullable = false)
    private String signingKeyVersion;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public WorkerShiftAuthorization() {
        this.id = UUID.randomUUID().toString();
        this.issuedAt = Instant.now();
        this.createdAt = this.issuedAt;
        this.status = KycAuthorizationStatus.AUTHORIZED;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (issuedAt == null) issuedAt = Instant.now();
        if (createdAt == null) createdAt = issuedAt;
        if (status == null) status = KycAuthorizationStatus.AUTHORIZED;
    }

    public boolean isEffectivelyExpired(Instant now) {
        return expiresAt != null && now.isAfter(expiresAt);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getPublicReference() { return publicReference; }
    public void setPublicReference(String publicReference) { this.publicReference = publicReference; }

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }

    public WorkZone getWorkZone() { return workZone; }
    public void setWorkZone(WorkZone workZone) { this.workZone = workZone; }

    public WorkerShift getShift() { return shift; }
    public void setShift(WorkerShift shift) { this.shift = shift; }

    public WorkerKycSession getSession() { return session; }
    public void setSession(WorkerKycSession session) { this.session = session; }

    public String getJwtJti() { return jwtJti; }
    public void setJwtJti(String jwtJti) { this.jwtJti = jwtJti; }

    public String getTokenHash() { return tokenHash; }
    public void setTokenHash(String tokenHash) { this.tokenHash = tokenHash; }

    public Instant getIssuedAt() { return issuedAt; }
    public void setIssuedAt(Instant issuedAt) { this.issuedAt = issuedAt; }

    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }

    public KycAuthorizationStatus getStatus() { return status; }
    public void setStatus(KycAuthorizationStatus status) { this.status = status; }

    public String getAuditEventHash() { return auditEventHash; }
    public void setAuditEventHash(String auditEventHash) { this.auditEventHash = auditEventHash; }

    public String getSigningKeyVersion() { return signingKeyVersion; }
    public void setSigningKeyVersion(String signingKeyVersion) { this.signingKeyVersion = signingKeyVersion; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
