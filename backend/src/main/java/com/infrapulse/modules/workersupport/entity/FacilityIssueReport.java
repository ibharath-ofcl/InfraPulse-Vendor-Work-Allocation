package com.infrapulse.modules.workersupport.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.evidence.entity.StoredFileObject;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workersupport.enums.FacilityIssueSeverity;
import com.infrapulse.modules.workersupport.enums.FacilityIssueStatus;
import com.infrapulse.modules.workersupport.enums.FacilityIssueType;
import com.infrapulse.modules.workzone.entity.WorkZone;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "facility_issue_reports")
public class FacilityIssueReport {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "issue_code", length = 64, nullable = false, unique = true)
    private String issueCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "facility_id", nullable = false)
    private EssentialFacility facility;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reported_by_worker_id")
    private Worker reportedByWorker;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reported_by_user_id")
    private User reportedByUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id")
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_zone_id")
    private WorkZone workZone;

    @Enumerated(EnumType.STRING)
    @Column(name = "issue_type", length = 48, nullable = false)
    private FacilityIssueType issueType;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", length = 24, nullable = false)
    private FacilityIssueSeverity severity = FacilityIssueSeverity.MEDIUM;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "evidence_file_id")
    private StoredFileObject evidenceFile;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 32, nullable = false)
    private FacilityIssueStatus status = FacilityIssueStatus.OPEN;

    @Column(name = "resolution_notes", columnDefinition = "TEXT")
    private String resolutionNotes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resolved_by_user_id")
    private User resolvedBy;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    public FacilityIssueReport() {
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

    public String getIssueCode() { return issueCode; }
    public void setIssueCode(String issueCode) { this.issueCode = issueCode; }

    public EssentialFacility getFacility() { return facility; }
    public void setFacility(EssentialFacility facility) { this.facility = facility; }

    public Worker getReportedByWorker() { return reportedByWorker; }
    public void setReportedByWorker(Worker reportedByWorker) { this.reportedByWorker = reportedByWorker; }

    public User getReportedByUser() { return reportedByUser; }
    public void setReportedByUser(User reportedByUser) { this.reportedByUser = reportedByUser; }

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }

    public WorkZone getWorkZone() { return workZone; }
    public void setWorkZone(WorkZone workZone) { this.workZone = workZone; }

    public FacilityIssueType getIssueType() { return issueType; }
    public void setIssueType(FacilityIssueType issueType) { this.issueType = issueType; }

    public FacilityIssueSeverity getSeverity() { return severity; }
    public void setSeverity(FacilityIssueSeverity severity) { this.severity = severity; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public StoredFileObject getEvidenceFile() { return evidenceFile; }
    public void setEvidenceFile(StoredFileObject evidenceFile) { this.evidenceFile = evidenceFile; }

    public FacilityIssueStatus getStatus() { return status; }
    public void setStatus(FacilityIssueStatus status) { this.status = status; }

    public String getResolutionNotes() { return resolutionNotes; }
    public void setResolutionNotes(String resolutionNotes) { this.resolutionNotes = resolutionNotes; }

    public User getResolvedBy() { return resolvedBy; }
    public void setResolvedBy(User resolvedBy) { this.resolvedBy = resolvedBy; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }
}
