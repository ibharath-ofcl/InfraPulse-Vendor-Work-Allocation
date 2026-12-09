package com.infrapulse.modules.publicvision.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;
import com.infrapulse.modules.publicvision.enums.PublicPublicationStatus;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "public_project_profiles")
public class PublicProjectProfile {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false, unique = true)
    private Project project;

    @Column(name = "public_code", length = 64, nullable = false, unique = true)
    private String publicCode;

    @Enumerated(EnumType.STRING)
    @Column(name = "publication_status", length = 32, nullable = false)
    private PublicPublicationStatus publicationStatus = PublicPublicationStatus.DRAFT;

    @Column(name = "public_title", length = 255, nullable = false)
    private String publicTitle;

    @Column(name = "public_summary", columnDefinition = "TEXT")
    private String publicSummary;

    @Column(name = "public_authority", length = 255)
    private String publicAuthority;

    @Column(name = "city_locality", length = 150)
    private String cityLocality;

    @Column(name = "public_category", length = 80, nullable = false)
    private String publicCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "public_status_override", length = 32)
    private PublicProjectStatus publicStatusOverride;

    @Column(name = "is_featured", nullable = false)
    private boolean featured = false;

    @Column(name = "featured_rank")
    private Integer featuredRank;

    @Column(name = "is_demonstration", nullable = false)
    private boolean demonstration = false;

    @Column(name = "show_budget", nullable = false)
    private boolean showBudget = false;

    @Column(name = "progress_disclosure_note", length = 500)
    private String progressDisclosureNote;

    @Column(name = "hero_media_code", length = 64)
    private String heroMediaCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submitted_by_user_id")
    private User submittedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approved_by_user_id")
    private User approvedBy;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "last_verified_at")
    private Instant lastVerifiedAt;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public PublicProjectProfile() {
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

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }

    public String getPublicCode() { return publicCode; }
    public void setPublicCode(String publicCode) { this.publicCode = publicCode; }

    public PublicPublicationStatus getPublicationStatus() { return publicationStatus; }
    public void setPublicationStatus(PublicPublicationStatus publicationStatus) { this.publicationStatus = publicationStatus; }

    public String getPublicTitle() { return publicTitle; }
    public void setPublicTitle(String publicTitle) { this.publicTitle = publicTitle; }

    public String getPublicSummary() { return publicSummary; }
    public void setPublicSummary(String publicSummary) { this.publicSummary = publicSummary; }

    public String getPublicAuthority() { return publicAuthority; }
    public void setPublicAuthority(String publicAuthority) { this.publicAuthority = publicAuthority; }

    public String getCityLocality() { return cityLocality; }
    public void setCityLocality(String cityLocality) { this.cityLocality = cityLocality; }

    public String getPublicCategory() { return publicCategory; }
    public void setPublicCategory(String publicCategory) { this.publicCategory = publicCategory; }

    public PublicProjectStatus getPublicStatusOverride() { return publicStatusOverride; }
    public void setPublicStatusOverride(PublicProjectStatus publicStatusOverride) { this.publicStatusOverride = publicStatusOverride; }

    public boolean isFeatured() { return featured; }
    public void setFeatured(boolean featured) { this.featured = featured; }

    public Integer getFeaturedRank() { return featuredRank; }
    public void setFeaturedRank(Integer featuredRank) { this.featuredRank = featuredRank; }

    public boolean isDemonstration() { return demonstration; }
    public void setDemonstration(boolean demonstration) { this.demonstration = demonstration; }

    public boolean isShowBudget() { return showBudget; }
    public void setShowBudget(boolean showBudget) { this.showBudget = showBudget; }

    public String getProgressDisclosureNote() { return progressDisclosureNote; }
    public void setProgressDisclosureNote(String progressDisclosureNote) { this.progressDisclosureNote = progressDisclosureNote; }

    public String getHeroMediaCode() { return heroMediaCode; }
    public void setHeroMediaCode(String heroMediaCode) { this.heroMediaCode = heroMediaCode; }

    public User getSubmittedBy() { return submittedBy; }
    public void setSubmittedBy(User submittedBy) { this.submittedBy = submittedBy; }

    public User getApprovedBy() { return approvedBy; }
    public void setApprovedBy(User approvedBy) { this.approvedBy = approvedBy; }

    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }

    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }

    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }

    public Instant getLastVerifiedAt() { return lastVerifiedAt; }
    public void setLastVerifiedAt(Instant lastVerifiedAt) { this.lastVerifiedAt = lastVerifiedAt; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
