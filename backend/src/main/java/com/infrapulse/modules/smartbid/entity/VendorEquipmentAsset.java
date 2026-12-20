package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.smartbid.enums.EquipmentAvailabilityStatus;
import com.infrapulse.modules.smartbid.enums.EquipmentOwnershipType;
import com.infrapulse.modules.vendor.entity.Vendor;
import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "vendor_equipment_assets")
public class VendorEquipmentAsset {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id", nullable = false)
    private Vendor vendor;

    @Column(name = "equipment_code", length = 64, nullable = false, unique = true)
    private String equipmentCode;

    @Column(name = "equipment_name", nullable = false)
    private String equipmentName;

    @Column(name = "equipment_category", length = 100, nullable = false)
    private String equipmentCategory;

    @Column(name = "registration_or_serial", length = 128)
    private String registrationOrSerial;

    @Enumerated(EnumType.STRING)
    @Column(name = "ownership_type", length = 30, nullable = false)
    private EquipmentOwnershipType ownershipType = EquipmentOwnershipType.OWNED;

    @Column(name = "ownership_verified", nullable = false)
    private boolean ownershipVerified = false;

    @Column(name = "verification_document_ref", length = 500)
    private String verificationDocumentRef;

    @Enumerated(EnumType.STRING)
    @Column(name = "availability_status", length = 40, nullable = false)
    private EquipmentAvailabilityStatus availabilityStatus = EquipmentAvailabilityStatus.AVAILABLE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "current_project_id")
    private Project currentProject;

    @Column(name = "committed_from")
    private LocalDate committedFrom;

    @Column(name = "committed_until")
    private LocalDate committedUntil;

    @Column(name = "is_demo", nullable = false)
    private boolean demo = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public VendorEquipmentAsset() {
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
    public Vendor getVendor() { return vendor; }
    public void setVendor(Vendor vendor) { this.vendor = vendor; }
    public String getEquipmentCode() { return equipmentCode; }
    public void setEquipmentCode(String equipmentCode) { this.equipmentCode = equipmentCode; }
    public String getEquipmentName() { return equipmentName; }
    public void setEquipmentName(String equipmentName) { this.equipmentName = equipmentName; }
    public String getEquipmentCategory() { return equipmentCategory; }
    public void setEquipmentCategory(String equipmentCategory) { this.equipmentCategory = equipmentCategory; }
    public String getRegistrationOrSerial() { return registrationOrSerial; }
    public void setRegistrationOrSerial(String registrationOrSerial) { this.registrationOrSerial = registrationOrSerial; }
    public EquipmentOwnershipType getOwnershipType() { return ownershipType; }
    public void setOwnershipType(EquipmentOwnershipType ownershipType) { this.ownershipType = ownershipType; }
    public boolean isOwnershipVerified() { return ownershipVerified; }
    public void setOwnershipVerified(boolean ownershipVerified) { this.ownershipVerified = ownershipVerified; }
    public String getVerificationDocumentRef() { return verificationDocumentRef; }
    public void setVerificationDocumentRef(String verificationDocumentRef) { this.verificationDocumentRef = verificationDocumentRef; }
    public EquipmentAvailabilityStatus getAvailabilityStatus() { return availabilityStatus; }
    public void setAvailabilityStatus(EquipmentAvailabilityStatus availabilityStatus) { this.availabilityStatus = availabilityStatus; }
    public Project getCurrentProject() { return currentProject; }
    public void setCurrentProject(Project currentProject) { this.currentProject = currentProject; }
    public LocalDate getCommittedFrom() { return committedFrom; }
    public void setCommittedFrom(LocalDate committedFrom) { this.committedFrom = committedFrom; }
    public LocalDate getCommittedUntil() { return committedUntil; }
    public void setCommittedUntil(LocalDate committedUntil) { this.committedUntil = committedUntil; }
    public boolean isDemo() { return demo; }
    public void setDemo(boolean demo) { this.demo = demo; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
