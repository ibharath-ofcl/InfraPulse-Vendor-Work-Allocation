package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_kyc_attempts")
public class WorkerKycAttempt {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private WorkerKycSession session;

    @Column(name = "attempt_number", nullable = false)
    private Integer attemptNumber = 1;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 40, nullable = false)
    private KycAuthorizationStatus status;

    @Column(name = "processing_duration_ms")
    private Long processingDurationMs;

    @Column(name = "service_http_status")
    private Integer serviceHttpStatus;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public WorkerKycAttempt() {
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

    public WorkerKycSession getSession() { return session; }
    public void setSession(WorkerKycSession session) { this.session = session; }

    public Integer getAttemptNumber() { return attemptNumber; }
    public void setAttemptNumber(Integer attemptNumber) { this.attemptNumber = attemptNumber; }

    public KycAuthorizationStatus getStatus() { return status; }
    public void setStatus(KycAuthorizationStatus status) { this.status = status; }

    public Long getProcessingDurationMs() { return processingDurationMs; }
    public void setProcessingDurationMs(Long processingDurationMs) { this.processingDurationMs = processingDurationMs; }

    public Integer getServiceHttpStatus() { return serviceHttpStatus; }
    public void setServiceHttpStatus(Integer serviceHttpStatus) { this.serviceHttpStatus = serviceHttpStatus; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
