package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "tender_evaluation_criteria")
public class TenderEvaluationCriterion {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @Column(name = "criterion_name", length = 200, nullable = false)
    private String criterionName;

    @Column(name = "criterion_category", length = 60, nullable = false)
    private String criterionCategory;

    @Column(name = "weight", precision = 6, scale = 2, nullable = false)
    private BigDecimal weight;

    @Column(name = "scoring_method", length = 60, nullable = false)
    private String scoringMethod;

    @Column(name = "minimum_score", precision = 6, scale = 2, nullable = false)
    private BigDecimal minimumScore = BigDecimal.ZERO;

    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = false;

    @Column(name = "required_evidence", columnDefinition = "TEXT")
    private String requiredEvidence;

    @Column(name = "criteria_version", nullable = false)
    private Integer criteriaVersion = 1;

    public TenderEvaluationCriterion() {
        this.id = UUID.randomUUID().toString();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Tender getTender() { return tender; }
    public void setTender(Tender tender) { this.tender = tender; }
    public String getCriterionName() { return criterionName; }
    public void setCriterionName(String criterionName) { this.criterionName = criterionName; }
    public String getCriterionCategory() { return criterionCategory; }
    public void setCriterionCategory(String criterionCategory) { this.criterionCategory = criterionCategory; }
    public BigDecimal getWeight() { return weight; }
    public void setWeight(BigDecimal weight) { this.weight = weight; }
    public String getScoringMethod() { return scoringMethod; }
    public void setScoringMethod(String scoringMethod) { this.scoringMethod = scoringMethod; }
    public BigDecimal getMinimumScore() { return minimumScore; }
    public void setMinimumScore(BigDecimal minimumScore) { this.minimumScore = minimumScore; }
    public boolean isMandatory() { return mandatory; }
    public void setMandatory(boolean mandatory) { this.mandatory = mandatory; }
    public String getRequiredEvidence() { return requiredEvidence; }
    public void setRequiredEvidence(String requiredEvidence) { this.requiredEvidence = requiredEvidence; }
    public Integer getCriteriaVersion() { return criteriaVersion; }
    public void setCriteriaVersion(Integer criteriaVersion) { this.criteriaVersion = criteriaVersion; }
}
