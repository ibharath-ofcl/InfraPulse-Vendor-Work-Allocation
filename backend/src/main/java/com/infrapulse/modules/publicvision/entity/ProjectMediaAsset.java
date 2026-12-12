package com.infrapulse.modules.publicvision.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.evidence.entity.WorkEvidence;
import com.infrapulse.modules.publicvision.enums.PublicMediaApprovalStatus;
import com.infrapulse.modules.publicvision.enums.PublicMediaType;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "project_media_assets")
public class ProjectMediaAsset {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "public_media_code", length = 64, nullable = false, unique = true)
    private String publicMediaCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "public_profile_id", nullable = false)
    private PublicProjectProfile publicProfile;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_evidence_id")
    private WorkEvidence workEvidence;

    @Column(name = "storage_key", length = 500, nullable = false)
    private String storageKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "media_type", length = 48, nullable = false)
    private PublicMediaType mediaType;

    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", length = 32, nullable = false)
    private PublicMediaApprovalStatus approvalStatus = PublicMediaApprovalStatus.DRAFT;

    @Column(name = "title", length = 255, nullable = false)
    private String title;

    @Column(name = "caption", columnDefinition = "TEXT")
    private String caption;

    @Column(name = "source_label", length = 160, nullable = false)
    private String sourceLabel;

    @Column(name = "disclosure_text", length = 500, nullable = false)
    private String disclosureText;

    @Column(name = "is_demonstration", nullable = false)
    private boolean demonstration = false;

    @Column(name = "captured_at")
    private Instant capturedAt;

    @Column(name = "display_order", nullable = false)
    private Integer displayOrder = 1;

    @Column(name = "mime_type", length = 100, nullable = false)
    private String mimeType = "image/jpeg";

    @Column(name = "file_size_bytes")
    private Long fileSizeBytes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_user_id")
    private User createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by_user_id")
    private User approvedBy;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ProjectMediaAsset() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.createdAt == null) this.createdAt = Instant.now();
        if (this.updatedAt == null) this.updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getPublicMediaCode() { return publicMediaCode; }
    public void setPublicMediaCode(String publicMediaCode) { this.publicMediaCode = publicMediaCode; }

    public PublicProjectProfile getPublicProfile() { return publicProfile; }
    public void setPublicProfile(PublicProjectProfile publicProfile) { this.publicProfile = publicProfile; }

    public WorkEvidence getWorkEvidence() { return workEvidence; }
    public void setWorkEvidence(WorkEvidence workEvidence) { this.workEvidence = workEvidence; }

    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }

    public PublicMediaType getMediaType() { return mediaType; }
    public void setMediaType(PublicMediaType mediaType) { this.mediaType = mediaType; }

    public PublicMediaApprovalStatus getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(PublicMediaApprovalStatus approvalStatus) { this.approvalStatus = approvalStatus; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCaption() { return caption; }
    public void setCaption(String caption) { this.caption = caption; }

    public String getSourceLabel() { return sourceLabel; }
    public void setSourceLabel(String sourceLabel) { this.sourceLabel = sourceLabel; }

    public String getDisclosureText() { return disclosureText; }
    public void setDisclosureText(String disclosureText) { this.disclosureText = disclosureText; }

    public boolean isDemonstration() { return demonstration; }
    public void setDemonstration(boolean demonstration) { this.demonstration = demonstration; }

    public Instant getCapturedAt() { return capturedAt; }
    public void setCapturedAt(Instant capturedAt) { this.capturedAt = capturedAt; }

    public Integer getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(Integer displayOrder) { this.displayOrder = displayOrder; }

    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }

    public Long getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(Long fileSizeBytes) { this.fileSizeBytes = fileSizeBytes; }

    public User getCreatedBy() { return createdBy; }
    public void setCreatedBy(User createdBy) { this.createdBy = createdBy; }

    public User getApprovedBy() { return approvedBy; }
    public void setApprovedBy(User approvedBy) { this.approvedBy = approvedBy; }

    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }

    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
