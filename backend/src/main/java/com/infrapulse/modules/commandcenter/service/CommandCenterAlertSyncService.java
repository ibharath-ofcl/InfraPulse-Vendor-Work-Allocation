package com.infrapulse.modules.commandcenter.service;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.commandcenter.entity.AlertAcknowledgement;
import com.infrapulse.modules.commandcenter.entity.OperationalAlert;
import com.infrapulse.modules.commandcenter.enums.AlertActionType;
import com.infrapulse.modules.commandcenter.enums.AlertCategory;
import com.infrapulse.modules.commandcenter.enums.AlertSeverity;
import com.infrapulse.modules.commandcenter.enums.AlertStatus;
import com.infrapulse.modules.commandcenter.repository.OperationalAlertRepository;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.quality.entity.QualityAssessment;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.enums.ReleaseStatus;
import com.infrapulse.modules.workdependency.dto.BlockedDependencyDetail;
import com.infrapulse.modules.workdependency.service.WorkDependencyService;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerCertification;
import com.infrapulse.modules.workertrust.entity.WorkerIncident;
import com.infrapulse.modules.workertrust.entity.WorkerSiteAccess;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.IncidentStatus;
import com.infrapulse.modules.workertrust.enums.SiteAccessStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;

/**
 * Synchronizes persistent operational_alerts from actual database records across
 * InfraPulse modules without overwriting human ACKNOWLEDGED / RESOLVED decisions.
 * Supports read-only computation (zero DB writes on GET) and explicit/scheduled persistence.
 */
@Service
public class CommandCenterAlertSyncService {

    public static String deterministicAlertId(String alertCode) {
        return UUID.nameUUIDFromBytes(("INFRAPULSE:ALERT:" + alertCode).getBytes(StandardCharsets.UTF_8)).toString();
    }

    private final OperationalAlertRepository alertRepository;
    private final UserRepository userRepository;
    private final WorkDependencyService workDependencyService;
    private final WorkerVendorAssociationRepository workerVendorRepo;

    public CommandCenterAlertSyncService(
        OperationalAlertRepository alertRepository,
        UserRepository userRepository,
        WorkDependencyService workDependencyService,
        WorkerVendorAssociationRepository workerVendorRepo
    ) {
        this.alertRepository = alertRepository;
        this.userRepository = userRepository;
        this.workDependencyService = workDependencyService;
        this.workerVendorRepo = workerVendorRepo;
    }

    public List<OperationalAlert> computeAlertsReadOnly(
        List<Project> projects,
        List<WorkAssignment> assignments,
        List<QualityAssessment> assessments,
        List<ProjectMilestone> milestones,
        List<Worker> workers,
        List<WorkerCertification> certifications,
        List<WorkerIncident> incidents,
        List<WorkerSiteAccess> siteAccessLogs
    ) {
        return evaluateAndOptionallyPersistAlerts(
            false, projects, assignments, assessments, milestones, workers, certifications, incidents, siteAccessLogs
        );
    }

    public List<OperationalAlert> synchronizeAllAlerts(
        List<Project> projects,
        List<WorkAssignment> assignments,
        List<QualityAssessment> assessments,
        List<ProjectMilestone> milestones,
        List<Worker> workers,
        List<WorkerCertification> certifications,
        List<WorkerIncident> incidents,
        List<WorkerSiteAccess> siteAccessLogs
    ) {
        return evaluateAndOptionallyPersistAlerts(
            true, projects, assignments, assessments, milestones, workers, certifications, incidents, siteAccessLogs
        );
    }

