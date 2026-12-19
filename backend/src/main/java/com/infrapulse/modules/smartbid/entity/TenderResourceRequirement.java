package com.infrapulse.modules.smartbid.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "tender_resource_requirements")
public class TenderResourceRequirement {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @Column(name = "resource_category", length = 40, nullable = false)
    private String resourceCategory;

    @Column(name = "resource_type", length = 128, nullable = false)
    private String resourceType;

    @Column(name = "minimum_quantity", precision = 15, scale = 3, nullable = false)
    private BigDecimal minimumQuantity;

    @Column(name = "unit", length = 50, nullable = false)
    private String unit;

    @Column(name = "required_deployment_start")
    private LocalDate requiredDeploymentStart;

    @Column(name = "required_deployment_end")
    private LocalDate requiredDeploymentEnd;

    @Column(name = "mandatory", nullable = false)
    private boolean mandatory = true;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    public TenderResourceRequirement() {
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
    public String getResourceCategory() { return resourceCategory; }
    public void setResourceCategory(String resourceCategory) { this.resourceCategory = resourceCategory; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public BigDecimal getMinimumQuantity() { return minimumQuantity; }
    public void setMinimumQuantity(BigDecimal minimumQuantity) { this.minimumQuantity = minimumQuantity; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public LocalDate getRequiredDeploymentStart() { return requiredDeploymentStart; }
    public void setRequiredDeploymentStart(LocalDate requiredDeploymentStart) { this.requiredDeploymentStart = requiredDeploymentStart; }
    public LocalDate getRequiredDeploymentEnd() { return requiredDeploymentEnd; }
    public void setRequiredDeploymentEnd(LocalDate requiredDeploymentEnd) { this.requiredDeploymentEnd = requiredDeploymentEnd; }
    public boolean isMandatory() { return mandatory; }
    public void setMandatory(boolean mandatory) { this.mandatory = mandatory; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
