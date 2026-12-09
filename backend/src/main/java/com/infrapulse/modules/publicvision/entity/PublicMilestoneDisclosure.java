package com.infrapulse.modules.publicvision.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.publicvision.enums.PublicProjectStatus;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "public_milestone_disclosures")
public class PublicMilestoneDisclosure {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "public_profile_id", nullable = false)
    private PublicProjectProfile publicProfile;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "milestone_id", nullable = false, unique = true)
    private ProjectMilestone milestone;

    @Column(name = "public_title", length = 255)
    private String publicTitle;

    @Column(name = "public_description", columnDefinition = "TEXT")
    private String publicDescription;

    @Enumerated(EnumType.STRING)
    @Column(name = "public_status_override", length = 32)
    private PublicProjectStatus publicStatusOverride;

    @Column(name = "display_order", nullable = false)
    private Integer displayOrder = 1;

    @Column(name = "is_published", nullable = false)
    private boolean published = false;

    @Column(name = "published_at")
    private Instant publishedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by_user_id")
    private User updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public PublicMilestoneDisclosure() {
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

    public PublicProjectProfile getPublicProfile() { return publicProfile; }
    public void setPublicProfile(PublicProjectProfile publicProfile) { this.publicProfile = publicProfile; }

    public ProjectMilestone getMilestone() { return milestone; }
    public void setMilestone(ProjectMilestone milestone) { this.milestone = milestone; }

    public String getPublicTitle() { return publicTitle; }
    public void setPublicTitle(String publicTitle) { this.publicTitle = publicTitle; }

    public String getPublicDescription() { return publicDescription; }
    public void setPublicDescription(String publicDescription) { this.publicDescription = publicDescription; }

    public PublicProjectStatus getPublicStatusOverride() { return publicStatusOverride; }
    public void setPublicStatusOverride(PublicProjectStatus publicStatusOverride) { this.publicStatusOverride = publicStatusOverride; }

    public Integer getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(Integer displayOrder) { this.displayOrder = displayOrder; }

    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }

    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }

    public User getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(User updatedBy) { this.updatedBy = updatedBy; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