    private List<OperationalAlert> evaluateAndOptionallyPersistAlerts(
        boolean persist,
        List<Project> projects,
        List<WorkAssignment> assignments,
        List<QualityAssessment> assessments,
        List<ProjectMilestone> milestones,
        List<Worker> workers,
        List<WorkerCertification> certifications,
        List<WorkerIncident> incidents,
        List<WorkerSiteAccess> siteAccessLogs
    ) {
        LocalDate today = LocalDate.now();
        User fallbackAdmin = userRepository.findByRole(UserRole.PLATFORM_ADMIN).stream().findFirst().orElse(null);

        Map<String, OperationalAlert> existingByCode = new HashMap<>();
        for (OperationalAlert existing : alertRepository.findAll()) {
            existingByCode.put(existing.getAlertCode(), existing);
        }

        // Map worker -> active vendor for alert attribution
        Map<String, Vendor> vendorByWorkerId = new HashMap<>();
        for (WorkerVendorAssociation assoc : workerVendorRepo.findAll()) {
            if ("ACTIVE".equalsIgnoreCase(assoc.getAssociationStatus()) && assoc.getWorker() != null && assoc.getVendor() != null) {
                vendorByWorkerId.putIfAbsent(assoc.getWorker().getId(), assoc.getVendor());
            }
        }

        // 1. Project schedule delays
        for (Project project : projects) {
            if (project.getStatus() == ProjectStatus.COMPLETED || project.getStatus() == ProjectStatus.CANCELLED) {
                continue;
            }
            if (project.getTargetEndDate() != null && project.getTargetEndDate().isBefore(today)) {
                String code = "PRJ-DLY-" + project.getId();
                User owner = project.getProjectManager() != null ? project.getProjectManager() : fallbackAdmin;
                long overdueDays = java.time.temporal.ChronoUnit.DAYS.between(project.getTargetEndDate(), today);
                upsertAlert(
                    persist,
                    existingByCode, code,
                    AlertCategory.PROJECT_DELAY,
                    overdueDays > 30 ? AlertSeverity.CRITICAL : AlertSeverity.HIGH,
                    "PROJECT_PORTFOLIO",
                    "Project Schedule Overdue: " + project.getProjectCode(),
                    project.getProjectName() + " passed target completion date (" + project.getTargetEndDate() + ") by " + overdueDays + " days.",
                    project, null, null, null, "PROJECT", project.getId(), owner
                );
            }
        }

        // 2. Work dependency conflicts
        for (WorkAssignment assignment : assignments) {
            if (assignment.getStatus() == AssignmentStatus.COMPLETED || assignment.getStatus() == AssignmentStatus.CANCELLED) {
                continue;
            }
            List<BlockedDependencyDetail> blockers = workDependencyService.evaluateDependencies(
                assignment.getProject().getId(),
                assignment.getWorkZone().getId(),
                assignment.getWorkType(),
                assignment.getWorkZone().getZoneName()
            );
            if (!blockers.isEmpty() || assignment.getReleaseStatus() == ReleaseStatus.REJECTED) {
                String code = "DEP-" + assignment.getId();
                String blockerMsg = !blockers.isEmpty()
                    ? blockers.get(0).reason()
                    : "Prerequisite release was rejected for assignment " + assignment.getAssignmentCode();
                User owner = assignment.getProject().getProjectManager() != null ? assignment.getProject().getProjectManager() : fallbackAdmin;
                upsertAlert(
                    persist,
                    existingByCode, code,
                    AlertCategory.DEPENDENCY_CONFLICT,
                    AlertSeverity.HIGH,
                    "WORK_DEPENDENCY",
                    "Dependency Block: " + assignment.getAssignmentCode(),
                    blockerMsg,
                    assignment.getProject(), assignment.getWorkZone(), assignment.getVendor(), assignment,
                    "WORK_ASSIGNMENT", assignment.getId(), owner
                );
            }
        }

        // 3. Repeated quality inspection failures (2+ failed assessments per vendor)
        Map<String, List<QualityAssessment>> failedByVendor = new HashMap<>();
        for (QualityAssessment qa : assessments) {
            if (qa.getStatus() == AssessmentStatus.FAIL && qa.getAssignment() != null && qa.getAssignment().getVendor() != null) {
                failedByVendor.computeIfAbsent(qa.getAssignment().getVendor().getId(), k -> new ArrayList<>()).add(qa);
            }
        }
        for (Map.Entry<String, List<QualityAssessment>> entry : failedByVendor.entrySet()) {
            List<QualityAssessment> vendorFails = entry.getValue();
            if (vendorFails.size() >= 2) {
                QualityAssessment latest = vendorFails.get(0);
                WorkAssignment a = latest.getAssignment();
                String code = "QA-REP-" + entry.getKey();
                User owner = a.getProject().getProjectManager() != null ? a.getProject().getProjectManager() : fallbackAdmin;
                upsertAlert(
                    persist,
                    existingByCode, code,
                    AlertCategory.REPEATED_QUALITY_FAILURE,
                    AlertSeverity.CRITICAL,
                    "QUALITY_ASSURANCE",
                    "Repeated QA Failures: " + a.getVendor().getCompanyName(),
                    vendorFails.size() + " quality assessments recorded as FAIL across contractor packages.",
                    a.getProject(), a.getWorkZone(), a.getVendor(), a,
                    "QUALITY_ASSESSMENT", latest.getId(), owner
                );
            }
        }

        // 4. Delayed or verification-failed milestones
        for (ProjectMilestone ms : milestones) {
            if (ms.getStatus().isTerminal() || ms.getStatus() == MilestoneStatus.PAID || ms.getStatus() == MilestoneStatus.PAYMENT_APPROVED) {
                continue;
            }
            boolean delayed = ms.getPlannedEndDate() != null && ms.getPlannedEndDate().isBefore(today);
            boolean failed = ms.getStatus() == MilestoneStatus.VERIFICATION_FAILED;
            if (delayed || failed) {
                String code = "MS-DLY-" + ms.getId();
                User owner = ms.getProject().getProjectManager() != null ? ms.getProject().getProjectManager() : fallbackAdmin;
                String msg = failed
                    ? "Milestone " + ms.getMilestoneCode() + " (" + ms.getName() + ") failed verification eligibility."
                    : "Milestone " + ms.getMilestoneCode() + " (" + ms.getName() + ") passed planned end date " + ms.getPlannedEndDate() + ".";
                upsertAlert(
                    persist,
                    existingByCode, code,
                    AlertCategory.DELAYED_MILESTONE,
                    failed ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
                    "FINANCE_MILESTONES",
                    "Milestone Attention: " + ms.getMilestoneCode(),
                    msg,
                    ms.getProject(), null, ms.getVendor(), null,
                    "PROJECT_MILESTONE", ms.getId(), owner
                );
            }
        }

        // 5. Open WorkerTrust safety incidents
        for (WorkerIncident inc : incidents) {
            if (inc.getIncidentStatus() == IncidentStatus.RESOLVED || inc.getIncidentStatus() == IncidentStatus.CLOSED) {
                continue;
            }
            String code = "WT-INC-" + inc.getId();
            AlertSeverity sev = switch (inc.getSeverity()) {
                case CRITICAL -> AlertSeverity.CRITICAL;
                case HIGH -> AlertSeverity.HIGH;
                case MEDIUM -> AlertSeverity.MEDIUM;
                case LOW -> AlertSeverity.LOW;
            };
            Vendor v = inc.getWorker() != null ? vendorByWorkerId.get(inc.getWorker().getId()) : null;
            User owner = inc.getAssignedInvestigator() != null ? inc.getAssignedInvestigator()
                : (inc.getProject() != null && inc.getProject().getProjectManager() != null ? inc.getProject().getProjectManager() : fallbackAdmin);
            upsertAlert(
                persist,
                existingByCode, code,
                AlertCategory.SAFETY_INCIDENT,
                sev,
                "WORKERTRUST_SAFETY",
                "Open Safety Incident: " + inc.getIncidentReference(),
                inc.getDescription(),
                inc.getProject(), inc.getWorkZone(), v, null,
                "WORKER_INCIDENT", inc.getId(), owner
            );
        }

        // 6. Expired WorkerTrust certifications
        for (WorkerCertification cert : certifications) {
            if (cert.getExpiryDate() != null && cert.getExpiryDate().isBefore(today) && cert.getWorker() != null && !cert.getWorker().isArchived()) {
                String code = "WT-CERT-" + cert.getId();
                Vendor v = vendorByWorkerId.get(cert.getWorker().getId());
                upsertAlert(
                    persist,
                    existingByCode, code,
                    AlertCategory.EXPIRED_CERTIFICATION,
                    AlertSeverity.HIGH,
                    "WORKERTRUST_CERTS",
                    "Expired Certification: " + cert.getWorker().getWorkerCode(),
                    cert.getCertificationType() + " expired on " + cert.getExpiryDate() + " for worker " + cert.getWorker().getFullName() + ".",
                    null, null, v, null,
                    "WORKER_CERTIFICATION", cert.getId(), fallbackAdmin
                );
            }
        }

        // 7. Blocked site entry attempts
        for (WorkerSiteAccess access : siteAccessLogs) {
            if (access.getAccessStatus() == SiteAccessStatus.BLOCK_ENTRY) {
                String code = "WT-ACC-" + access.getId();
                Vendor v = access.getWorker() != null ? vendorByWorkerId.get(access.getWorker().getId()) : null;
                User owner = access.getProject() != null && access.getProject().getProjectManager() != null
                    ? access.getProject().getProjectManager() : fallbackAdmin;
                upsertAlert(
                    persist,
                    existingByCode, code,
                    AlertCategory.WORKER_ACCESS_VIOLATION,
                    AlertSeverity.MEDIUM,
                    "WORKERTRUST_ACCESS",
                    "Site Entry Blocked: " + (access.getWorker() != null ? access.getWorker().getWorkerCode() : "Worker"),
                    "Gate access denied: " + (access.getBlockingReason() != null ? access.getBlockingReason() : "Policy compliance block"),
                    access.getProject(), access.getWorkZone(), v, null,
                    "WORKER_SITE_ACCESS", access.getId(), owner
                );
            }
        }

        // 8. Pending manager worker approvals
        for (Worker worker : workers) {
            if (!worker.isArchived() && worker.getCurrentStatus() == WorkerStatus.PENDING_REVIEW) {
                String code = "PM-WKR-" + worker.getId();
                Vendor v = vendorByWorkerId.get(worker.getId());
                upsertAlert(
                    persist,
                    existingByCode, code,
                    AlertCategory.PENDING_APPROVAL,
                    AlertSeverity.LOW,
                    "WORKERTRUST_APPROVAL",
                    "Worker Approval Pending: " + worker.getWorkerCode(),
                    worker.getFullName() + " has completed submission and is awaiting Project Manager approval.",
                    null, null, v, null,
                    "WORKER", worker.getId(), fallbackAdmin
                );
            }
        }

        return persist ? alertRepository.findAll() : new ArrayList<>(existingByCode.values());
    }

