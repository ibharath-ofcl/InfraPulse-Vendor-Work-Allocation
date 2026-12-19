package com.infrapulse.modules.smartbid.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.smartbid.enums.CommitteeRole;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tender_evaluation_committee", uniqueConstraints = {
    @UniqueConstraint(name = "uk_committee_tender_user", columnNames = {"tender_id", "user_id"})
})
public class TenderEvaluationCommittee {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "committee_role", length = 50, nullable = false)
    private CommitteeRole committeeRole;

    @Column(name = "permissions")
    private String permissions;

    @Column(name = "conflict_of_interest_declared", nullable = false)
    private boolean conflictOfInterestDeclared = false;

    @Column(name = "coi_declaration_notes", columnDefinition = "TEXT")
    private String coiDeclarationNotes;

    @Column(name = "coi_declared_at")
    private Instant coiDeclaredAt;

    @Column(name = "assigned_at", nullable = false, updatable = false)
    private Instant assignedAt;

    public TenderEvaluationCommittee() {
        this.id = UUID.randomUUID().toString();
        this.assignedAt = Instant.now();
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (assignedAt == null) assignedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Tender getTender() { return tender; }
    public void setTender(Tender tender) { this.tender = tender; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public CommitteeRole getCommitteeRole() { return committeeRole; }
    public void setCommitteeRole(CommitteeRole committeeRole) { this.committeeRole = committeeRole; }
    public String getPermissions() { return permissions; }
    public void setPermissions(String permissions) { this.permissions = permissions; }
    public boolean isConflictOfInterestDeclared() { return conflictOfInterestDeclared; }
    public void setConflictOfInterestDeclared(boolean conflictOfInterestDeclared) { this.conflictOfInterestDeclared = conflictOfInterestDeclared; }
    public String getCoiDeclarationNotes() { return coiDeclarationNotes; }
    public void setCoiDeclarationNotes(String coiDeclarationNotes) { this.coiDeclarationNotes = coiDeclarationNotes; }
    public Instant getCoiDeclaredAt() { return coiDeclaredAt; }
    public void setCoiDeclaredAt(Instant coiDeclaredAt) { this.coiDeclaredAt = coiDeclaredAt; }
    public Instant getAssignedAt() { return assignedAt; }
    public void setAssignedAt(Instant assignedAt) { this.assignedAt = assignedAt; }
}
