package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.common.audit.AuditEvent;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_verification_audit_events")
public class WorkerVerificationAuditEvent {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "event_reference", length = 64, nullable = false, unique = true)
    private String eventReference;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private WorkerKycSession session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "authorization_id")
    private WorkerShiftAuthorization authorization;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "audit_event_id")
    private AuditEvent auditEvent;

    @Column(name = "previous_hash", length = 64, nullable = false)
    private String previousHash;

    @Column(name = "event_hash", length = 64, nullable = false)
    private String eventHash;

    @Column(name = "canonical_payload_json", columnDefinition = "TEXT", nullable = false)
    private String canonicalPayloadJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public WorkerVerificationAuditEvent() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getEventReference() { return eventReference; }
    public void setEventReference(String eventReference) { this.eventReference = eventReference; }

    public WorkerKycSession getSession() { return session; }
    public void setSession(WorkerKycSession session) { this.session = session; }

    public WorkerShiftAuthorization getAuthorization() { return authorization; }
    public void setAuthorization(WorkerShiftAuthorization authorization) { this.authorization = authorization; }

    public AuditEvent getAuditEvent() { return auditEvent; }
    public void setAuditEvent(AuditEvent auditEvent) { this.auditEvent = auditEvent; }

    public String getPreviousHash() { return previousHash; }
    public void setPreviousHash(String previousHash) { this.previousHash = previousHash; }

    public String getEventHash() { return eventHash; }
    public void setEventHash(String eventHash) { this.eventHash = eventHash; }

    public String getCanonicalPayloadJson() { return canonicalPayloadJson; }
    public void setCanonicalPayloadJson(String canonicalPayloadJson) { this.canonicalPayloadJson = canonicalPayloadJson; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
