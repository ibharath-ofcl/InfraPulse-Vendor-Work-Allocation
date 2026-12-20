package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.smartbid.enums.ValidationCategory;
import com.infrapulse.modules.smartbid.enums.ValidationResultStatus;
import com.infrapulse.modules.smartbid.enums.ValidationSeverity;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "bid_validation_results")
public class BidValidationResult {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "validation_code", length = 64, nullable = false)
    private String validationCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bid_id", nullable = false)
    private ContractorBid bid;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 40, nullable = false)
    private ValidationCategory category;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", length = 30, nullable = false)
    private ValidationSeverity severity;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 30, nullable = false)
    private ValidationResultStatus status;

    @Column(name = "rule_name", nullable = false)
    private String ruleName;

    @Column(name = "explanation", columnDefinition = "TEXT", nullable = false)
    private String explanation;

    @Column(name = "evidence_reference", columnDefinition = "TEXT")
    private String evidenceReference;

    @Column(name = "recommended_action", columnDefinition = "TEXT")
    private String recommendedAction;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public BidValidationResult() {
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
    public String getValidationCode() { return validationCode; }
    public void setValidationCode(String validationCode) { this.validationCode = validationCode; }
    public ContractorBid getBid() { return bid; }
    public void setBid(ContractorBid bid) { this.bid = bid; }
    public ValidationCategory getCategory() { return category; }
    public void setCategory(ValidationCategory category) { this.category = category; }
    public ValidationSeverity getSeverity() { return severity; }
    public void setSeverity(ValidationSeverity severity) { this.severity = severity; }
    public ValidationResultStatus getStatus() { return status; }
    public void setStatus(ValidationResultStatus status) { this.status = status; }
    public String getRuleName() { return ruleName; }
    public void setRuleName(String ruleName) { this.ruleName = ruleName; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getEvidenceReference() { return evidenceReference; }
    public void setEvidenceReference(String evidenceReference) { this.evidenceReference = evidenceReference; }
    public String getRecommendedAction() { return recommendedAction; }
    public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
