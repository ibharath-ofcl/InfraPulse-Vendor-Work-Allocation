package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.auth.model.User;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_authorization_revocations")
public class WorkerAuthorizationRevocation {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "authorization_id", nullable = false)
    private WorkerShiftAuthorization authorization;

    @Column(name = "reason", columnDefinition = "TEXT", nullable = false)
    private String reason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "revoked_by", nullable = false)
    private User revokedBy;

    @Column(name = "revoked_at", nullable = false)
    private Instant revokedAt;

    public WorkerAuthorizationRevocation() {
        this.id = UUID.randomUUID().toString();
        this.revokedAt = Instant.now();
    }

    public WorkerAuthorizationRevocation(WorkerShiftAuthorization authorization, String reason, User revokedBy) {
        this();
        this.authorization = authorization;
        this.reason = reason;
        this.revokedBy = revokedBy;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (revokedAt == null) revokedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public WorkerShiftAuthorization getAuthorization() { return authorization; }
    public void setAuthorization(WorkerShiftAuthorization authorization) { this.authorization = authorization; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public User getRevokedBy() { return revokedBy; }
    public void setRevokedBy(User revokedBy) { this.revokedBy = revokedBy; }

    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
}
