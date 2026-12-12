package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.auth.model.User;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_trust_policies")
public class WorkerTrustPolicy {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "policy_key", length = 100, nullable = false, unique = true)
    private String policyKey = "DEFAULT";

    @Column(name = "require_informed_consent", nullable = false)
    private boolean requireInformedConsent = true;

    @Column(name = "require_identity_verification", nullable = false)
    private boolean requireIdentityVerification = true;

    @Column(name = "allow_aadhaar_offline", nullable = false)
    private boolean allowAadhaarOffline = true;

    @Column(name = "allow_pan_tax_only", nullable = false)
    private boolean allowPanTaxOnly = true;

    @Column(name = "require_valid_safety_training", nullable = false)
    private boolean requireValidSafetyTraining = true;

    @Column(name = "enforce_strict_qr_only", nullable = false)
    private boolean enforceStrictQrOnly = false;

    @Column(name = "qr_validity_days", nullable = false)
    private int qrValidityDays = 180;

    @Column(name = "qr_rotation_days", nullable = false)
    private int qrRotationDays = 90;

    @Column(name = "max_document_size_mb", nullable = false)
    private int maxDocumentSizeMb = 10;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by")
    private User updatedBy;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public WorkerTrustPolicy() {
        this.id = UUID.randomUUID().toString();
        this.updatedAt = Instant.now();
    }

    @PrePersist
    @PreUpdate
    protected void touch() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.policyKey == null) this.policyKey = "DEFAULT";
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getPolicyKey() { return policyKey; }
    public void setPolicyKey(String policyKey) { this.policyKey = policyKey; }

    public boolean isRequireInformedConsent() { return requireInformedConsent; }
    public void setRequireInformedConsent(boolean requireInformedConsent) { this.requireInformedConsent = requireInformedConsent; }

    public boolean isRequireIdentityVerification() { return requireIdentityVerification; }
    public void setRequireIdentityVerification(boolean requireIdentityVerification) { this.requireIdentityVerification = requireIdentityVerification; }

    public boolean isAllowAadhaarOffline() { return allowAadhaarOffline; }
    public void setAllowAadhaarOffline(boolean allowAadhaarOffline) { this.allowAadhaarOffline = allowAadhaarOffline; }

    public boolean isAllowPanTaxOnly() { return allowPanTaxOnly; }
    public void setAllowPanTaxOnly(boolean allowPanTaxOnly) { this.allowPanTaxOnly = allowPanTaxOnly; }

    public boolean isRequireValidSafetyTraining() { return requireValidSafetyTraining; }
    public void setRequireValidSafetyTraining(boolean requireValidSafetyTraining) { this.requireValidSafetyTraining = requireValidSafetyTraining; }

    public boolean isEnforceStrictQrOnly() { return enforceStrictQrOnly; }
    public void setEnforceStrictQrOnly(boolean enforceStrictQrOnly) { this.enforceStrictQrOnly = enforceStrictQrOnly; }

    public int getQrValidityDays() { return qrValidityDays; }
    public void setQrValidityDays(int qrValidityDays) { this.qrValidityDays = qrValidityDays; }

    public int getQrRotationDays() { return qrRotationDays; }
    public void setQrRotationDays(int qrRotationDays) { this.qrRotationDays = qrRotationDays; }

    public int getMaxDocumentSizeMb() { return maxDocumentSizeMb; }
    public void setMaxDocumentSizeMb(int maxDocumentSizeMb) { this.maxDocumentSizeMb = maxDocumentSizeMb; }

    public User getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(User updatedBy) { this.updatedBy = updatedBy; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
