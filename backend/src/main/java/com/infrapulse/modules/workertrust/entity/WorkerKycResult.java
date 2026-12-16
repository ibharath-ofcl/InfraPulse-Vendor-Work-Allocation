package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.evidence.model.GeofenceStatus;
import com.infrapulse.modules.workertrust.enums.KycDocumentCategory;
import com.infrapulse.modules.workertrust.enums.KycReviewDecisionStatus;
import com.infrapulse.modules.workertrust.enums.KycStageStatus;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_kyc_results")
public class WorkerKycResult {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private WorkerKycSession session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "attempt_id")
    private WorkerKycAttempt attempt;

    @Enumerated(EnumType.STRING)
    @Column(name = "document_type", length = 48)
    private KycDocumentCategory documentType;

    @Column(name = "masked_document_reference", length = 100)
    private String maskedDocumentReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "ocr_status", length = 40, nullable = false)
    private KycStageStatus ocrStatus;

    @Column(name = "ocr_confidence")
    private Double ocrConfidence;

    @Enumerated(EnumType.STRING)
    @Column(name = "face_match_status", length = 40, nullable = false)
    private KycStageStatus faceMatchStatus;

    @Column(name = "face_match_tier", length = 40)
    private String faceMatchTier;

    @Column(name = "face_match_score")
    private Double faceMatchScore;

    @Enumerated(EnumType.STRING)
    @Column(name = "liveness_status", length = 40, nullable = false)
    private KycStageStatus livenessStatus;

    @Column(name = "liveness_score")
    private Double livenessScore;

    @Column(name = "liveness_method", length = 80)
    private String livenessMethod;

    @Enumerated(EnumType.STRING)
    @Column(name = "geofence_status", length = 40, nullable = false)
    private GeofenceStatus geofenceStatus;

    @Column(name = "enhancement_backend", length = 80)
    private String enhancementBackend;

    @Column(name = "model_version", length = 80, nullable = false)
    private String modelVersion;

    @Column(name = "policy_version", length = 50, nullable = false)
    private String policyVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "review_status", length = 40, nullable = false)
    private KycReviewDecisionStatus reviewStatus = KycReviewDecisionStatus.NOT_REQUIRED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "review_notes", columnDefinition = "TEXT")
    private String reviewNotes;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public WorkerKycResult() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
        this.reviewStatus = KycReviewDecisionStatus.NOT_REQUIRED;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = Instant.now();
        if (reviewStatus == null) reviewStatus = KycReviewDecisionStatus.NOT_REQUIRED;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public WorkerKycSession getSession() { return session; }
    public void setSession(WorkerKycSession session) { this.session = session; }

    public WorkerKycAttempt getAttempt() { return attempt; }
    public void setAttempt(WorkerKycAttempt attempt) { this.attempt = attempt; }

    public KycDocumentCategory getDocumentType() { return documentType; }
    public void setDocumentType(KycDocumentCategory documentType) { this.documentType = documentType; }

    public String getMaskedDocumentReference() { return maskedDocumentReference; }
    public void setMaskedDocumentReference(String maskedDocumentReference) { this.maskedDocumentReference = maskedDocumentReference; }

    public KycStageStatus getOcrStatus() { return ocrStatus; }
    public void setOcrStatus(KycStageStatus ocrStatus) { this.ocrStatus = ocrStatus; }

    public Double getOcrConfidence() { return ocrConfidence; }
    public void setOcrConfidence(Double ocrConfidence) { this.ocrConfidence = ocrConfidence; }

    public KycStageStatus getFaceMatchStatus() { return faceMatchStatus; }
    public void setFaceMatchStatus(KycStageStatus faceMatchStatus) { this.faceMatchStatus = faceMatchStatus; }

    public String getFaceMatchTier() { return faceMatchTier; }
    public void setFaceMatchTier(String faceMatchTier) { this.faceMatchTier = faceMatchTier; }

    public Double getFaceMatchScore() { return faceMatchScore; }
    public void setFaceMatchScore(Double faceMatchScore) { this.faceMatchScore = faceMatchScore; }

    public KycStageStatus getLivenessStatus() { return livenessStatus; }
    public void setLivenessStatus(KycStageStatus livenessStatus) { this.livenessStatus = livenessStatus; }

    public Double getLivenessScore() { return livenessScore; }
    public void setLivenessScore(Double livenessScore) { this.livenessScore = livenessScore; }

    public String getLivenessMethod() { return livenessMethod; }
    public void setLivenessMethod(String livenessMethod) { this.livenessMethod = livenessMethod; }

    public GeofenceStatus getGeofenceStatus() { return geofenceStatus; }
    public void setGeofenceStatus(GeofenceStatus geofenceStatus) { this.geofenceStatus = geofenceStatus; }

    public String getEnhancementBackend() { return enhancementBackend; }
    public void setEnhancementBackend(String enhancementBackend) { this.enhancementBackend = enhancementBackend; }

    public String getModelVersion() { return modelVersion; }
    public void setModelVersion(String modelVersion) { this.modelVersion = modelVersion; }

    public String getPolicyVersion() { return policyVersion; }
    public void setPolicyVersion(String policyVersion) { this.policyVersion = policyVersion; }

    public KycReviewDecisionStatus getReviewStatus() { return reviewStatus; }
    public void setReviewStatus(KycReviewDecisionStatus reviewStatus) { this.reviewStatus = reviewStatus; }

    public User getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(User reviewedBy) { this.reviewedBy = reviewedBy; }

    public String getReviewNotes() { return reviewNotes; }
    public void setReviewNotes(String reviewNotes) { this.reviewNotes = reviewNotes; }

    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
