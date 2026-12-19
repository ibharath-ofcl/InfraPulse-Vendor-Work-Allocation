package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.workertrust.entity.Worker;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "bid_resource_commitments")
public class BidResourceCommitment {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bid_id", nullable = false)
    private ContractorBid bid;

    @Column(name = "resource_category", length = 40, nullable = false)
    private String resourceCategory;

    @Column(name = "resource_type", length = 128, nullable = false)
    private String resourceType;

    @Column(name = "resource_reference", length = 128)
    private String resourceReference;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "equipment_asset_id")
    private VendorEquipmentAsset equipmentAsset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id")
    private Worker worker;

    @Column(name = "proposed_quantity", precision = 15, scale = 3, nullable = false)
    private BigDecimal proposedQuantity;

    @Column(name = "unit", length = 50)
    private String unit;

    @Column(name = "deployment_start")
    private LocalDate deploymentStart;

    @Column(name = "deployment_end")
    private LocalDate deploymentEnd;

    @Column(name = "verification_status", length = 40, nullable = false)
    private String verificationStatus = "UNVERIFIED";

    @Column(name = "ownership_or_availability_note", columnDefinition = "TEXT")
    private String ownershipOrAvailabilityNote;

    public BidResourceCommitment() {
        this.id = UUID.randomUUID().toString();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public ContractorBid getBid() { return bid; }
    public void setBid(ContractorBid bid) { this.bid = bid; }
    public String getResourceCategory() { return resourceCategory; }
    public void setResourceCategory(String resourceCategory) { this.resourceCategory = resourceCategory; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public String getResourceReference() { return resourceReference; }
    public void setResourceReference(String resourceReference) { this.resourceReference = resourceReference; }
    public VendorEquipmentAsset getEquipmentAsset() { return equipmentAsset; }
    public void setEquipmentAsset(VendorEquipmentAsset equipmentAsset) { this.equipmentAsset = equipmentAsset; }
    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }
    public BigDecimal getProposedQuantity() { return proposedQuantity; }
    public void setProposedQuantity(BigDecimal proposedQuantity) { this.proposedQuantity = proposedQuantity; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public LocalDate getDeploymentStart() { return deploymentStart; }
    public void setDeploymentStart(LocalDate deploymentStart) { this.deploymentStart = deploymentStart; }
    public LocalDate getDeploymentEnd() { return deploymentEnd; }
    public void setDeploymentEnd(LocalDate deploymentEnd) { this.deploymentEnd = deploymentEnd; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    public String getOwnershipOrAvailabilityNote() { return ownershipOrAvailabilityNote; }
    public void setOwnershipOrAvailabilityNote(String ownershipOrAvailabilityNote) { this.ownershipOrAvailabilityNote = ownershipOrAvailabilityNote; }
}