    private void upsertAlert(
        boolean persist,
        Map<String, OperationalAlert> existingByCode,
        String alertCode,
        AlertCategory category,
        AlertSeverity severity,
        String sourceModule,
        String title,
        String message,
        Project project,
        WorkZone workZone,
        Vendor vendor,
        WorkAssignment assignment,
        String referenceType,
        String referenceId,
        User responsibleUser
    ) {
        OperationalAlert existing = existingByCode.get(alertCode);
        if (existing != null) {
            if (existing.getStatus() == AlertStatus.OPEN) {
                boolean changed = !Objects.equals(existing.getMessage(), message)
                    || existing.getSeverity() != severity;
                if (changed && persist) {
                    existing.setSeverity(severity);
                    existing.setTitle(title);
                    existing.setMessage(message);
                    alertRepository.save(existing);
                }
            }
            return;
        }

        OperationalAlert created = new OperationalAlert();
        created.setId(deterministicAlertId(alertCode));
        created.setAlertCode(alertCode);
        created.setAlertCategory(category);
        created.setSeverity(severity);
        created.setSourceModule(sourceModule);
        created.setTitle(title);
        created.setMessage(message);
        created.setProject(project);
        created.setWorkZone(workZone);
        created.setVendor(vendor);
        created.setAssignment(assignment);
        created.setReferenceType(referenceType);
        created.setReferenceId(referenceId);
        created.setResponsibleUser(responsibleUser);
        created.setStatus(AlertStatus.OPEN);

        if (responsibleUser != null) {
            created.getAcknowledgements().add(
                new AlertAcknowledgement(created, responsibleUser, AlertActionType.GENERATED, "Alert generated from database state check.")
            );
        }

        OperationalAlert resolved = persist ? alertRepository.save(created) : created;
        existingByCode.put(alertCode, resolved);
    }
}
