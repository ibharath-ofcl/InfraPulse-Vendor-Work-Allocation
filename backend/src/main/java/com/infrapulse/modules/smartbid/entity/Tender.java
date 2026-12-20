package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.smartbid.enums.EvaluationPolicyType;
import com.infrapulse.modules.smartbid.enums.InfrastructureCategory;
import com.infrapulse.modules.smartbid.enums.TenderStatus;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "tenders")
public class Tender {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "tender_number", length = 64, nullable = false, unique = true)
    private String tenderNumber;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "project_name", nullable = false)
    private String projectName;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id")
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "authority_id")
    private User authority;

    @Column(name = "department_name", nullable = false)
    private String departmentName;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 64, nullable = false)
    private InfrastructureCategory category;

    @Column(name = "location", nullable = false)
    private String location;

    @Column(name = "state", length = 100, nullable = false)
    private String state;

    @Column(name = "district", length = 100, nullable = false)
    private String district;

    @Column(name = "pin_code", length = 20, nullable = false)
    private String pinCode;

    @Column(name = "work_zone_summary")
    private String workZoneSummary;

    @Column(name = "latitude", precision = 10, scale = 7)
    private BigDecimal latitude;

    @Column(name = "longitude", precision = 10, scale = 7)
    private BigDecimal longitude;

    @Column(name = "project_geometry_reference", columnDefinition = "TEXT")
    private String projectGeometryReference;

    @Column(name = "estimated_budget", precision = 18, scale = 2, nullable = false)
    private BigDecimal estimatedBudget = BigDecimal.ZERO;

    @Column(name = "budget_public", nullable = false)
    private boolean budgetPublic = true;

    @Column(name = "currency", length = 10, nullable = false)
    private String currency = "INR";

    @Column(name = "expected_duration_days", nullable = false)
    private Integer expectedDurationDays = 90;

    @Column(name = "publication_date")
    private Instant publicationDate;

    @Column(name = "bid_opening_date")
    private Instant bidOpeningDate;

    @Column(name = "submission_deadline", nullable = false)
    private Instant submissionDeadline;

    @Column(name = "technical_opening_date")
    private Instant technicalOpeningDate;

    @Column(name = "financial_opening_date")
    private Instant financialOpeningDate;

    @Column(name = "expected_award_date")
    private LocalDate expectedAwardDate;

    @Column(name = "project_start_date")
    private LocalDate projectStartDate;

    @Column(name = "scope_of_work", columnDefinition = "TEXT")
    private String scopeOfWork;

    @Column(name = "engineering_specifications", columnDefinition = "TEXT")
    private String engineeringSpecifications;

    @Column(name = "technical_requirements", columnDefinition = "TEXT")
    private String technicalRequirements;

    @Column(name = "quality_standards", columnDefinition = "TEXT")
    private String qualityStandards;

    @Column(name = "material_specifications", columnDefinition = "TEXT")
    private String materialSpecifications;

    @Column(name = "work_zone_requirements", columnDefinition = "TEXT")
    private String workZoneRequirements;

    @Column(name = "safety_requirements", columnDefinition = "TEXT")
    private String safetyRequirements;

    @Column(name = "environmental_requirements", columnDefinition = "TEXT")
    private String environmentalRequirements;

    @Column(name = "inspection_requirements", columnDefinition = "TEXT")
    private String inspectionRequirements;

    @Column(name = "completion_conditions", columnDefinition = "TEXT")
    private String completionConditions;

    @Column(name = "required_certifications", columnDefinition = "TEXT")
    private String requiredCertifications;

    @Enumerated(EnumType.STRING)
    @Column(name = "evaluation_policy_type", length = 40, nullable = false)
    private EvaluationPolicyType evaluationPolicyType = EvaluationPolicyType.QCBS;

    @Column(name = "min_technical_qualifying_score", precision = 6, scale = 2, nullable = false)
    private BigDecimal minTechnicalQualifyingScore = new BigDecimal("60.00");

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 40, nullable = false)
    private TenderStatus status = TenderStatus.DRAFT;

    @Column(name = "published_version", nullable = false)
    private Integer publishedVersion = 0;

    @Column(name = "boq_locked", nullable = false)
    private boolean boqLocked = false;

    @Column(name = "financial_envelope_opened", nullable = false)
    private boolean financialEnvelopeOpened = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "financial_opened_by")
    private User financialOpenedBy;

    @Column(name = "financial_opened_at")
    private Instant financialOpenedAt;

    @Column(name = "publication_snapshot_json", columnDefinition = "TEXT")
    private String publicationSnapshotJson;

    @Column(name = "publication_snapshot_hash", length = 64)
    private String publicationSnapshotHash;

    @Column(name = "is_demo", nullable = false)
    private boolean demo = false;

    @Column(name = "status_reason", columnDefinition = "TEXT")
    private String statusReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "published_by")
    private User publishedBy;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Tender() {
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
    public String getTenderNumber() { return tenderNumber; }
    public void setTenderNumber(String tenderNumber) { this.tenderNumber = tenderNumber; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getProjectName() { return projectName; }
    public void setProjectName(String projectName) { this.projectName = projectName; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public User getAuthority() { return authority; }
    public void setAuthority(User authority) { this.authority = authority; }
    public String getDepartmentName() { return departmentName; }
    public void setDepartmentName(String departmentName) { this.departmentName = departmentName; }
    public InfrastructureCategory getCategory() { return category; }
    public void setCategory(InfrastructureCategory category) { this.category = category; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getState() { return state; }
    public void setState(String state) { this.state = state; }
    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }
    public String getPinCode() { return pinCode; }
    public void setPinCode(String pinCode) { this.pinCode = pinCode; }
    public String getWorkZoneSummary() { return workZoneSummary; }
    public void setWorkZoneSummary(String workZoneSummary) { this.workZoneSummary = workZoneSummary; }
    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }
    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }
    public String getProjectGeometryReference() { return projectGeometryReference; }
    public void setProjectGeometryReference(String projectGeometryReference) { this.projectGeometryReference = projectGeometryReference; }
    public BigDecimal getEstimatedBudget() { return estimatedBudget; }
    public void setEstimatedBudget(BigDecimal estimatedBudget) { this.estimatedBudget = estimatedBudget; }
    public boolean isBudgetPublic() { return budgetPublic; }
    public void setBudgetPublic(boolean budgetPublic) { this.budgetPublic = budgetPublic; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public Integer getExpectedDurationDays() { return expectedDurationDays; }
    public void setExpectedDurationDays(Integer expectedDurationDays) { this.expectedDurationDays = expectedDurationDays; }
    public Instant getPublicationDate() { return publicationDate; }
    public void setPublicationDate(Instant publicationDate) { this.publicationDate = publicationDate; }
    public Instant getBidOpeningDate() { return bidOpeningDate; }
    public void setBidOpeningDate(Instant bidOpeningDate) { this.bidOpeningDate = bidOpeningDate; }
    public Instant getSubmissionDeadline() { return submissionDeadline; }
    public void setSubmissionDeadline(Instant submissionDeadline) { this.submissionDeadline = submissionDeadline; }
    public Instant getTechnicalOpeningDate() { return technicalOpeningDate; }
    public void setTechnicalOpeningDate(Instant technicalOpeningDate) { this.technicalOpeningDate = technicalOpeningDate; }
    public Instant getFinancialOpeningDate() { return financialOpeningDate; }
    public void setFinancialOpeningDate(Instant financialOpeningDate) { this.financialOpeningDate = financialOpeningDate; }
    public LocalDate getExpectedAwardDate() { return expectedAwardDate; }
    public void setExpectedAwardDate(LocalDate expectedAwardDate) { this.expectedAwardDate = expectedAwardDate; }
    public LocalDate getProjectStartDate() { return projectStartDate; }
    public void setProjectStartDate(LocalDate projectStartDate) { this.projectStartDate = projectStartDate; }
    public String getScopeOfWork() { return scopeOfWork; }
    public void setScopeOfWork(String scopeOfWork) { this.scopeOfWork = scopeOfWork; }
    public String getEngineeringSpecifications() { return engineeringSpecifications; }
    public void setEngineeringSpecifications(String engineeringSpecifications) { this.engineeringSpecifications = engineeringSpecifications; }
    public String getTechnicalRequirements() { return technicalRequirements; }
    public void setTechnicalRequirements(String technicalRequirements) { this.technicalRequirements = technicalRequirements; }
    public String getQualityStandards() { return qualityStandards; }
    public void setQualityStandards(String qualityStandards) { this.qualityStandards = qualityStandards; }
    public String getMaterialSpecifications() { return materialSpecifications; }
    public void setMaterialSpecifications(String materialSpecifications) { this.materialSpecifications = materialSpecifications; }
    public String getWorkZoneRequirements() { return workZoneRequirements; }
    public void setWorkZoneRequirements(String workZoneRequirements) { this.workZoneRequirements = workZoneRequirements; }
    public String getSafetyRequirements() { return safetyRequirements; }
    public void setSafetyRequirements(String safetyRequirements) { this.safetyRequirements = safetyRequirements; }
    public String getEnvironmentalRequirements() { return environmentalRequirements; }
    public void setEnvironmentalRequirements(String environmentalRequirements) { this.environmentalRequirements = environmentalRequirements; }
    public String getInspectionRequirements() { return inspectionRequirements; }
    public void setInspectionRequirements(String inspectionRequirements) { this.inspectionRequirements = inspectionRequirements; }
    public String getCompletionConditions() { return completionConditions; }
    public void setCompletionConditions(String completionConditions) { this.completionConditions = completionConditions; }
    public String getRequiredCertifications() { return requiredCertifications; }
    public void setRequiredCertifications(String requiredCertifications) { this.requiredCertifications = requiredCertifications; }
    public EvaluationPolicyType getEvaluationPolicyType() { return evaluationPolicyType; }
    public void setEvaluationPolicyType(EvaluationPolicyType evaluationPolicyType) { this.evaluationPolicyType = evaluationPolicyType; }
    public BigDecimal getMinTechnicalQualifyingScore() { return minTechnicalQualifyingScore; }
    public void setMinTechnicalQualifyingScore(BigDecimal minTechnicalQualifyingScore) { this.minTechnicalQualifyingScore = minTechnicalQualifyingScore; }
    public TenderStatus getStatus() { return status; }
    public void setStatus(TenderStatus status) { this.status = status; }
    public Integer getPublishedVersion() { return publishedVersion; }
    public void setPublishedVersion(Integer publishedVersion) { this.publishedVersion = publishedVersion; }
    public boolean isBoqLocked() { return boqLocked; }
    public void setBoqLocked(boolean boqLocked) { this.boqLocked = boqLocked; }
    public boolean isFinancialEnvelopeOpened() { return financialEnvelopeOpened; }
    public void setFinancialEnvelopeOpened(boolean financialEnvelopeOpened) { this.financialEnvelopeOpened = financialEnvelopeOpened; }
    public User getFinancialOpenedBy() { return financialOpenedBy; }
    public void setFinancialOpenedBy(User financialOpenedBy) { this.financialOpenedBy = financialOpenedBy; }
    public Instant getFinancialOpenedAt() { return financialOpenedAt; }
    public void setFinancialOpenedAt(Instant financialOpenedAt) { this.financialOpenedAt = financialOpenedAt; }
    public String getPublicationSnapshotJson() { return publicationSnapshotJson; }
    public void setPublicationSnapshotJson(String publicationSnapshotJson) { this.publicationSnapshotJson = publicationSnapshotJson; }
    public String getPublicationSnapshotHash() { return publicationSnapshotHash; }
    public void setPublicationSnapshotHash(String publicationSnapshotHash) { this.publicationSnapshotHash = publicationSnapshotHash; }
    public boolean isDemo() { return demo; }
    public void setDemo(boolean demo) { this.demo = demo; }
    public String getStatusReason() { return statusReason; }
    public void setStatusReason(String statusReason) { this.statusReason = statusReason; }
    public User getCreatedBy() { return createdBy; }
    public void setCreatedBy(User createdBy) { this.createdBy = createdBy; }
    public User getPublishedBy() { return publishedBy; }
    public void setPublishedBy(User publishedBy) { this.publishedBy = publishedBy; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
