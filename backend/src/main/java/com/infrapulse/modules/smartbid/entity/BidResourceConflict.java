package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.smartbid.enums.ValidationSeverity;
import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "bid_resource_conflicts")
public class BidResourceConflict {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bid_id", nullable = false)
    private ContractorBid bid;

    @Column(name = "resource_reference", length = 128, nullable = false)
    private String resourceReference;

    @Column(name = "resource_category", length = 40, nullable = false)
    private String resourceCategory;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "conflicting_project_id")
    private Project conflictingProject;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "conflicting_bid_id")
    private ContractorBid conflictingBid;

    @Column(name = "conflicting_reference_label")
    private String conflictingReferenceLabel;

    @Column(name = "conflict_start")
    private LocalDate conflictStart;

    @Column(name = "conflict_end")
    private LocalDate conflictEnd;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", length = 30, nullable = false)
    private ValidationSeverity severity;

    @Column(name = "status", length = 30, nullable = false)
    private String status = "OPEN";

    @Column(name = "explanation", columnDefinition = "TEXT", nullable = false)
    private String explanation;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public BidResourceConflict() {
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
    public ContractorBid getBid() { return bid; }
    public void setBid(ContractorBid bid) { this.bid = bid; }
    public String getResourceReference() { return resourceReference; }
    public void setResourceReference(String resourceReference) { this.resourceReference = resourceReference; }
    public String getResourceCategory() { return resourceCategory; }
    public void setResourceCategory(String resourceCategory) { this.resourceCategory = resourceCategory; }
    public Project getConflictingProject() { return conflictingProject; }
    public void setConflictingProject(Project conflictingProject) { this.conflictingProject = conflictingProject; }
    public ContractorBid getConflictingBid() { return conflictingBid; }
    public void setConflictingBid(ContractorBid conflictingBid) { this.conflictingBid = conflictingBid; }
    public String getConflictingReferenceLabel() { return conflictingReferenceLabel; }
    public void setConflictingReferenceLabel(String conflictingReferenceLabel) { this.conflictingReferenceLabel = conflictingReferenceLabel; }
    public LocalDate getConflictStart() { return conflictStart; }
    public void setConflictStart(LocalDate conflictStart) { this.conflictStart = conflictStart; }
    public LocalDate getConflictEnd() { return conflictEnd; }
    public void setConflictEnd(LocalDate conflictEnd) { this.conflictEnd = conflictEnd; }
    public ValidationSeverity getSeverity() { return severity; }
    public void setSeverity(ValidationSeverity severity) { this.severity = severity; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
