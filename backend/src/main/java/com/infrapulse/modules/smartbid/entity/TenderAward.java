package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.smartbid.enums.AwardDecisionStatus;
import com.infrapulse.modules.vendor.entity.Vendor;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tender_awards")
public class TenderAward {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "award_number", length = 64, nullable = false, unique = true)
    private String awardNumber;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false, unique = true)
    private Tender tender;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "winning_bid_id", nullable = false)
    private ContractorBid winningBid;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recommended_bid_id")
    private ContractorBid recommendedBid;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contractor_id", nullable = false)
    private Vendor contractor;

    @Column(name = "approved_amount", precision = 18, scale = 2, nullable = false)
    private BigDecimal approvedAmount;

    @Column(name = "currency", length = 10, nullable = false)
    private String currency = "INR";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approving_authority")
    private User approvingAuthority;

    @Column(name = "differs_from_recommendation", nullable = false)
    private boolean differsFromRecommendation = false;

    @Column(name = "justification", columnDefinition = "TEXT", nullable = false)
    private String justification;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 30, nullable = false)
    private AwardDecisionStatus status = AwardDecisionStatus.RECOMMENDED;

    @Column(name = "award_summary_ref", length = 500)
    private String awardSummaryRef;

    @Column(name = "recommended_at", nullable = false, updatable = false)
    private Instant recommendedAt;

    @Column(name = "awarded_at")
    private Instant awardedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    public TenderAward() {
        this.id = UUID.randomUUID().toString();
        this.recommendedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (recommendedAt == null) recommendedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getAwardNumber() { return awardNumber; }
    public void setAwardNumber(String awardNumber) { this.awardNumber = awardNumber; }
    public Tender getTender() { return tender; }
    public void setTender(Tender tender) { this.tender = tender; }
    public ContractorBid getWinningBid() { return winningBid; }
    public void setWinningBid(ContractorBid winningBid) { this.winningBid = winningBid; }
    public ContractorBid getRecommendedBid() { return recommendedBid; }
    public void setRecommendedBid(ContractorBid recommendedBid) { this.recommendedBid = recommendedBid; }
    public Vendor getContractor() { return contractor; }
    public void setContractor(Vendor contractor) { this.contractor = contractor; }
    public BigDecimal getApprovedAmount() { return approvedAmount; }
    public void setApprovedAmount(BigDecimal approvedAmount) { this.approvedAmount = approvedAmount; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public User getApprovingAuthority() { return approvingAuthority; }
    public void setApprovingAuthority(User approvingAuthority) { this.approvingAuthority = approvingAuthority; }
    public boolean isDiffersFromRecommendation() { return differsFromRecommendation; }
    public void setDiffersFromRecommendation(boolean differsFromRecommendation) { this.differsFromRecommendation = differsFromRecommendation; }
    public String getJustification() { return justification; }
    public void setJustification(String justification) { this.justification = justification; }
    public AwardDecisionStatus getStatus() { return status; }
    public void setStatus(AwardDecisionStatus status) { this.status = status; }
    public String getAwardSummaryRef() { return awardSummaryRef; }
    public void setAwardSummaryRef(String awardSummaryRef) { this.awardSummaryRef = awardSummaryRef; }
    public Instant getRecommendedAt() { return recommendedAt; }
    public void setRecommendedAt(Instant recommendedAt) { this.recommendedAt = recommendedAt; }
    public Instant getAwardedAt() { return awardedAt; }
    public void setAwardedAt(Instant awardedAt) { this.awardedAt = awardedAt; }
}
