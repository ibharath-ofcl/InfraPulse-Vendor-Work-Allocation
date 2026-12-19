package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.vendor.entity.Vendor;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "bid_execution_baselines")
public class BidExecutionBaseline {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "award_id", nullable = false, unique = true)
    private TenderAward award;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "accepted_bid_id", nullable = false)
    private ContractorBid acceptedBid;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contractor_id", nullable = false)
    private Vendor contractor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_agreement_id")
    private VendorAgreement vendorAgreement;

    @Column(name = "approved_amount", precision = 18, scale = 2, nullable = false)
    private BigDecimal approvedAmount;

    @Column(name = "promised_duration_days", nullable = false)
    private Integer promisedDurationDays;

    @Column(name = "promised_workers", nullable = false)
    private Integer promisedWorkers = 0;

    @Column(name = "promised_engineers", nullable = false)
    private Integer promisedEngineers = 0;

    @Column(name = "promised_supervisors", nullable = false)
    private Integer promisedSupervisors = 0;

    @Column(name = "promised_excavators", nullable = false)
    private Integer promisedExcavators = 0;

    @Column(name = "promised_equipment_total", nullable = false)
    private Integer promisedEquipmentTotal = 0;

    @Column(name = "promised_milestones", nullable = false)
    private Integer promisedMilestones = 0;

    @Column(name = "baseline_version", nullable = false)
    private Integer baselineVersion = 1;

    @Column(name = "baseline_snapshot_json", columnDefinition = "TEXT")
    private String baselineSnapshotJson;

    @Column(name = "approved_at", nullable = false, updatable = false)
    private Instant approvedAt;

    public BidExecutionBaseline() {
        this.id = UUID.randomUUID().toString();
        this.approvedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (approvedAt == null) approvedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public TenderAward getAward() { return award; }
    public void setAward(TenderAward award) { this.award = award; }
    public Tender getTender() { return tender; }
    public void setTender(Tender tender) { this.tender = tender; }
    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }
    public ContractorBid getAcceptedBid() { return acceptedBid; }
    public void setAcceptedBid(ContractorBid acceptedBid) { this.acceptedBid = acceptedBid; }
    public Vendor getContractor() { return contractor; }
    public void setContractor(Vendor contractor) { this.contractor = contractor; }
    public VendorAgreement getVendorAgreement() { return vendorAgreement; }
    public void setVendorAgreement(VendorAgreement vendorAgreement) { this.vendorAgreement = vendorAgreement; }
    public BigDecimal getApprovedAmount() { return approvedAmount; }
    public void setApprovedAmount(BigDecimal approvedAmount) { this.approvedAmount = approvedAmount; }
    public Integer getPromisedDurationDays() { return promisedDurationDays; }
    public void setPromisedDurationDays(Integer promisedDurationDays) { this.promisedDurationDays = promisedDurationDays; }
    public Integer getPromisedWorkers() { return promisedWorkers; }
    public void setPromisedWorkers(Integer promisedWorkers) { this.promisedWorkers = promisedWorkers; }
    public Integer getPromisedEngineers() { return promisedEngineers; }
    public void setPromisedEngineers(Integer promisedEngineers) { this.promisedEngineers = promisedEngineers; }
    public Integer getPromisedSupervisors() { return promisedSupervisors; }
    public void setPromisedSupervisors(Integer promisedSupervisors) { this.promisedSupervisors = promisedSupervisors; }
    public Integer getPromisedExcavators() { return promisedExcavators; }
    public void setPromisedExcavators(Integer promisedExcavators) { this.promisedExcavators = promisedExcavators; }
    public Integer getPromisedEquipmentTotal() { return promisedEquipmentTotal; }
    public void setPromisedEquipmentTotal(Integer promisedEquipmentTotal) { this.promisedEquipmentTotal = promisedEquipmentTotal; }
    public Integer getPromisedMilestones() { return promisedMilestones; }
    public void setPromisedMilestones(Integer promisedMilestones) { this.promisedMilestones = promisedMilestones; }
    public Integer getBaselineVersion() { return baselineVersion; }
    public void setBaselineVersion(Integer baselineVersion) { this.baselineVersion = baselineVersion; }
    public String getBaselineSnapshotJson() { return baselineSnapshotJson; }
    public void setBaselineSnapshotJson(String baselineSnapshotJson) { this.baselineSnapshotJson = baselineSnapshotJson; }
    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }
}
