package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "bid_technical_proposals")
public class BidTechnicalProposal {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bid_id", nullable = false, unique = true)
    private ContractorBid bid;

    @Column(name = "representative_name")
    private String representativeName;

    @Column(name = "representative_contact", length = 100)
    private String representativeContact;

    @Column(name = "methodology", columnDefinition = "TEXT")
    private String methodology;

    @Column(name = "work_breakdown", columnDefinition = "TEXT")
    private String workBreakdown;

    @Column(name = "execution_plan", columnDefinition = "TEXT")
    private String executionPlan;

    @Column(name = "quality_plan", columnDefinition = "TEXT")
    private String qualityPlan;

    @Column(name = "safety_plan", columnDefinition = "TEXT")
    private String safetyPlan;

    @Column(name = "environmental_plan", columnDefinition = "TEXT")
    private String environmentalPlan;

    @Column(name = "relevant_experience_years", nullable = false)
    private Integer relevantExperienceYears = 0;

    @Column(name = "similar_projects_count", nullable = false)
    private Integer similarProjectsCount = 0;

    @Column(name = "similar_projects_summary", columnDefinition = "TEXT")
    private String similarProjectsSummary;

    @Column(name = "certifications_summary", columnDefinition = "TEXT")
    private String certificationsSummary;

    @Column(name = "proposed_duration_days", nullable = false)
    private Integer proposedDurationDays = 90;

    @Column(name = "proposed_start_date")
    private LocalDate proposedStartDate;

    @Column(name = "proposed_end_date")
    private LocalDate proposedEndDate;

    @Column(name = "milestones_json", columnDefinition = "TEXT")
    private String milestonesJson;

    @Column(name = "phases_json", columnDefinition = "TEXT")
    private String phasesJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public BidTechnicalProposal() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = Instant.now();
        updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public ContractorBid getBid() { return bid; }
    public void setBid(ContractorBid bid) { this.bid = bid; }
    public String getRepresentativeName() { return representativeName; }
    public void setRepresentativeName(String representativeName) { this.representativeName = representativeName; }
    public String getRepresentativeContact() { return representativeContact; }
    public void setRepresentativeContact(String representativeContact) { this.representativeContact = representativeContact; }
    public String getMethodology() { return methodology; }
    public void setMethodology(String methodology) { this.methodology = methodology; }
    public String getWorkBreakdown() { return workBreakdown; }
    public void setWorkBreakdown(String workBreakdown) { this.workBreakdown = workBreakdown; }
    public String getExecutionPlan() { return executionPlan; }
    public void setExecutionPlan(String executionPlan) { this.executionPlan = executionPlan; }
    public String getQualityPlan() { return qualityPlan; }
    public void setQualityPlan(String qualityPlan) { this.qualityPlan = qualityPlan; }
    public String getSafetyPlan() { return safetyPlan; }
    public void setSafetyPlan(String safetyPlan) { this.safetyPlan = safetyPlan; }
    public String getEnvironmentalPlan() { return environmentalPlan; }
    public void setEnvironmentalPlan(String environmentalPlan) { this.environmentalPlan = environmentalPlan; }
    public Integer getRelevantExperienceYears() { return relevantExperienceYears; }
    public void setRelevantExperienceYears(Integer relevantExperienceYears) { this.relevantExperienceYears = relevantExperienceYears; }
    public Integer getSimilarProjectsCount() { return similarProjectsCount; }
    public void setSimilarProjectsCount(Integer similarProjectsCount) { this.similarProjectsCount = similarProjectsCount; }
    public String getSimilarProjectsSummary() { return similarProjectsSummary; }
    public void setSimilarProjectsSummary(String similarProjectsSummary) { this.similarProjectsSummary = similarProjectsSummary; }
    public String getCertificationsSummary() { return certificationsSummary; }
    public void setCertificationsSummary(String certificationsSummary) { this.certificationsSummary = certificationsSummary; }
    public Integer getProposedDurationDays() { return proposedDurationDays; }
    public void setProposedDurationDays(Integer proposedDurationDays) { this.proposedDurationDays = proposedDurationDays; }
    public LocalDate getProposedStartDate() { return proposedStartDate; }
    public void setProposedStartDate(LocalDate proposedStartDate) { this.proposedStartDate = proposedStartDate; }
    public LocalDate getProposedEndDate() { return proposedEndDate; }
    public void setProposedEndDate(LocalDate proposedEndDate) { this.proposedEndDate = proposedEndDate; }
    public String getMilestonesJson() { return milestonesJson; }
    public void setMilestonesJson(String milestonesJson) { this.milestonesJson = milestonesJson; }
    public String getPhasesJson() { return phasesJson; }
    public void setPhasesJson(String phasesJson) { this.phasesJson = phasesJson; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
