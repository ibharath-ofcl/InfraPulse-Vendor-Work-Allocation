package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.workersupport.enums.TranslationStatus;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "government_scheme_translations",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_scheme_translation_lang", columnNames = {"scheme_id", "language_code"})
    }
)
public class GovernmentSchemeTranslation {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "scheme_id", nullable = false)
    private GovernmentScheme scheme;

    @Column(name = "language_code", length = 16, nullable = false)
    private String languageCode;

    @Column(name = "localized_name", length = 255, nullable = false)
    private String localizedName;

    @Column(name = "localized_summary", columnDefinition = "TEXT", nullable = false)
    private String localizedSummary;

    @Column(name = "localized_benefits", columnDefinition = "TEXT", nullable = false)
    private String localizedBenefits;

    @Column(name = "localized_eligibility", columnDefinition = "TEXT", nullable = false)
    private String localizedEligibility;

    @Column(name = "localized_documents_json", columnDefinition = "TEXT")
    private String localizedDocumentsJson;

    @Column(name = "localized_steps_json", columnDefinition = "TEXT")
    private String localizedStepsJson;

    @Enumerated(EnumType.STRING)
    @Column(name = "translation_status", length = 24, nullable = false)
    private TranslationStatus translationStatus = TranslationStatus.VERIFIED;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public GovernmentSchemeTranslation() {
        this.id = UUID.randomUUID().toString();
        this.updatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.updatedAt == null) this.updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public GovernmentScheme getScheme() { return scheme; }
    public void setScheme(GovernmentScheme scheme) { this.scheme = scheme; }

    public String getLanguageCode() { return languageCode; }
    public void setLanguageCode(String languageCode) { this.languageCode = languageCode; }

    public String getLocalizedName() { return localizedName; }
    public void setLocalizedName(String localizedName) { this.localizedName = localizedName; }

    public String getLocalizedSummary() { return localizedSummary; }
    public void setLocalizedSummary(String localizedSummary) { this.localizedSummary = localizedSummary; }

    public String getLocalizedBenefits() { return localizedBenefits; }
    public void setLocalizedBenefits(String localizedBenefits) { this.localizedBenefits = localizedBenefits; }

    public String getLocalizedEligibility() { return localizedEligibility; }
    public void setLocalizedEligibility(String localizedEligibility) { this.localizedEligibility = localizedEligibility; }

    public String getLocalizedDocumentsJson() { return localizedDocumentsJson; }
    public void setLocalizedDocumentsJson(String localizedDocumentsJson) { this.localizedDocumentsJson = localizedDocumentsJson; }

    public String getLocalizedStepsJson() { return localizedStepsJson; }
    public void setLocalizedStepsJson(String localizedStepsJson) { this.localizedStepsJson = localizedStepsJson; }

    public TranslationStatus getTranslationStatus() { return translationStatus; }
    public void setTranslationStatus(TranslationStatus translationStatus) { this.translationStatus = translationStatus; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
