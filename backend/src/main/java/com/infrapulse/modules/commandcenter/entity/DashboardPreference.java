package com.infrapulse.modules.commandcenter.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.project.entity.Project;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "dashboard_preferences")
public class DashboardPreference {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "default_project_id")
    private Project defaultProject;

    @Column(name = "auto_refresh_enabled", nullable = false)
    private boolean autoRefreshEnabled = true;

    @Column(name = "refresh_interval_seconds", nullable = false)
    private Integer refreshIntervalSeconds = 60;

    @Column(name = "compact_kpis", nullable = false)
    private boolean compactKpis = false;

    @Column(name = "preferred_map_layer", length = 50, nullable = false)
    private String preferredMapLayer = "STATUS";

    @Column(name = "saved_filters_json", columnDefinition = "TEXT")
    private String savedFiltersJson;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public DashboardPreference() {
        this.id = UUID.randomUUID().toString();
        this.updatedAt = Instant.now();
    }

    public DashboardPreference(User user) {
        this();
        this.user = user;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public Project getDefaultProject() { return defaultProject; }
    public void setDefaultProject(Project defaultProject) { this.defaultProject = defaultProject; }

    public boolean isAutoRefreshEnabled() { return autoRefreshEnabled; }
    public void setAutoRefreshEnabled(boolean autoRefreshEnabled) { this.autoRefreshEnabled = autoRefreshEnabled; }

    public Integer getRefreshIntervalSeconds() { return refreshIntervalSeconds; }
    public void setRefreshIntervalSeconds(Integer refreshIntervalSeconds) { this.refreshIntervalSeconds = refreshIntervalSeconds; }

    public boolean isCompactKpis() { return compactKpis; }
    public void setCompactKpis(boolean compactKpis) { this.compactKpis = compactKpis; }

    public String getPreferredMapLayer() { return preferredMapLayer; }
    public void setPreferredMapLayer(String preferredMapLayer) { this.preferredMapLayer = preferredMapLayer; }

    public String getSavedFiltersJson() { return savedFiltersJson; }
    public void setSavedFiltersJson(String savedFiltersJson) { this.savedFiltersJson = savedFiltersJson; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
