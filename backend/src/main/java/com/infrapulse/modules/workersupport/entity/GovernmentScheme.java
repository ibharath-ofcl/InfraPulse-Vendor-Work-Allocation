package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.workersupport.enums.GovernmentLevel;
import com.infrapulse.modules.workersupport.enums.SchemeApplicationMode;
import com.infrapulse.modules.workersupport.enums.SchemeCategory;
import com.infrapulse.modules.workersupport.enums.SchemeStatus;
import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "government_schemes")
public class GovernmentScheme {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "scheme_code", length = 64, nullable = false, unique = true)
    private String schemeCode;

    @Column(name = "scheme_name", length = 255, nullable = false)
    private String schemeName;

    @Enumerated(EnumType.STRING)
    @Column(name = "government_level", length = 24, nullable = false)
    private GovernmentLevel governmentLevel;

    @Column(name = "state_code", length = 24)
    private String stateCode;

    @Column(name = "state_name", length = 120)
    private String stateName;

    @Column(name = "department_name", length = 255, nullable = false)
    private String departmentName;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 48, nullable = false)
    private SchemeCategory category;

    @Column(name = "short_summary", columnDefinition = "TEXT", nullable = false)
    private String shortSummary;

    @Column(name = "benefits_summary", columnDefinition = "TEXT", nullable = false)
    private String benefitsSummary;

    @Column(name = "financial_assistance_summary", columnDefinition = "TEXT")
    private String financialAssistanceSummary;

    @Column(name = "eligibility_summary", columnDefinition = "TEXT", nullable = false)
    private String eligibilitySummary;

    @Column(name = "required_documents_json", columnDefinition = "TEXT")
    private String requiredDocumentsJson;

    @Column(name = "application_steps_json", columnDefinition = "TEXT")
    private String applicationStepsJson;

    @Column(name = "official_website_url", length = 500, nullable = false)
    private String officialWebsiteUrl;

    @Column(name = "official_application_url", length = 500)
    private String officialApplicationUrl;

    @Column(name = "helpline_number", length = 120)
    private String helplineNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "application_mode", length = 32, nullable = false)
    private SchemeApplicationMode applicationMode = SchemeApplicationMode.ONLINE_PORTAL;

    @Enumerated(EnumType.STRING)
    @Column(name = "scheme_status", length = 32, nullable = false)
    private SchemeStatus schemeStatus = SchemeStatus.ACTIVE;

    @Column(name = "valid_from")
    private LocalDate validFrom;

    @Column(name = "valid_until")
    private LocalDate validUntil;

    @Column(name = "source_reference", length = 500, nullable = false)
    private String sourceReference;

    @Column(name = "last_verified_at")
    private Instant lastVerifiedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "verified_by_user_id")
    private User verifiedBy;

    @Column(name = "current_version", nullable = false)
    private int currentVersion = 1;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public GovernmentScheme() {
        this.id = UUID.randomUUID().toString();
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        if (this.updatedAt == null) this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getSchemeCode() { return schemeCode; }
    public void setSchemeCode(String schemeCode) { this.schemeCode = schemeCode; }

    public String getSchemeName() { return schemeName; }
    public void setSchemeName(String schemeName) { this.schemeName = schemeName; }

    public GovernmentLevel getGovernmentLevel() { return governmentLevel; }
    public void setGovernmentLevel(GovernmentLevel governmentLevel) { this.governmentLevel = governmentLevel; }

    public String getStateCode() { return stateCode; }
    public void setStateCode(String stateCode) { this.stateCode = stateCode; }

    public String getStateName() { return stateName; }
    public void setStateName(String stateName) { this.stateName = stateName; }

    public String getDepartmentName() { return departmentName; }
    public void setDepartmentName(String departmentName) { this.departmentName = departmentName; }

    public SchemeCategory getCategory() { return category; }
    public void setCategory(SchemeCategory category) { this.category = category; }

    public String getShortSummary() { return shortSummary; }
    public void setShortSummary(String shortSummary) { this.shortSummary = shortSummary; }

    public String getBenefitsSummary() { return benefitsSummary; }
    public void setBenefitsSummary(String benefitsSummary) { this.benefitsSummary = benefitsSummary; }

    public String getFinancialAssistanceSummary() { return financialAssistanceSummary; }
    public void setFinancialAssistanceSummary(String financialAssistanceSummary) { this.financialAssistanceSummary = financialAssistanceSummary; }

    public String getEligibilitySummary() { return eligibilitySummary; }
    public void setEligibilitySummary(String eligibilitySummary) { this.eligibilitySummary = eligibilitySummary; }

    public String getRequiredDocumentsJson() { return requiredDocumentsJson; }
    public void setRequiredDocumentsJson(String requiredDocumentsJson) { this.requiredDocumentsJson = requiredDocumentsJson; }

    public String getApplicationStepsJson() { return applicationStepsJson; }
    public void setApplicationStepsJson(String applicationStepsJson) { this.applicationStepsJson = applicationStepsJson; }

    public String getOfficialWebsiteUrl() { return officialWebsiteUrl; }
    public void setOfficialWebsiteUrl(String officialWebsiteUrl) { this.officialWebsiteUrl = officialWebsiteUrl; }

    public String getOfficialApplicationUrl() { return officialApplicationUrl; }
    public void setOfficialApplicationUrl(String officialApplicationUrl) { this.officialApplicationUrl = officialApplicationUrl; }

    public String getHelplineNumber() { return helplineNumber; }
    public void setHelplineNumber(String helplineNumber) { this.helplineNumber = helplineNumber; }

    public SchemeApplicationMode getApplicationMode() { return applicationMode; }
    public void setApplicationMode(SchemeApplicationMode applicationMode) { this.applicationMode = applicationMode; }

    public SchemeStatus getSchemeStatus() { return schemeStatus; }
    public void setSchemeStatus(SchemeStatus schemeStatus) { this.schemeStatus = schemeStatus; }

    public LocalDate getValidFrom() { return validFrom; }
    public void setValidFrom(LocalDate validFrom) { this.validFrom = validFrom; }

    public LocalDate getValidUntil() { return validUntil; }
    public void setValidUntil(LocalDate validUntil) { this.validUntil = validUntil; }

    public String getSourceReference() { return sourceReference; }
    public void setSourceReference(String sourceReference) { this.sourceReference = sourceReference; }

    public Instant getLastVerifiedAt() { return lastVerifiedAt; }
    public void setLastVerifiedAt(Instant lastVerifiedAt) { this.lastVerifiedAt = lastVerifiedAt; }

    public User getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(User verifiedBy) { this.verifiedBy = verifiedBy; }

    public int getCurrentVersion() { return currentVersion; }
    public void setCurrentVersion(int currentVersion) { this.currentVersion = currentVersion; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
