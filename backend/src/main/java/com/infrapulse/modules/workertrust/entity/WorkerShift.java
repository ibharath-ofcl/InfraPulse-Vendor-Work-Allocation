package com.infrapulse.modules.workertrust.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workzone.entity.WorkZone;
import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "worker_shifts")
public class WorkerShift {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @Column(name = "shift_code", length = 50, nullable = false, unique = true)
    private String shiftCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_zone_id", nullable = false)
    private WorkZone workZone;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id")
    private Vendor vendor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_assignment_id")
    private WorkerProjectAssignment workerAssignment;

    @Column(name = "shift_name", length = 120, nullable = false)
    private String shiftName;

    @Column(name = "shift_date", nullable = false)
    private LocalDate shiftDate;

    @Column(name = "start_time", nullable = false)
    private Instant startTime;

    @Column(name = "end_time", nullable = false)
    private Instant endTime;

    @Column(name = "shift_status", length = 32, nullable = false)
    private String shiftStatus = "ACTIVE";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public WorkerShift() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
        this.shiftStatus = "ACTIVE";
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID().toString();
        if (createdAt == null) createdAt = Instant.now();
        if (shiftStatus == null) shiftStatus = "ACTIVE";
    }

    /**
     * Checks whether the shift is open for pre-shift verification or active execution at the given timestamp,
     * allowing a 30-minute early pre-shift check-in window before startTime while strictly blocking expired shifts.
     */
    public boolean isEligibleAt(Instant now) {
        if (!"ACTIVE".equalsIgnoreCase(shiftStatus) || startTime == null || endTime == null) {
            return false;
        }
        Instant windowStart = startTime.minusSeconds(1800);
        return !now.isBefore(windowStart) && !now.isAfter(endTime);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getShiftCode() { return shiftCode; }
    public void setShiftCode(String shiftCode) { this.shiftCode = shiftCode; }

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }

    public WorkZone getWorkZone() { return workZone; }
    public void setWorkZone(WorkZone workZone) { this.workZone = workZone; }

    public Vendor getVendor() { return vendor; }
    public void setVendor(Vendor vendor) { this.vendor = vendor; }

    public WorkerProjectAssignment getWorkerAssignment() { return workerAssignment; }
    public void setWorkerAssignment(WorkerProjectAssignment workerAssignment) { this.workerAssignment = workerAssignment; }

    public String getShiftName() { return shiftName; }
    public void setShiftName(String shiftName) { this.shiftName = shiftName; }

    public LocalDate getShiftDate() { return shiftDate; }
    public void setShiftDate(LocalDate shiftDate) { this.shiftDate = shiftDate; }

    public Instant getStartTime() { return startTime; }
    public void setStartTime(Instant startTime) { this.startTime = startTime; }

    public Instant getEndTime() { return endTime; }
    public void setEndTime(Instant endTime) { this.endTime = endTime; }

    public String getShiftStatus() { return shiftStatus; }
    public void setShiftStatus(String shiftStatus) { this.shiftStatus = shiftStatus; }

    public User getCreatedBy() { return createdBy; }
    public void setCreatedBy(User createdBy) { this.createdBy = createdBy; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
