package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.util.UUID;

@Entity
@Table(name = "tender_eligibility_criteria")
public class TenderEligibilityCriterion {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @Column(name = "criterion_name", length = 200, nullable = false)
    private String criterionName;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "criterion_type", length = 60, nullable = false)
    private String criterionType;

    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Column(name = "validation_rule", length = 120, nullable = false)
    private String validationRule;

    @Column(name = "minimum_requirement")
    private String minimumRequirement;

    public TenderEligibilityCriterion() {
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
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getCriterionType() { return criterionType; }
    public void setCriterionType(String criterionType) { this.criterionType = criterionType; }
    public boolean isMandatory() { return mandatory; }
    public void setMandatory(boolean mandatory) { this.mandatory = mandatory; }
    public String getValidationRule() { return validationRule; }
    public void setValidationRule(String validationRule) { this.validationRule = validationRule; }
    public String getMinimumRequirement() { return minimumRequirement; }
    public void setMinimumRequirement(String minimumRequirement) { this.minimumRequirement = minimumRequirement; }
}
