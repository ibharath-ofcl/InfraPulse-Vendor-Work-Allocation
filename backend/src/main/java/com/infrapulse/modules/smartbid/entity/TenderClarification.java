package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.smartbid.enums.ClarificationStatus;
import com.infrapulse.modules.vendor.entity.Vendor;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tender_clarifications")
public class TenderClarification {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contractor_id")
    private Vendor contractor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asked_by_user_id")
    private User askedByUser;

    @Column(name = "boq_item_ref", length = 64)
    private String boqItemRef;

    @Column(name = "category", length = 64, nullable = false)
    private String category;

    @Column(name = "question", columnDefinition = "TEXT", nullable = false)
    private String question;

    @Column(name = "response", columnDefinition = "TEXT")
    private String response;

    @Column(name = "visibility", length = 30, nullable = false)
    private String visibility = "PRIVATE";

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 30, nullable = false)
    private ClarificationStatus status = ClarificationStatus.SUBMITTED;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "responded_by")
    private User respondedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "responded_at")
    private Instant respondedAt;

    public TenderClarification() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Tender getTender() { return tender; }
    public void setTender(Tender tender) { this.tender = tender; }
    public Vendor getContractor() { return contractor; }
    public void setContractor(Vendor contractor) { this.contractor = contractor; }
    public User getAskedByUser() { return askedByUser; }
    public void setAskedByUser(User askedByUser) { this.askedByUser = askedByUser; }
    public String getBoqItemRef() { return boqItemRef; }
    public void setBoqItemRef(String boqItemRef) { this.boqItemRef = boqItemRef; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getQuestion() { return question; }
    public void setQuestion(String question) { this.question = question; }
    public String getResponse() { return response; }
    public void setResponse(String response) { this.response = response; }
    public String getVisibility() { return visibility; }
    public void setVisibility(String visibility) { this.visibility = visibility; }
    public ClarificationStatus getStatus() { return status; }
    public void setStatus(ClarificationStatus status) { this.status = status; }
    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }
    public User getRespondedBy() { return respondedBy; }
    public void setRespondedBy(User respondedBy) { this.respondedBy = respondedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getRespondedAt() { return respondedAt; }
    public void setRespondedAt(Instant respondedAt) { this.respondedAt = respondedAt; }
}
