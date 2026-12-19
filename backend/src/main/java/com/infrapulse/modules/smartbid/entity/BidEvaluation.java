package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.smartbid.enums.EnvelopeType;
import com.infrapulse.modules.smartbid.enums.EvaluationDecision;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "bid_evaluations")
public class BidEvaluation {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bid_id", nullable = false)
    private ContractorBid bid;

    @Enumerated(EnumType.STRING)
    @Column(name = "evaluation_stage", length = 30, nullable = false)
    private EnvelopeType evaluationStage;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "evaluator_id", nullable = false)
    private User evaluator;

    @Column(name = "total_score", precision = 6, scale = 2, nullable = false)
    private BigDecimal totalScore = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "decision", length = 40, nullable = false)
    private EvaluationDecision decision;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "override_applied", nullable = false)
    private boolean overrideApplied = false;

    @Column(name = "override_reason", columnDefinition = "TEXT")
    private String overrideReason;

    @Column(name = "evaluated_at", nullable = false, updatable = false)
    private Instant evaluatedAt;

    public BidEvaluation() {
        this.id = UUID.randomUUID().toString();
        this.evaluatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (evaluatedAt == null) evaluatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public ContractorBid getBid() { return bid; }
    public void setBid(ContractorBid bid) { this.bid = bid; }
    public EnvelopeType getEvaluationStage() { return evaluationStage; }
    public void setEvaluationStage(EnvelopeType evaluationStage) { this.evaluationStage = evaluationStage; }
    public User getEvaluator() { return evaluator; }
    public void setEvaluator(User evaluator) { this.evaluator = evaluator; }
    public BigDecimal getTotalScore() { return totalScore; }
    public void setTotalScore(BigDecimal totalScore) { this.totalScore = totalScore; }
    public EvaluationDecision getDecision() { return decision; }
    public void setDecision(EvaluationDecision decision) { this.decision = decision; }
    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }
    public boolean isOverrideApplied() { return overrideApplied; }
    public void setOverrideApplied(boolean overrideApplied) { this.overrideApplied = overrideApplied; }
    public String getOverrideReason() { return overrideReason; }
    public void setOverrideReason(String overrideReason) { this.overrideReason = overrideReason; }
    public Instant getEvaluatedAt() { return evaluatedAt; }
    public void setEvaluatedAt(Instant evaluatedAt) { this.evaluatedAt = evaluatedAt; }
}
