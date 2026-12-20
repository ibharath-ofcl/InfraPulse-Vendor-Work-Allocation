package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.smartbid.enums.BidStatus;
import com.infrapulse.modules.vendor.entity.Vendor;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "contractor_bids", uniqueConstraints = {
    @UniqueConstraint(name = "uk_bid_tender_contractor", columnNames = {"tender_id", "contractor_id"})
})
public class ContractorBid {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "bid_number", length = 64, nullable = false, unique = true)
    private String bidNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contractor_id", nullable = false)
    private Vendor contractor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submitted_by_user_id")
    private User submittedByUser;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 48, nullable = false)
    private BidStatus status = BidStatus.DRAFT;

    @Column(name = "submission_version", nullable = false)
    private Integer submissionVersion = 1;

    @Column(name = "tender_version_acknowledged")
    private Integer tenderVersionAcknowledged;

    @Column(name = "declaration_accepted", nullable = false)
    private boolean declarationAccepted = false;

    @Column(name = "withdrawn_reason", columnDefinition = "TEXT")
    private String withdrawnReason;

    @Column(name = "withdrawn_at")
    private Instant withdrawnAt;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "snapshot_reference", length = 128)
    private String snapshotReference;

    @Column(name = "snapshot_json", columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "snapshot_hash", length = 64)
    private String snapshotHash;

    @Column(name = "weighted_total_score", precision = 6, scale = 2)
    private BigDecimal weightedTotalScore;

    @Column(name = "technical_total_score", precision = 6, scale = 2)
    private BigDecimal technicalTotalScore;

    @Column(name = "financial_score", precision = 6, scale = 2)
    private BigDecimal financialScore;

    @Column(name = "is_demo", nullable = false)
    private boolean demo = false;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ContractorBid() {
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
    public String getBidNumber() { return bidNumber; }
    public void setBidNumber(String bidNumber) { this.bidNumber = bidNumber; }
    public Tender getTender() { return tender; }
    public void setTender(Tender tender) { this.tender = tender; }
    public Vendor getContractor() { return contractor; }
    public void setContractor(Vendor contractor) { this.contractor = contractor; }
    public User getSubmittedByUser() { return submittedByUser; }
    public void setSubmittedByUser(User submittedByUser) { this.submittedByUser = submittedByUser; }
    public BidStatus getStatus() { return status; }
    public void setStatus(BidStatus status) { this.status = status; }
    public Integer getSubmissionVersion() { return submissionVersion; }
    public void setSubmissionVersion(Integer submissionVersion) { this.submissionVersion = submissionVersion; }
    public Integer getTenderVersionAcknowledged() { return tenderVersionAcknowledged; }
    public void setTenderVersionAcknowledged(Integer tenderVersionAcknowledged) { this.tenderVersionAcknowledged = tenderVersionAcknowledged; }
    public boolean isDeclarationAccepted() { return declarationAccepted; }
    public void setDeclarationAccepted(boolean declarationAccepted) { this.declarationAccepted = declarationAccepted; }
    public String getWithdrawnReason() { return withdrawnReason; }
    public void setWithdrawnReason(String withdrawnReason) { this.withdrawnReason = withdrawnReason; }
    public Instant getWithdrawnAt() { return withdrawnAt; }
    public void setWithdrawnAt(Instant withdrawnAt) { this.withdrawnAt = withdrawnAt; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
    public String getSnapshotReference() { return snapshotReference; }
    public void setSnapshotReference(String snapshotReference) { this.snapshotReference = snapshotReference; }
    public String getSnapshotJson() { return snapshotJson; }
    public void setSnapshotJson(String snapshotJson) { this.snapshotJson = snapshotJson; }
    public String getSnapshotHash() { return snapshotHash; }
    public void setSnapshotHash(String snapshotHash) { this.snapshotHash = snapshotHash; }
    public BigDecimal getWeightedTotalScore() { return weightedTotalScore; }
    public void setWeightedTotalScore(BigDecimal weightedTotalScore) { this.weightedTotalScore = weightedTotalScore; }
    public BigDecimal getTechnicalTotalScore() { return technicalTotalScore; }
    public void setTechnicalTotalScore(BigDecimal technicalTotalScore) { this.technicalTotalScore = technicalTotalScore; }
    public BigDecimal getFinancialScore() { return financialScore; }
    public void setFinancialScore(BigDecimal financialScore) { this.financialScore = financialScore; }
    public boolean isDemo() { return demo; }
    public void setDemo(boolean demo) { this.demo = demo; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
