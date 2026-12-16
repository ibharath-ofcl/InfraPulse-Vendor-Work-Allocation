package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.evidence.model.GeofenceStatus;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;
import com.infrapulse.modules.workzone.entity.WorkZone;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "worker_kyc_sessions")
public class WorkerKycSession {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "session_reference", length = 64, nullable = false, unique = true)
    private String sessionReference;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false)
    private Worker worker;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_zone_id", nullable = false)
    private WorkZone workZone;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "shift_id", nullable = false)
    private WorkerShift shift;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "consent_id")
    private WorkerVerificationConsent consent;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "challenge_id")
    private WorkerVerificationChallenge challenge;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "initiated_by")
    private User initiatedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 40, nullable = false)
    private KycAuthorizationStatus status = KycAuthorizationStatus.PENDING;

    @Column(name = "gps_lat")
    private Double gpsLat;

    @Column(name = "gps_lng")
    private Double gpsLng;

    @Column(name = "gps_accuracy")
    private Double gpsAccuracy;

    @Enumerated(EnumType.STRING)
    @Column(name = "geofence_status", length = 40, nullable = false)
    private GeofenceStatus geofenceStatus = GeofenceStatus.UNVERIFIED_NO_GPS;

    @Column(name = "distance_meters")
    private Double distanceMeters;

    @Column(name = "geofence_message", length = 500)
    private String geofenceMessage;

    @Column(name = "capture_metadata_json", columnDefinition = "TEXT")
    private String captureMetadataJson;

    @Column(name = "manual_review_requested", nullable = false)
    private boolean manualReviewRequested = false;

    @Column(name = "failure_summary", columnDefinition = "TEXT")
    private String failureSummary;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    public WorkerKycSession() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
        this.status = KycAuthorizationStatus.PENDING;
        this.geofenceStatus = GeofenceStatus.UNVERIFIED_NO_GPS;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = Instant.now();
        if (status == null) status = KycAuthorizationStatus.PENDING;
        if (geofenceStatus == null) geofenceStatus = GeofenceStatus.UNVERIFIED_NO_GPS;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getSessionReference() { return sessionReference; }
    public void setSessionReference(String sessionReference) { this.sessionReference = sessionReference; }

    public Worker getWorker() { return worker; }
    public void setWorker(Worker worker) { this.worker = worker; }

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }

    public WorkZone getWorkZone() { return workZone; }
    public void setWorkZone(WorkZone workZone) { this.workZone = workZone; }

    public WorkerShift getShift() { return shift; }
    public void setShift(WorkerShift shift) { this.shift = shift; }

    public WorkerVerificationConsent getConsent() { return consent; }
    public void setConsent(WorkerVerificationConsent consent) { this.consent = consent; }

    public WorkerVerificationChallenge getChallenge() { return challenge; }
    public void setChallenge(WorkerVerificationChallenge challenge) { this.challenge = challenge; }

    public User getInitiatedBy() { return initiatedBy; }
    public void setInitiatedBy(User initiatedBy) { this.initiatedBy = initiatedBy; }

    public KycAuthorizationStatus getStatus() { return status; }
    public void setStatus(KycAuthorizationStatus status) { this.status = status; }

    public Double getGpsLat() { return gpsLat; }
    public void setGpsLat(Double gpsLat) { this.gpsLat = gpsLat; }

    public Double getGpsLng() { return gpsLng; }
    public void setGpsLng(Double gpsLng) { this.gpsLng = gpsLng; }

    public Double getGpsAccuracy() { return gpsAccuracy; }
    public void setGpsAccuracy(Double gpsAccuracy) { this.gpsAccuracy = gpsAccuracy; }

    public GeofenceStatus getGeofenceStatus() { return geofenceStatus; }
    public void setGeofenceStatus(GeofenceStatus geofenceStatus) { this.geofenceStatus = geofenceStatus; }

    public Double getDistanceMeters() { return distanceMeters; }
    public void setDistanceMeters(Double distanceMeters) { this.distanceMeters = distanceMeters; }

    public String getGeofenceMessage() { return geofenceMessage; }
    public void setGeofenceMessage(String geofenceMessage) { this.geofenceMessage = geofenceMessage; }

    public String getCaptureMetadataJson() { return captureMetadataJson; }
    public void setCaptureMetadataJson(String captureMetadataJson) { this.captureMetadataJson = captureMetadataJson; }

    public boolean isManualReviewRequested() { return manualReviewRequested; }
    public void setManualReviewRequested(boolean manualReviewRequested) { this.manualReviewRequested = manualReviewRequested; }

    public String getFailureSummary() { return failureSummary; }
    public void setFailureSummary(String failureSummary) { this.failureSummary = failureSummary; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
