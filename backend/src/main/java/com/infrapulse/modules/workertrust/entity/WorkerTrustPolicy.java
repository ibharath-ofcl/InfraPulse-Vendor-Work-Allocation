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

    @Column(name = "kyc_enabled", nullable = false)
    private boolean kycEnabled = true;

    @Column(name = "kyc_face_match_threshold", nullable = false)
    private double kycFaceMatchThreshold = 0.62;

    @Column(name = "kyc_weak_match_threshold", nullable = false)
    private double kycWeakMatchThreshold = 0.48;

    @Column(name = "kyc_liveness_threshold", nullable = false)
    private double kycLivenessThreshold = 0.55;

    @Column(name = "kyc_max_gps_accuracy_meters", nullable = false)
    private double kycMaxGpsAccuracyMeters = 50.0;

    @Column(name = "kyc_challenge_ttl_seconds", nullable = false)
    private int kycChallengeTtlSeconds = 180;

    @Column(name = "kyc_auth_expiry_minutes", nullable = false)
    private int kycAuthExpiryMinutes = 480;

    @Column(name = "kyc_temp_retention_seconds", nullable = false)
    private int kycTempRetentionSeconds = 0;

    @Column(name = "kyc_policy_version", length = 50, nullable = false)
    private String kycPolicyVersion = "WT-KYC-2026-V1";

    @Column(name = "active_signing_key_version", length = 64, nullable = false)
    private String activeSigningKeyVersion = "WT-KEY-2026-V1";

    @Column(name = "require_pre_shift_kyc_for_site_entry", nullable = false)
    private boolean requirePreShiftKycForSiteEntry = false;

    @Column(name = "require_pre_shift_kyc_for_evidence", nullable = false)
    private boolean requirePreShiftKycForEvidence = false;

    @Column(name = "require_pre_shift_kyc_for_work_execution", nullable = false)
    private boolean requirePreShiftKycForWorkExecution = false;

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

    public boolean isKycEnabled() { return kycEnabled; }
    public void setKycEnabled(boolean kycEnabled) { this.kycEnabled = kycEnabled; }

    public double getKycFaceMatchThreshold() { return kycFaceMatchThreshold; }
    public void setKycFaceMatchThreshold(double kycFaceMatchThreshold) { this.kycFaceMatchThreshold = kycFaceMatchThreshold; }

    public double getKycWeakMatchThreshold() { return kycWeakMatchThreshold; }
    public void setKycWeakMatchThreshold(double kycWeakMatchThreshold) { this.kycWeakMatchThreshold = kycWeakMatchThreshold; }

    public double getKycLivenessThreshold() { return kycLivenessThreshold; }
    public void setKycLivenessThreshold(double kycLivenessThreshold) { this.kycLivenessThreshold = kycLivenessThreshold; }

    public double getKycMaxGpsAccuracyMeters() { return kycMaxGpsAccuracyMeters; }
    public void setKycMaxGpsAccuracyMeters(double kycMaxGpsAccuracyMeters) { this.kycMaxGpsAccuracyMeters = kycMaxGpsAccuracyMeters; }

    public int getKycChallengeTtlSeconds() { return kycChallengeTtlSeconds; }
    public void setKycChallengeTtlSeconds(int kycChallengeTtlSeconds) { this.kycChallengeTtlSeconds = kycChallengeTtlSeconds; }

    public int getKycAuthExpiryMinutes() { return kycAuthExpiryMinutes; }
    public void setKycAuthExpiryMinutes(int kycAuthExpiryMinutes) { this.kycAuthExpiryMinutes = kycAuthExpiryMinutes; }

    public int getKycTempRetentionSeconds() { return kycTempRetentionSeconds; }
    public void setKycTempRetentionSeconds(int kycTempRetentionSeconds) { this.kycTempRetentionSeconds = kycTempRetentionSeconds; }

    public String getKycPolicyVersion() { return kycPolicyVersion; }
    public void setKycPolicyVersion(String kycPolicyVersion) { this.kycPolicyVersion = kycPolicyVersion; }

    public String getActiveSigningKeyVersion() { return activeSigningKeyVersion; }
    public void setActiveSigningKeyVersion(String activeSigningKeyVersion) { this.activeSigningKeyVersion = activeSigningKeyVersion; }

    public boolean isRequirePreShiftKycForSiteEntry() { return requirePreShiftKycForSiteEntry; }
    public void setRequirePreShiftKycForSiteEntry(boolean requirePreShiftKycForSiteEntry) { this.requirePreShiftKycForSiteEntry = requirePreShiftKycForSiteEntry; }

    public boolean isRequirePreShiftKycForEvidence() { return requirePreShiftKycForEvidence; }
    public void setRequirePreShiftKycForEvidence(boolean requirePreShiftKycForEvidence) { this.requirePreShiftKycForEvidence = requirePreShiftKycForEvidence; }

    public boolean isRequirePreShiftKycForWorkExecution() { return requirePreShiftKycForWorkExecution; }
    public void setRequirePreShiftKycForWorkExecution(boolean requirePreShiftKycForWorkExecution) { this.requirePreShiftKycForWorkExecution = requirePreShiftKycForWorkExecution; }

    public User getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(User updatedBy) { this.updatedBy = updatedBy; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
