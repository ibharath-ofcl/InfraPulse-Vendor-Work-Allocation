package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workersupport.enums.SchemeInteractionType;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_scheme_interactions")
public class WorkerSchemeInteraction {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false)
    private Worker worker;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "scheme_id", nullable = false)
    private GovernmentScheme scheme;

    @Enumerated(EnumType.STRING)
    @Column(name = "interaction_type", length = 40, nullable = false)
    private SchemeInteractionType interactionType;

    @Column(name = "official_url_visited", length = 500)
    private String officialUrlVisited;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public WorkerSchemeInteraction() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public GovernmentScheme getScheme() { return scheme; }
    public void setScheme(GovernmentScheme scheme) { this.scheme = scheme; }

    public SchemeInteractionType getInteractionType() { return interactionType; }
    public void setInteractionType(SchemeInteractionType interactionType) { this.interactionType = interactionType; }

    public String getOfficialUrlVisited() { return officialUrlVisited; }
    public void setOfficialUrlVisited(String officialUrlVisited) { this.officialUrlVisited = officialUrlVisited; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
