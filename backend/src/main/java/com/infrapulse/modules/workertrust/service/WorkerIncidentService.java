package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workertrust.dto.ReportIncidentRequest;
import com.infrapulse.modules.workertrust.dto.ResolveIncidentRequest;
import com.infrapulse.modules.workertrust.dto.WorkerIncidentDto;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerIncident;
import com.infrapulse.modules.workertrust.entity.WorkerNotification;
import com.infrapulse.modules.workertrust.enums.IncidentSeverity;
import com.infrapulse.modules.workertrust.enums.IncidentStatus;
import com.infrapulse.modules.workertrust.repository.WorkerIncidentRepository;
import com.infrapulse.modules.workertrust.repository.WorkerNotificationRepository;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.TenantAccessGuard;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class WorkerIncidentService {

    private final WorkerIncidentRepository incidentRepository;
    private final WorkerRepository workerRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final WorkerNotificationRepository notificationRepository;
    private final WorkerService workerService;
    private final AuditService auditService;

    private WorkerDocumentStorageService storageService;
    private WorkerNotificationService notificationService;
    private TenantAccessGuard tenantAccessGuard;
    private WorkerVendorAssociationRepository associationRepository;

    public WorkerIncidentService(
        WorkerIncidentRepository incidentRepository,
        WorkerRepository workerRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        WorkerNotificationRepository notificationRepository,
        WorkerService workerService,
        AuditService auditService
    ) {
        this.incidentRepository = incidentRepository;
        this.workerRepository = workerRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.notificationRepository = notificationRepository;
        this.workerService = workerService;
        this.auditService = auditService;
    }

    @Autowired(required = false)
    public void setStorageService(WorkerDocumentStorageService storageService) {
        this.storageService = storageService;
    }

    @Autowired(required = false)
    public void setNotificationService(WorkerNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Autowired(required = false)
    public void setAssociationRepository(WorkerVendorAssociationRepository associationRepository) {
        this.associationRepository = associationRepository;
    }

    @Transactional
    public WorkerIncidentDto reportIncident(ReportIncidentRequest request, User reporter) {
        Long seq = incidentRepository.getNextIncidentSequence();
        int year = LocalDate.now().getYear();
        String ref = String.format("INC-%d-%04d", year, seq);

        Project project = null;
        if (request.projectId() != null && !request.projectId().isBlank()) {
            project = projectRepository.findById(request.projectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + request.projectId()));
        }

        WorkZone workZone = null;
        if (request.workZoneId() != null && !request.workZoneId().isBlank()) {
            workZone = workZoneRepository.findById(request.workZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + request.workZoneId()));
            if (project != null && !workZone.getProject().getId().equals(project.getId())) {
                throw new BadRequestException("Work zone does not belong to specified project");
            }
            if (project == null) {
                project = workZone.getProject();
            }
        }

        Worker worker = null;
        if (request.workerId() != null && !request.workerId().isBlank()) {
            worker = workerRepository.findById(request.workerId())
                .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + request.workerId()));
        }

        if (reporter != null && (reporter.getRole() == UserRole.VENDOR || reporter.getRole() == UserRole.PROJECT_MANAGER)) {
            if (worker != null) {
                workerService.assertVendorOwnershipIfVendor(worker, reporter);
            }
            if (project != null && tenantAccessGuard != null) {
                tenantAccessGuard.assertCanAccessProject(project, reporter, false, false);
            }
        }

        WorkerIncident incident = new WorkerIncident(
            ref,
            project,
            workZone,
            worker,
            request.incidentType(),
            request.severity(),
            request.description().trim(),
            reporter
        );
        incident.setImmediateActionTaken(request.immediateActionTaken());
        incident.setEvidenceReference(request.evidenceReference());
        incident.setInvolvedWorkerIds(request.involvedWorkerIds());
        incident.setIncidentStatus(IncidentStatus.REPORTED);
        WorkerIncident saved = incidentRepository.save(incident);

        String message = String.format("Safety Incident [%s] (%s / %s) reported on Project %s: %s",
            ref,
            request.incidentType(),
            request.severity(),
            project != null ? project.getProjectCode() : "GENERAL",
            request.description());

        if (project != null && project.getProjectManager() != null) {
            notificationRepository.save(new WorkerNotification(
                project.getProjectManager(),
                "SAFETY_INCIDENT_REPORTED",
                message,
                "INCIDENT",
                saved.getId()
            ));
        }

        if (notificationService != null) {
            notificationService.notifyRoles(
                List.of(UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
                "SAFETY_INCIDENT_REPORTED",
                message,
                "INCIDENT",
                saved.getId()
            );
        }

        auditService.recordEvent(
            reporter.getId(),
            "SAFETY_INCIDENT_REPORTED",
            "WORKER_INCIDENT",
            saved.getId(),
            String.format("Incident %s reported with severity %s on Project %s",
                ref, request.severity(), project != null ? project.getProjectCode() : "N/A"),
            "SAFETY_INCIDENT"
        );

        return workerService.toIncidentDto(saved);
    }

    @Transactional
    public WorkerIncidentDto attachIncidentEvidence(String incidentId, MultipartFile file, User uploader) {
        if (storageService == null) {
            throw new BadRequestException("Document vault storage unavailable");
        }
        WorkerIncident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new ResourceNotFoundException("Incident not found with ID: " + incidentId));
        assertCanModifyIncident(incident, uploader);

        WorkerDocumentStorageService.StoredDocument stored = storageService.storeDocument(
            file, incident.getIncidentReference(), false, 10
        );
        incident.setEvidenceReference("/api/v1/workertrust/incidents/" + incident.getId() + "/evidence?key=" + stored.storageKey());
        incident.setEvidenceReference("vault://workertrust/" + stored.storageKey());
        WorkerIncident saved = incidentRepository.save(incident);

        auditService.recordEvent(
            uploader.getId(),
            "SAFETY_INCIDENT_EVIDENCE_UPLOADED",
            "WORKER_INCIDENT",
            incident.getId(),
            "Supporting evidence attached for incident " + incident.getIncidentReference() + " (" + stored.originalFilename() + ")",
            "INCIDENT_EVIDENCE"
        );

        return workerService.toIncidentDto(saved);
    }

    @Transactional
    public WorkerIncidentDto resolveIncident(String incidentId, ResolveIncidentRequest request, User investigator) {
        WorkerIncident incident = incidentRepository.findById(incidentId)
            .orElseThrow(() -> new ResourceNotFoundException("Incident not found with ID: " + incidentId));
        if (investigator != null && investigator.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null && incident.getProject() != null) {
            tenantAccessGuard.assertCanAccessProject(incident.getProject(), investigator, false, false);
        }

        incident.setIncidentStatus(request.incidentStatus());
        incident.setResolution(request.resolution().trim());
        incident.setAssignedInvestigator(investigator);
        if (request.incidentStatus() == IncidentStatus.RESOLVED || request.incidentStatus() == IncidentStatus.CLOSED) {
            incident.setResolvedAt(Instant.now());
        }
        WorkerIncident updated = incidentRepository.save(incident);

        if (notificationService != null && incident.getReportedBy() != null) {
            notificationService.notifyUser(
                incident.getReportedBy(),
                "SAFETY_INCIDENT_UPDATED",
                String.format("Incident %s marked %s: %s",
                    incident.getIncidentReference(), request.incidentStatus().name(), request.resolution()),
                "INCIDENT",
                incident.getId()
            );
        }

        auditService.recordEvent(
            investigator.getId(),
            "SAFETY_INCIDENT_RESOLVED",
            "WORKER_INCIDENT",
            incident.getId(),
            String.format("Incident %s updated to status %s with resolution: %s",
                incident.getIncidentReference(), request.incidentStatus(), request.resolution()),
            "INCIDENT_RESOLUTION"
        );

        return workerService.toIncidentDto(updated);
    }

    @Transactional(readOnly = true)
    public Page<WorkerIncidentDto> listIncidents(
        IncidentStatus status,
        IncidentSeverity severity,
        String projectId,
        int page,
        int size
    ) {
        return listIncidents(status, severity, projectId, page, size, null);
    }

    @Transactional(readOnly = true)
    public Page<WorkerIncidentDto> listIncidents(
        IncidentStatus status,
        IncidentSeverity severity,
        String projectId,
        int page,
        int size,
        User currentUser
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "reportedAt"));
        if (projectId != null && !projectId.isBlank() && currentUser != null && tenantAccessGuard != null) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, currentUser, true, true);
        }

        if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            Optional<Vendor> callerVendor = tenantAccessGuard != null
                ? tenantAccessGuard.findVendorOptional(currentUser)
                : Optional.empty();
            Set<String> workerIds = (callerVendor.isPresent() && associationRepository != null)
                ? associationRepository.findByVendorId(callerVendor.get().getId()).stream()
                    .filter(a -> "ACTIVE".equalsIgnoreCase(a.getAssociationStatus()))
                    .map(a -> a.getWorker().getId())
                    .collect(Collectors.toSet())
                : Set.of();
            Set<String> vendorProjectIds = tenantAccessGuard != null
                ? tenantAccessGuard.resolveVendorAssociatedProjectIds(currentUser)
                : Set.of();

            Specification<WorkerIncident> spec = (root, query, cb) -> {
                List<Predicate> filters = new ArrayList<>();
                if (status != null) filters.add(cb.equal(root.get("incidentStatus"), status));
                if (severity != null) filters.add(cb.equal(root.get("severity"), severity));
                if (projectId != null && !projectId.isBlank()) {
                    filters.add(cb.equal(root.get("project").get("id"), projectId));
                }
                List<Predicate> scopeOrs = new ArrayList<>();
                scopeOrs.add(cb.equal(root.get("reportedBy").get("id"), currentUser.getId()));
                if (!workerIds.isEmpty()) {
                    scopeOrs.add(root.get("worker").get("id").in(workerIds));
                }
                if (!vendorProjectIds.isEmpty()) {
                    scopeOrs.add(root.get("project").get("id").in(vendorProjectIds));
                }
                filters.add(cb.or(scopeOrs.toArray(new Predicate[0])));
                return cb.and(filters.toArray(new Predicate[0]));
            };
            return incidentRepository.findAll(spec, pageable).map(workerService::toIncidentDto);
        }

        if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            Set<String> managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(currentUser);
            Specification<WorkerIncident> spec = (root, query, cb) -> {
                List<Predicate> filters = new ArrayList<>();
                if (status != null) filters.add(cb.equal(root.get("incidentStatus"), status));
                if (severity != null) filters.add(cb.equal(root.get("severity"), severity));
                if (projectId != null && !projectId.isBlank()) {
                    filters.add(cb.equal(root.get("project").get("id"), projectId));
                }
                Predicate reporterMatch = cb.equal(root.get("reportedBy").get("id"), currentUser.getId());
                if (managedProjectIds.isEmpty()) {
                    filters.add(reporterMatch);
                } else {
                    filters.add(cb.or(reporterMatch, root.get("project").get("id").in(managedProjectIds)));
                }
                return cb.and(filters.toArray(new Predicate[0]));
            };
            return incidentRepository.findAll(spec, pageable).map(workerService::toIncidentDto);
        }

        return incidentRepository.findAllWithFilters(status, severity, projectId, PageRequest.of(page, size))
            .map(workerService::toIncidentDto);
    }

    private void assertCanModifyIncident(WorkerIncident incident, User actor) {
        if (actor == null) {
            return;
        }
        if (actor.getRole() == UserRole.VENDOR) {
            boolean isReporter = incident.getReportedBy() != null && incident.getReportedBy().getId().equals(actor.getId());
            if (incident.getWorker() != null) {
                workerService.assertVendorOwnershipIfVendor(incident.getWorker(), actor);
            }
            if (!isReporter) {
                boolean onVendorProject = incident.getProject() != null
                    && tenantAccessGuard != null
                    && tenantAccessGuard.canAccessProject(incident.getProject(), actor, false, false);
                boolean workerOwned = incident.getWorker() != null;
                if (!onVendorProject && !workerOwned) {
                    throw new ForbiddenException("Access denied: Incident belongs to another contractor scope.");
                }
            }
        } else if (actor.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null && incident.getProject() != null) {
            tenantAccessGuard.assertCanAccessProject(incident.getProject(), actor, false, false);
        }
    }
}
