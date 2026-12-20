package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "bid_criterion_scores")
public class BidCriterionScore {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "evaluation_id", nullable = false)
    private BidEvaluation evaluation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "criterion_id", nullable = false)
    private TenderEvaluationCriterion criterion;

    @Column(name = "calculated_score", precision = 6, scale = 2, nullable = false)
    private BigDecimal calculatedScore;

    @Column(name = "evaluator_score", precision = 6, scale = 2, nullable = false)
    private BigDecimal evaluatorScore;

    @Column(name = "weighted_score", precision = 6, scale = 2, nullable = false)
    private BigDecimal weightedScore;

    @Column(name = "explanation", columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "evidence_reference", columnDefinition = "TEXT")
    private String evidenceReference;

    @Column(name = "missing_evidence", columnDefinition = "TEXT")
    private String missingEvidence;

    public BidCriterionScore() {
        this.id = UUID.randomUUID().toString();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public BidEvaluation getEvaluation() { return evaluation; }
    public void setEvaluation(BidEvaluation evaluation) { this.evaluation = evaluation; }
    public TenderEvaluationCriterion getCriterion() { return criterion; }
    public void setCriterion(TenderEvaluationCriterion criterion) { this.criterion = criterion; }
    public BigDecimal getCalculatedScore() { return calculatedScore; }
    public void setCalculatedScore(BigDecimal calculatedScore) { this.calculatedScore = calculatedScore; }
    public BigDecimal getEvaluatorScore() { return evaluatorScore; }
    public void setEvaluatorScore(BigDecimal evaluatorScore) { this.evaluatorScore = evaluatorScore; }
    public BigDecimal getWeightedScore() { return weightedScore; }
    public void setWeightedScore(BigDecimal weightedScore) { this.weightedScore = weightedScore; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
    public String getEvidenceReference() { return evidenceReference; }
    public void setEvidenceReference(String evidenceReference) { this.evidenceReference = evidenceReference; }
    public String getMissingEvidence() { return missingEvidence; }
    public void setMissingEvidence(String missingEvidence) { this.missingEvidence = missingEvidence; }
}
