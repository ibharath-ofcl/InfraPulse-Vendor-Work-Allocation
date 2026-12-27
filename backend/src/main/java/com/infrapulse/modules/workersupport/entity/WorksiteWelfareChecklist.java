package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workersupport.enums.WelfareComplianceStatus;
import com.infrapulse.modules.workersupport.enums.WelfareProvisionStatus;
import com.infrapulse.modules.workzone.entity.WorkZone;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worksite_welfare_checklists")
public class WorksiteWelfareChecklist {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "checklist_code", length = 64, nullable = false, unique = true)
    private String checklistCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_zone_id", nullable = false)
    private WorkZone workZone;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id")
    private Vendor vendor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assessed_by_user_id", nullable = false)
    private User assessedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "drinking_water_status", length = 32, nullable = false)
    private WelfareProvisionStatus drinkingWaterStatus = WelfareProvisionStatus.AVAILABLE_VERIFIED;

    @Enumerated(EnumType.STRING)
    @Column(name = "sanitation_status", length = 32, nullable = false)
    private WelfareProvisionStatus sanitationStatus = WelfareProvisionStatus.AVAILABLE_VERIFIED;

    @Column(name = "shaded_rest_area_available", nullable = false)
    private boolean shadedRestAreaAvailable = false;

    @Column(name = "first_aid_kit_available", nullable = false)
    private boolean firstAidKitAvailable = false;

    @Column(name = "nearby_govt_hospital_posted", nullable = false)
    private boolean nearbyGovtHospitalPosted = false;

    @Column(name = "csc_welfare_notice_posted", nullable = false)
    private boolean cscWelfareNoticePosted = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "overall_compliance_status", length = 32, nullable = false)
    private WelfareComplianceStatus overallComplianceStatus = WelfareComplianceStatus.ACTION_REQUIRED;

    @Column(name = "observations", columnDefinition = "TEXT")
    private String observations;

    @Column(name = "assessed_at", nullable = false)
    private Instant assessedAt;

    public WorksiteWelfareChecklist() {
        this.id = UUID.randomUUID().toString();
        this.assessedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.assessedAt == null) this.assessedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getChecklistCode() { return checklistCode; }
    public void setChecklistCode(String checklistCode) { this.checklistCode = checklistCode; }

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }

    public WorkZone getWorkZone() { return workZone; }
    public void setWorkZone(WorkZone workZone) { this.workZone = workZone; }

    public Vendor getVendor() { return vendor; }
    public void setVendor(Vendor vendor) { this.vendor = vendor; }

    public User getAssessedBy() { return assessedBy; }
    public void setAssessedBy(User assessedBy) { this.assessedBy = assessedBy; }

    public WelfareProvisionStatus getDrinkingWaterStatus() { return drinkingWaterStatus; }
    public void setDrinkingWaterStatus(WelfareProvisionStatus drinkingWaterStatus) { this.drinkingWaterStatus = drinkingWaterStatus; }

    public WelfareProvisionStatus getSanitationStatus() { return sanitationStatus; }
    public void setSanitationStatus(WelfareProvisionStatus sanitationStatus) { this.sanitationStatus = sanitationStatus; }

    public boolean isShadedRestAreaAvailable() { return shadedRestAreaAvailable; }
    public void setShadedRestAreaAvailable(boolean shadedRestAreaAvailable) { this.shadedRestAreaAvailable = shadedRestAreaAvailable; }

    public boolean isFirstAidKitAvailable() { return firstAidKitAvailable; }
    public void setFirstAidKitAvailable(boolean firstAidKitAvailable) { this.firstAidKitAvailable = firstAidKitAvailable; }

    public boolean isNearbyGovtHospitalPosted() { return nearbyGovtHospitalPosted; }
    public void setNearbyGovtHospitalPosted(boolean nearbyGovtHospitalPosted) { this.nearbyGovtHospitalPosted = nearbyGovtHospitalPosted; }

    public boolean isCscWelfareNoticePosted() { return cscWelfareNoticePosted; }
    public void setCscWelfareNoticePosted(boolean cscWelfareNoticePosted) { this.cscWelfareNoticePosted = cscWelfareNoticePosted; }

    public WelfareComplianceStatus getOverallComplianceStatus() { return overallComplianceStatus; }
    public void setOverallComplianceStatus(WelfareComplianceStatus overallComplianceStatus) { this.overallComplianceStatus = overallComplianceStatus; }

    public String getObservations() { return observations; }
    public void setObservations(String observations) { this.observations = observations; }

    public Instant getAssessedAt() { return assessedAt; }
    public void setAssessedAt(Instant assessedAt) { this.assessedAt = assessedAt; }
}
