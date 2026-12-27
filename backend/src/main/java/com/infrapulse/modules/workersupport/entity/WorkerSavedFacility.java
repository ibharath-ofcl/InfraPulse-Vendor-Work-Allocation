package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.workertrust.entity.Worker;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "worker_saved_facilities",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_worker_saved_facility", columnNames = {"worker_id", "facility_id"})
    }
)
public class WorkerSavedFacility {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false)
    private Worker worker;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "facility_id", nullable = false)
    private EssentialFacility facility;

    @Column(name = "custom_label", length = 120)
    private String customLabel;

    @Column(name = "saved_at", nullable = false, updatable = false)
    private Instant savedAt;

    public WorkerSavedFacility() {
        this.id = UUID.randomUUID().toString();
        this.savedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.savedAt == null) this.savedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public EssentialFacility getFacility() { return facility; }
    public void setFacility(EssentialFacility facility) { this.facility = facility; }

    public String getCustomLabel() { return customLabel; }
    public void setCustomLabel(String customLabel) { this.customLabel = customLabel; }

    public Instant getSavedAt() { return savedAt; }
    public void setSavedAt(Instant savedAt) { this.savedAt = savedAt; }
}
