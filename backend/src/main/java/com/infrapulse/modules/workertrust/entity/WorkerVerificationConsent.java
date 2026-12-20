package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.auth.model.User;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_verification_consents")
public class WorkerVerificationConsent {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false)
    private Worker worker;

    @Column(name = "policy_version", length = 50, nullable = false)
    private String policyVersion;

    @Column(name = "consent_status", length = 32, nullable = false)
    private String consentStatus = "GRANTED";

    @Column(name = "purpose_notice", columnDefinition = "TEXT", nullable = false)
    private String purposeNotice;

    @Column(name = "processing_service", length = 120, nullable = false)
    private String processingService = "InfraPulse Worker KYC Service";

    @Column(name = "retention_disclosure", length = 255, nullable = false)
    private String retentionDisclosure;

    @Column(name = "alternative_method_notice", columnDefinition = "TEXT", nullable = false)
    private String alternativeMethodNotice;

    @Column(name = "consented_at", nullable = false)
    private Instant consentedAt;

    @Column(name = "withdrawal_at")
    private Instant withdrawalAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recorded_by")
    private User recordedBy;

    public WorkerVerificationConsent() {
        this.id = UUID.randomUUID().toString();
        this.consentedAt = Instant.now();
        this.consentStatus = "GRANTED";
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (consentedAt == null) consentedAt = Instant.now();
        if (consentStatus == null) consentStatus = "GRANTED";
    }

    public boolean isGranted() {
        return "GRANTED".equalsIgnoreCase(consentStatus) && withdrawalAt == null;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public String getPolicyVersion() { return policyVersion; }
    public void setPolicyVersion(String policyVersion) { this.policyVersion = policyVersion; }

    public String getConsentStatus() { return consentStatus; }
    public void setConsentStatus(String consentStatus) { this.consentStatus = consentStatus; }

    public String getPurposeNotice() { return purposeNotice; }
    public void setPurposeNotice(String purposeNotice) { this.purposeNotice = purposeNotice; }

    public String getProcessingService() { return processingService; }
    public void setProcessingService(String processingService) { this.processingService = processingService; }

    public String getRetentionDisclosure() { return retentionDisclosure; }
    public void setRetentionDisclosure(String retentionDisclosure) { this.retentionDisclosure = retentionDisclosure; }

    public String getAlternativeMethodNotice() { return alternativeMethodNotice; }
    public void setAlternativeMethodNotice(String alternativeMethodNotice) { this.alternativeMethodNotice = alternativeMethodNotice; }

    public Instant getConsentedAt() { return consentedAt; }
    public void setConsentedAt(Instant consentedAt) { this.consentedAt = consentedAt; }

    public Instant getWithdrawalAt() { return withdrawalAt; }
    public void setWithdrawalAt(Instant withdrawalAt) { this.withdrawalAt = withdrawalAt; }

    public User getRecordedBy() { return recordedBy; }
    public void setRecordedBy(User recordedBy) { this.recordedBy = recordedBy; }
}
