package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workersupport.enums.AssistantGroundingMode;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_welfare_assistant_logs")
public class WorkerWelfareAssistantLog {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id")
    private Worker worker;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "operator_user_id")
    private User operatorUser;

    @Column(name = "language_code", length = 16, nullable = false)
    private String languageCode = "en";

    @Column(name = "query_text", columnDefinition = "TEXT", nullable = false)
    private String queryText;

    @Column(name = "detected_intent", length = 80, nullable = false)
    private String detectedIntent;

    @Enumerated(EnumType.STRING)
    @Column(name = "grounding_mode", length = 48, nullable = false)
    private AssistantGroundingMode groundingMode;

    @Column(name = "referenced_facility_ids_json", columnDefinition = "TEXT")
    private String referencedFacilityIdsJson;

    @Column(name = "referenced_scheme_ids_json", columnDefinition = "TEXT")
    private String referencedSchemeIdsJson;

    @Column(name = "response_text", columnDefinition = "TEXT", nullable = false)
    private String responseText;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public WorkerWelfareAssistantLog() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public User getOperatorUser() { return operatorUser; }
    public void setOperatorUser(User operatorUser) { this.operatorUser = operatorUser; }

    public String getLanguageCode() { return languageCode; }
    public void setLanguageCode(String languageCode) { this.languageCode = languageCode; }

    public String getQueryText() { return queryText; }
    public void setQueryText(String queryText) { this.queryText = queryText; }

    public String getDetectedIntent() { return detectedIntent; }
    public void setDetectedIntent(String detectedIntent) { this.detectedIntent = detectedIntent; }

    public AssistantGroundingMode getGroundingMode() { return groundingMode; }
    public void setGroundingMode(AssistantGroundingMode groundingMode) { this.groundingMode = groundingMode; }

    public String getReferencedFacilityIdsJson() { return referencedFacilityIdsJson; }
    public void setReferencedFacilityIdsJson(String referencedFacilityIdsJson) { this.referencedFacilityIdsJson = referencedFacilityIdsJson; }

    public String getReferencedSchemeIdsJson() { return referencedSchemeIdsJson; }
    public void setReferencedSchemeIdsJson(String referencedSchemeIdsJson) { this.referencedSchemeIdsJson = referencedSchemeIdsJson; }

    public String getResponseText() { return responseText; }
    public void setResponseText(String responseText) { this.responseText = responseText; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
