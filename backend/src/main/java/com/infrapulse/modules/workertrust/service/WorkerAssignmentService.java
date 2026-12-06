package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.dto.AssignWorkerRequest;
import com.infrapulse.modules.workertrust.dto.WorkerAssignmentDto;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class WorkerAssignmentService {

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerCertificationRepository certificationRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final VendorRepository vendorRepository;
    private final AuditService auditService;

    private WorkerIdentityVerificationRepository verificationRepository;
    private WorkerConsentRepository consentRepository;
    private ProjectVendorRepository projectVendorRepository;

    public WorkerAssignmentService(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerCertificationRepository certificationRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerAccessSuspensionRepository suspensionRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        VendorRepository vendorRepository,
        AuditService auditService
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.certificationRepository = certificationRepository;
        this.assignmentRepository = assignmentRepository;
        this.suspensionRepository = suspensionRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.vendorRepository = vendorRepository;
        this.auditService = auditService;
    }

    @Autowired(required = false)
    public void setVerificationRepository(WorkerIdentityVerificationRepository verificationRepository) {
        this.verificationRepository = verificationRepository;
    }

    @Autowired(required = false)
    public void setConsentRepository(WorkerConsentRepository consentRepository) {
        this.consentRepository = consentRepository;
    }

    @Autowired(required = false)
    public void setProjectVendorRepository(ProjectVendorRepository projectVendorRepository) {
        this.projectVendorRepository = projectVendorRepository;
    }

    @Transactional
    public WorkerAssignmentDto assignWorker(String workerId, AssignWorkerRequest request, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));

        // 1. Worker approval & registration completeness check
        if (worker.getFullName() == null || worker.getFullName().isBlank() ||
            worker.getMobileNumber() == null || worker.getMobileNumber().isBlank()) {
            throw new BadRequestException("Worker registration is incomplete");
        }
        if (worker.getCurrentStatus() != WorkerStatus.APPROVED && worker.getCurrentStatus() != WorkerStatus.ASSIGNED) {
            throw new BadRequestException("Worker cannot be assigned unless APPROVED by Project Manager. Current status: " + worker.getCurrentStatus());
        }

        // 2. Active suspension check
        if (suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)) {
            throw new BadRequestException("Worker is currently SUSPENDED and cannot be assigned to project or site");
        }

        // 3. Identity verification completion check (block pending/rejected/expired/not submitted)
        if (verificationRepository != null) {
            List<WorkerIdentityVerification> verifs = verificationRepository.findByWorkerId(worker.getId());
            boolean hasVerified = verifs.stream().anyMatch(v -> v.getVerificationStatus() == VerificationStatus.VERIFIED);
            if (!verifs.isEmpty() && !hasVerified) {
                throw new BadRequestException("Required worker identity verification is pending or incomplete");
            }
        }

        // 4. Consent record check if repository available
        if (consentRepository != null) {
            List<WorkerConsent> consents = consentRepository.findByWorkerId(worker.getId());
            if (!consents.isEmpty() && consents.stream().noneMatch(c -> c.getWithdrawnAt() == null)) {
                throw new BadRequestException("Worker privacy consent has been withdrawn");
            }
        }

        // 5. Vendor association & Vendor IDOR check
        WorkerVendorAssociation assoc = associationRepository.findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE")
            .orElseThrow(() -> new BadRequestException("Worker has no active vendor association"));
        Vendor vendor = assoc.getVendor();

        if (currentUser.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found for user"));
            if (!callerVendor.getId().equals(vendor.getId())) {
                throw new ForbiddenException("Access denied: Worker is not associated with your vendor organization");
            }
        }

        // 6. Project & Work Zone validation
        Project project = projectRepository.findById(request.projectId())
            .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + request.projectId()));

        if (projectVendorRepository != null && currentUser.getRole() == UserRole.VENDOR &&
            !projectVendorRepository.hasActiveAssociation(project.getId(), vendor.getId())) {
            throw new BadRequestException("Vendor " + vendor.getCompanyName() + " is not actively associated with Project " + project.getProjectCode());
        }

        WorkZone workZone = workZoneRepository.findById(request.workZoneId())
            .orElseThrow(() -> new ResourceNotFoundException("Work Zone not found with ID: " + request.workZoneId()));

        if (!workZone.getProject().getId().equals(project.getId())) {
            throw new BadRequestException("Work Zone " + workZone.getZoneCode() + " does not belong to Project " + project.getProjectCode());
        }

        // 7. Date validation
        if (request.endDate().isBefore(request.startDate())) {
            throw new BadRequestException("Assignment end date cannot be earlier than start date");
        }

        // 8. Safety training & certification compliance (block any expired cert + enforce role-required certs)
        validateMandatoryCertifications(worker, request.requiredRole());

        // 9. Prevent conflicting overlapping active assignments
        List<WorkerProjectAssignment> existingAssignments = assignmentRepository.findByWorkerId(worker.getId());
        for (WorkerProjectAssignment existing : existingAssignments) {
            if (existing.getAssignmentStatus() == AssignmentStatus.ACTIVE) {
                boolean overlap = !request.startDate().isAfter(existing.getEndDate()) &&
                                  !request.endDate().isBefore(existing.getStartDate());
                if (overlap) {
                    throw new BadRequestException(String.format(
                        "Worker already has an active assignment on Project %s (%s to %s) overlapping with requested dates",
                        existing.getProject().getProjectCode(), existing.getStartDate(), existing.getEndDate()
                    ));
                }
            }
        }

        WorkerProjectAssignment assignment = new WorkerProjectAssignment(
            worker,
            project,
            workZone,
            vendor,
            request.startDate(),
            request.endDate(),
            request.requiredRole() != null ? request.requiredRole() : worker.getJobRole(),
            currentUser
        );
        WorkerProjectAssignment saved = assignmentRepository.save(assignment);

        worker.setCurrentStatus(WorkerStatus.ASSIGNED);
        workerRepository.save(worker);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_ASSIGNED_TO_ZONE",
            "WORKER_ASSIGNMENT",
            worker.getId(),
            String.format("Assigned worker %s to Project %s / Zone %s (%s to %s)",
                worker.getWorkerCode(), project.getProjectCode(), workZone.getZoneCode(), request.startDate(), request.endDate()),
            "ZONE_ASSIGNMENT"
        );

        return toDto(saved);
    }

    @Transactional
    public WorkerAssignmentDto cancelAssignment(String assignmentId, User currentUser) {
        WorkerProjectAssignment assignment = assignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new ResourceNotFoundException("Assignment not found with ID: " + assignmentId));

        if (currentUser.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found"));
            if (!callerVendor.getId().equals(assignment.getVendor().getId())) {
                throw new ForbiddenException("Access denied: Assignment belongs to another vendor");
            }
        }

        assignment.setAssignmentStatus(AssignmentStatus.CANCELLED);
        WorkerProjectAssignment updated = assignmentRepository.save(assignment);

        Worker worker = assignment.getWorker();
        boolean hasOtherActive = assignmentRepository.findActiveAssignmentForWorker(worker.getId(), LocalDate.now()).isPresent();
        if (!hasOtherActive && worker.getCurrentStatus() == WorkerStatus.ASSIGNED) {
            worker.setCurrentStatus(WorkerStatus.APPROVED);
            workerRepository.save(worker);
        }

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_ASSIGNMENT_CANCELLED",
            "WORKER_ASSIGNMENT",
            worker.getId(),
            "Cancelled assignment " + assignmentId + " for worker " + worker.getWorkerCode(),
            "ASSIGNMENT_CANCELLED"
        );

        return toDto(updated);
    }

    private void validateMandatoryCertifications(Worker worker, String role) {
        List<WorkerCertification> certs = certificationRepository.findByWorkerId(worker.getId());

        if (certs.stream().anyMatch(WorkerCertification::isExpired)) {
            throw new BadRequestException("Safety rule violation: Worker holds an expired safety training or certification that must be renewed before assignment");
        }

        String effectiveRole = role != null ? role.toUpperCase() : worker.getJobRole().toUpperCase();

        if (effectiveRole.contains("ELECTRIC") || effectiveRole.contains("POWER")) {
            boolean hasElectrical = certs.stream().anyMatch(c ->
                c.getCertificationType() == CertificationType.ELECTRICAL_SAFETY &&
                c.getVerificationStatus() == CertificationStatus.VERIFIED &&
                !c.isExpired()
            );
            if (!hasElectrical) {
                throw new BadRequestException("Safety rule violation: Worker requires a valid, verified ELECTRICAL_SAFETY certification for electrical roles");
            }
        }

        if (effectiveRole.contains("EXCAVAT") || effectiveRole.contains("TRENCH") || effectiveRole.contains("OPERATOR")) {
            boolean hasExcavation = certs.stream().anyMatch(c ->
                (c.getCertificationType() == CertificationType.EXCAVATION_SAFETY ||
                 c.getCertificationType() == CertificationType.HEAVY_EQUIPMENT_OPERATION) &&
                c.getVerificationStatus() == CertificationStatus.VERIFIED &&
                !c.isExpired()
            );
            if (!hasExcavation) {
                throw new BadRequestException("Safety rule violation: Worker requires a valid, verified EXCAVATION_SAFETY or HEAVY_EQUIPMENT_OPERATION certification for excavation/trenching operations");
            }
        }

        if (effectiveRole.contains("HEIGHT") || effectiveRole.contains("SCAFFOLD") || effectiveRole.contains("ROOF")) {
            boolean hasHeight = certs.stream().anyMatch(c ->
                c.getCertificationType() == CertificationType.WORKING_AT_HEIGHT &&
                c.getVerificationStatus() == CertificationStatus.VERIFIED &&
                !c.isExpired()
            );
            if (!hasHeight) {
                throw new BadRequestException("Safety rule violation: Worker requires a valid, verified WORKING_AT_HEIGHT certification for elevated worksites");
            }
        }
    }

    public WorkerAssignmentDto toDto(WorkerProjectAssignment a) {
        return new WorkerAssignmentDto(
            a.getId(),
            a.getProject().getId(),
            a.getProject().getProjectCode(),
            a.getProject().getProjectName(),
            a.getWorkZone().getId(),
            a.getWorkZone().getZoneCode(),
            a.getWorkZone().getZoneName(),
            a.getVendor().getId(),
            a.getVendor().getCompanyName(),
            a.getStartDate(),
            a.getEndDate(),
            a.getAssignmentStatus(),
            a.getRequiredRole(),
            a.getAssignedBy().getFullName(),
            a.getCreatedAt()
        );
    }
}
