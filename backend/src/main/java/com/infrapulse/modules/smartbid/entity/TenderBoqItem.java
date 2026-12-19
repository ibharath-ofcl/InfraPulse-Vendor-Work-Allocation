package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "tender_boq_items")
public class TenderBoqItem {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @Column(name = "item_number", length = 50, nullable = false)
    private String itemNumber;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(name = "category", length = 100, nullable = false)
    private String category;

    @Column(name = "unit", length = 64, nullable = false)
    private String unit;

    @Column(name = "required_quantity", precision = 15, scale = 3, nullable = false)
    private BigDecimal requiredQuantity;

    @Column(name = "specification_reference", columnDefinition = "TEXT")
    private String specificationReference;

    @Column(name = "estimated_unit_price", precision = 18, scale = 2)
    private BigDecimal estimatedUnitPrice;

    @Column(name = "estimated_total_price", precision = 18, scale = 2)
    private BigDecimal estimatedTotalPrice;

    @Column(name = "estimate_visible", nullable = false)
    private boolean estimateVisible = true;

    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 1;

    public TenderBoqItem() {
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
    public String getItemNumber() { return itemNumber; }
    public void setItemNumber(String itemNumber) { this.itemNumber = itemNumber; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public BigDecimal getRequiredQuantity() { return requiredQuantity; }
    public void setRequiredQuantity(BigDecimal requiredQuantity) { this.requiredQuantity = requiredQuantity; }
    public String getSpecificationReference() { return specificationReference; }
    public void setSpecificationReference(String specificationReference) { this.specificationReference = specificationReference; }
    public BigDecimal getEstimatedUnitPrice() { return estimatedUnitPrice; }
    public void setEstimatedUnitPrice(BigDecimal estimatedUnitPrice) { this.estimatedUnitPrice = estimatedUnitPrice; }
    public BigDecimal getEstimatedTotalPrice() { return estimatedTotalPrice; }
    public void setEstimatedTotalPrice(BigDecimal estimatedTotalPrice) { this.estimatedTotalPrice = estimatedTotalPrice; }
    public boolean isEstimateVisible() { return estimateVisible; }
    public void setEstimateVisible(boolean estimateVisible) { this.estimateVisible = estimateVisible; }
    public boolean isMandatory() { return mandatory; }
    public void setMandatory(boolean mandatory) { this.mandatory = mandatory; }
    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
}
