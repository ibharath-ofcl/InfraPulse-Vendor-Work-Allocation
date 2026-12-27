package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workersupport.enums.HousingSituation;
import com.infrapulse.modules.workzone.entity.WorkZone;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_support_profiles")
public class WorkerSupportProfile {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false, unique = true)
    private Worker worker;

    @Column(name = "preferred_language", length = 16, nullable = false)
    private String preferredLanguage = "en";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "preferred_project_id")
    private Project preferredProject;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "preferred_work_zone_id")
    private WorkZone preferredWorkZone;

    @Column(name = "home_state", length = 120)
    private String homeState;

    @Column(name = "current_state", length = 120)
    private String currentState;

    @Column(name = "marital_status", length = 32)
    private String maritalStatus;

    @Column(name = "dependents_count")
    private Integer dependentsCount;

    @Column(name = "has_school_going_children")
    private Boolean hasSchoolGoingChildren;

    @Enumerated(EnumType.STRING)
    @Column(name = "housing_situation", length = 40, nullable = false)
    private HousingSituation housingSituation = HousingSituation.UNDISCLOSED;

    @Column(name = "ration_card_status", length = 48)
    private String rationCardStatus;

    @Column(name = "eshram_registered")
    private Boolean eshramRegistered;

    @Column(name = "tnuwwb_registered")
    private Boolean tnuwwbRegistered;

    @Column(name = "bocw_registered")
    private Boolean bocwRegistered;

    @Column(name = "bank_account_active")
    private Boolean bankAccountActive;

    @Column(name = "aadhaar_seeded")
    private Boolean aadhaarSeeded;

    @Column(name = "disability_support_needed")
    private Boolean disabilitySupportNeeded;

    @Column(name = "annual_income_band", length = 64)
    private String annualIncomeBand;

    @Column(name = "profile_consent_granted", nullable = false)
    private boolean profileConsentGranted = false;

    @Column(name = "consent_version", length = 48)
    private String consentVersion;

    @Column(name = "consented_at")
    private Instant consentedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public WorkerSupportProfile() {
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

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public String getPreferredLanguage() { return preferredLanguage; }
    public void setPreferredLanguage(String preferredLanguage) { this.preferredLanguage = preferredLanguage; }

    public Project getPreferredProject() { return preferredProject; }
    public void setPreferredProject(Project preferredProject) { this.preferredProject = preferredProject; }

    public WorkZone getPreferredWorkZone() { return preferredWorkZone; }
    public void setPreferredWorkZone(WorkZone preferredWorkZone) { this.preferredWorkZone = preferredWorkZone; }

    public String getHomeState() { return homeState; }
    public void setHomeState(String homeState) { this.homeState = homeState; }

    public String getCurrentState() { return currentState; }
    public void setCurrentState(String currentState) { this.currentState = currentState; }

    public String getMaritalStatus() { return maritalStatus; }
    public void setMaritalStatus(String maritalStatus) { this.maritalStatus = maritalStatus; }

    public Integer getDependentsCount() { return dependentsCount; }
    public void setDependentsCount(Integer dependentsCount) { this.dependentsCount = dependentsCount; }

    public Boolean getHasSchoolGoingChildren() { return hasSchoolGoingChildren; }
    public void setHasSchoolGoingChildren(Boolean hasSchoolGoingChildren) { this.hasSchoolGoingChildren = hasSchoolGoingChildren; }

    public HousingSituation getHousingSituation() { return housingSituation; }
    public void setHousingSituation(HousingSituation housingSituation) { this.housingSituation = housingSituation; }

    public String getRationCardStatus() { return rationCardStatus; }
    public void setRationCardStatus(String rationCardStatus) { this.rationCardStatus = rationCardStatus; }

    public Boolean getEshramRegistered() { return eshramRegistered; }
    public void setEshramRegistered(Boolean eshramRegistered) { this.eshramRegistered = eshramRegistered; }

    public Boolean getTnuwwbRegistered() { return tnuwwbRegistered; }
    public void setTnuwwbRegistered(Boolean tnuwwbRegistered) { this.tnuwwbRegistered = tnuwwbRegistered; }

    public Boolean getBocwRegistered() { return bocwRegistered; }
    public void setBocwRegistered(Boolean bocwRegistered) { this.bocwRegistered = bocwRegistered; }

    public Boolean getBankAccountActive() { return bankAccountActive; }
    public void setBankAccountActive(Boolean bankAccountActive) { this.bankAccountActive = bankAccountActive; }

    public Boolean getAadhaarSeeded() { return aadhaarSeeded; }
    public void setAadhaarSeeded(Boolean aadhaarSeeded) { this.aadhaarSeeded = aadhaarSeeded; }

    public Boolean getDisabilitySupportNeeded() { return disabilitySupportNeeded; }
    public void setDisabilitySupportNeeded(Boolean disabilitySupportNeeded) { this.disabilitySupportNeeded = disabilitySupportNeeded; }

    public String getAnnualIncomeBand() { return annualIncomeBand; }
    public void setAnnualIncomeBand(String annualIncomeBand) { this.annualIncomeBand = annualIncomeBand; }

    public boolean isProfileConsentGranted() { return profileConsentGranted; }
    public void setProfileConsentGranted(boolean profileConsentGranted) { this.profileConsentGranted = profileConsentGranted; }

    public String getConsentVersion() { return consentVersion; }
    public void setConsentVersion(String consentVersion) { this.consentVersion = consentVersion; }

    public Instant getConsentedAt() { return consentedAt; }
    public void setConsentedAt(Instant consentedAt) { this.consentedAt = consentedAt; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
