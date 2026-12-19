package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.smartbid.enums.DeviationSeverity;
import com.infrapulse.modules.smartbid.enums.DeviationType;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "execution_commitment_deviations")
public class ExecutionCommitmentDeviation {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "deviation_code", length = 64, nullable = false, unique = true)
    private String deviationCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "baseline_id", nullable = false)
    private BidExecutionBaseline baseline;

    @Enumerated(EnumType.STRING)
    @Column(name = "deviation_type", length = 60, nullable = false)
    private DeviationType deviationType;

    @Column(name = "promised_value", length = 128, nullable = false)
    private String promisedValue;

    @Column(name = "actual_value", length = 128, nullable = false)
    private String actualValue;

    @Column(name = "variance_pct", precision = 8, scale = 2)
    private BigDecimal variancePct;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", length = 30, nullable = false)
    private DeviationSeverity severity;

    @Column(name = "evidence_reference", columnDefinition = "TEXT")
    private String evidenceReference;

    @Column(name = "explanation", columnDefinition = "TEXT", nullable = false)
    private String explanation;

    @Column(name = "review_status", length = 30, nullable = false)
    private String reviewStatus = "OPEN";

    @Column(name = "pm_investigation_notes", columnDefinition = "TEXT")
    private String pmInvestigationNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "recorded_at", nullable = false, updatable = false)
    private Instant recordedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ExecutionCommitmentDeviation() {
        this.id = UUID.randomUUID().toString();
        this.recordedAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (recordedAt == null) recordedAt = Instant.now();
        updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getDeviationCode() { return deviationCode; }
    public void setDeviationCode(String deviationCode) { this.deviationCode = deviationCode; }
    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public BidExecutionBaseline getBaseline() { return baseline; }
    public void setBaseline(BidExecutionBaseline baseline) { this.baseline = baseline; }
    public DeviationType getDeviationType() { return deviationType; }
    public void setDeviationType(DeviationType deviationType) { this.deviationType = deviationType; }
    public String getPromisedValue() { return promisedValue; }
    public void setPromisedValue(String promisedValue) { this.promisedValue = promisedValue; }
    public String getActualValue() { return actualValue; }
    public void setActualValue(String actualValue) { this.actualValue = actualValue; }
    public BigDecimal getVariancePct() { return variancePct; }
    public void setVariancePct(BigDecimal variancePct) { this.variancePct = variancePct; }
    public DeviationSeverity getSeverity() { return severity; }
    public void setSeverity(DeviationSeverity severity) { this.severity = severity; }
    public String getEvidenceReference() { return evidenceReference; }
    public void setEvidenceReference(String evidenceReference) { this.evidenceReference = evidenceReference; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getReviewStatus() { return reviewStatus; }
    public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    public String getPmInvestigationNotes() { return pmInvestigationNotes; }
    public void setPmInvestigationNotes(String pmInvestigationNotes) { this.pmInvestigationNotes = pmInvestigationNotes; }
    public User getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(User reviewedBy) { this.reviewedBy = reviewedBy; }
    public Instant getRecordedAt() { return recordedAt; }
    public void setRecordedAt(Instant recordedAt) { this.recordedAt = recordedAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
