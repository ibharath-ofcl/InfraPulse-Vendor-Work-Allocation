package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workersupport.enums.EligibilityTier;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "worker_scheme_recommendations",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_worker_scheme_rec", columnNames = {"worker_id", "scheme_id"})
    }
)
public class WorkerSchemeRecommendation {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false)
    private Worker worker;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "scheme_id", nullable = false)
    private GovernmentScheme scheme;

    @Column(name = "scheme_version", nullable = false)
    private int schemeVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "eligibility_tier", length = 32, nullable = false)
    private EligibilityTier eligibilityTier;

    @Column(name = "matched_rules_json", columnDefinition = "TEXT")
    private String matchedRulesJson;

    @Column(name = "missing_requirements_json", columnDefinition = "TEXT")
    private String missingRequirementsJson;

    @Column(name = "rule_explanation", columnDefinition = "TEXT", nullable = false)
    private String ruleExplanation;

    @Column(name = "evaluated_at", nullable = false)
    private Instant evaluatedAt;

    public WorkerSchemeRecommendation() {
        this.id = UUID.randomUUID().toString();
        this.evaluatedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        if (this.evaluatedAt == null) this.evaluatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public GovernmentScheme getScheme() { return scheme; }
    public void setScheme(GovernmentScheme scheme) { this.scheme = scheme; }

    public int getSchemeVersion() { return schemeVersion; }
    public void setSchemeVersion(int schemeVersion) { this.schemeVersion = schemeVersion; }

    public EligibilityTier getEligibilityTier() { return eligibilityTier; }
    public void setEligibilityTier(EligibilityTier eligibilityTier) { this.eligibilityTier = eligibilityTier; }

    public String getMatchedRulesJson() { return matchedRulesJson; }
    public void setMatchedRulesJson(String matchedRulesJson) { this.matchedRulesJson = matchedRulesJson; }

    public String getMissingRequirementsJson() { return missingRequirementsJson; }
    public void setMissingRequirementsJson(String missingRequirementsJson) { this.missingRequirementsJson = missingRequirementsJson; }

    public String getRuleExplanation() { return ruleExplanation; }
    public void setRuleExplanation(String ruleExplanation) { this.ruleExplanation = ruleExplanation; }

    public Instant getEvaluatedAt() { return evaluatedAt; }
    public void setEvaluatedAt(Instant evaluatedAt) { this.evaluatedAt = evaluatedAt; }
}
