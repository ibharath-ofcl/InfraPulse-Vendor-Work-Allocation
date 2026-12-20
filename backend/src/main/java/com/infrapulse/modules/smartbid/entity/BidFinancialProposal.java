package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "bid_financial_proposals")
public class BidFinancialProposal {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bid_id", nullable = false, unique = true)
    private ContractorBid bid;

    @Column(name = "boq_subtotal", precision = 18, scale = 2, nullable = false)
    private BigDecimal boqSubtotal = BigDecimal.ZERO;

    @Column(name = "labour_cost", precision = 18, scale = 2, nullable = false)
    private BigDecimal labourCost = BigDecimal.ZERO;

    @Column(name = "material_cost", precision = 18, scale = 2, nullable = false)
    private BigDecimal materialCost = BigDecimal.ZERO;

    @Column(name = "equipment_cost", precision = 18, scale = 2, nullable = false)
    private BigDecimal equipmentCost = BigDecimal.ZERO;

    @Column(name = "transportation_cost", precision = 18, scale = 2, nullable = false)
    private BigDecimal transportationCost = BigDecimal.ZERO;

    @Column(name = "other_permitted_costs", precision = 18, scale = 2, nullable = false)
    private BigDecimal otherPermittedCosts = BigDecimal.ZERO;

    @Column(name = "contingency_amount", precision = 18, scale = 2, nullable = false)
    private BigDecimal contingencyAmount = BigDecimal.ZERO;

    @Column(name = "tax_percentage", precision = 6, scale = 2, nullable = false)
    private BigDecimal taxPercentage = new BigDecimal("18.00");

    @Column(name = "tax_amount", precision = 18, scale = 2, nullable = false)
    private BigDecimal taxAmount = BigDecimal.ZERO;

    @Column(name = "total_amount", precision = 18, scale = 2, nullable = false)
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @Column(name = "currency", length = 10, nullable = false)
    private String currency = "INR";

    @Column(name = "financial_declarations", columnDefinition = "TEXT")
    private String financialDeclarations;

    @Column(name = "financial_snapshot_hash", length = 64)
    private String financialSnapshotHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public BidFinancialProposal() {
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
    public BigDecimal getBoqSubtotal() { return boqSubtotal; }
    public void setBoqSubtotal(BigDecimal boqSubtotal) { this.boqSubtotal = boqSubtotal; }
    public BigDecimal getLabourCost() { return labourCost; }
    public void setLabourCost(BigDecimal labourCost) { this.labourCost = labourCost; }
    public BigDecimal getMaterialCost() { return materialCost; }
    public void setMaterialCost(BigDecimal materialCost) { this.materialCost = materialCost; }
    public BigDecimal getEquipmentCost() { return equipmentCost; }
    public void setEquipmentCost(BigDecimal equipmentCost) { this.equipmentCost = equipmentCost; }
    public BigDecimal getTransportationCost() { return transportationCost; }
    public void setTransportationCost(BigDecimal transportationCost) { this.transportationCost = transportationCost; }
    public BigDecimal getOtherPermittedCosts() { return otherPermittedCosts; }
    public void setOtherPermittedCosts(BigDecimal otherPermittedCosts) { this.otherPermittedCosts = otherPermittedCosts; }
    public BigDecimal getContingencyAmount() { return contingencyAmount; }
    public void setContingencyAmount(BigDecimal contingencyAmount) { this.contingencyAmount = contingencyAmount; }
    public BigDecimal getTaxPercentage() { return taxPercentage; }
    public void setTaxPercentage(BigDecimal taxPercentage) { this.taxPercentage = taxPercentage; }
    public BigDecimal getTaxAmount() { return taxAmount; }
    public void setTaxAmount(BigDecimal taxAmount) { this.taxAmount = taxAmount; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getFinancialDeclarations() { return financialDeclarations; }
    public void setFinancialDeclarations(String financialDeclarations) { this.financialDeclarations = financialDeclarations; }
    public String getFinancialSnapshotHash() { return financialSnapshotHash; }
    public void setFinancialSnapshotHash(String financialSnapshotHash) { this.financialSnapshotHash = financialSnapshotHash; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
