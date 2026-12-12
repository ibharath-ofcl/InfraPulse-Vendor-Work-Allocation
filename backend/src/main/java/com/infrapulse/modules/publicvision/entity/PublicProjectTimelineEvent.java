package com.infrapulse.modules.publicvision.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.publicvision.enums.PublicTimelineEventType;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "public_project_timeline_events")
public class PublicProjectTimelineEvent {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "public_profile_id", nullable = false)
    private PublicProjectProfile publicProfile;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", length = 40, nullable = false)
    private PublicTimelineEventType eventType;

    @Column(name = "event_date", nullable = false)
    private Instant eventDate;

    @Column(name = "title", length = 255, nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "source_label", length = 150, nullable = false)
    private String sourceLabel = "Verified Public Update";

    @Column(name = "is_published", nullable = false)
    private boolean published = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_user_id")
    private User createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public PublicProjectTimelineEvent() {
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

    public PublicProjectProfile getPublicProfile() { return publicProfile; }
    public void setPublicProfile(PublicProjectProfile publicProfile) { this.publicProfile = publicProfile; }

    public PublicTimelineEventType getEventType() { return eventType; }
    public void setEventType(PublicTimelineEventType eventType) { this.eventType = eventType; }

    public Instant getEventDate() { return eventDate; }
    public void setEventDate(Instant eventDate) { this.eventDate = eventDate; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getSourceLabel() { return sourceLabel; }
    public void setSourceLabel(String sourceLabel) { this.sourceLabel = sourceLabel; }

    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }

    public User getCreatedBy() { return createdBy; }
    public void setCreatedBy(User createdBy) { this.createdBy = createdBy; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
