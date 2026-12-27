package com.infrapulse.modules.workersupport.security;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.AssignmentStatus;
import com.infrapulse.modules.workertrust.enums.SuspensionStatus;
import com.infrapulse.modules.workertrust.repository.WorkerAccessSuspensionRepository;
import com.infrapulse.modules.workertrust.repository.WorkerProjectAssignmentRepository;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.security.TenantAccessGuard;
import com.infrapulse.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

/**
 * Authorizes both Worker Support self-service principals (strictly self-scoped) and
 * existing 5-portal operators (strictly scoped via TenantAccessGuard).
 */
@Component
@Transactional(readOnly = true)
public class WorkerSupportAccessGuard {

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;
    private final TenantAccessGuard tenantAccessGuard;

    public WorkerSupportAccessGuard(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerAccessSuspensionRepository suspensionRepository,
        TenantAccessGuard tenantAccessGuard
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.assignmentRepository = assignmentRepository;
        this.suspensionRepository = suspensionRepository;
        this.tenantAccessGuard = tenantAccessGuard;
    }

    public boolean isEligibleForWorkerSupport(Worker worker) {
        if (worker == null || worker.isArchived() || worker.getCurrentStatus() == null) {
            return false;
        }
        if (!WorkerSupportJwtFilter.ELIGIBLE_WORKER_STATUSES.contains(worker.getCurrentStatus())) {
            return false;
        }
        return !suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE);
    }

    public Worker resolveTargetWorker(Authentication authentication, String requestedWorkerId) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new SecurityException("Authentication is required.");
        }
        Object principal = authentication.getPrincipal();
        if (principal instanceof WorkerSupportPrincipal workerPrincipal) {
            if (requestedWorkerId != null && !requestedWorkerId.isBlank()
                && !requestedWorkerId.trim().equals(workerPrincipal.getWorkerId())) {
                throw new AccessDeniedException("Workers are only permitted to access their own Worker Support records.");
            }
            Worker worker = workerRepository.findById(workerPrincipal.getWorkerId())
                .orElseThrow(() -> new ResourceNotFoundException("Worker not found"));
            if (!isEligibleForWorkerSupport(worker)) {
                throw new AccessDeniedException("Worker account is inactive, suspended, or archived.");
            }
            return worker;
        }

        if (principal instanceof UserPrincipal userPrincipal) {
            if (requestedWorkerId == null || requestedWorkerId.isBlank()) {
                throw new BadRequestException("workerId query parameter is required when accessing Worker Support as a platform operator.");
            }
            Worker worker = workerRepository.findById(requestedWorkerId.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Worker not found with id: " + requestedWorkerId));
            assertOperatorCanAccessWorker(userPrincipal.getUser(), worker);
            return worker;
        }

        throw new AccessDeniedException("Unsupported authentication principal for Worker Support.");
    }

    public void assertOperatorCanAccessWorker(User user, Worker worker) {
        if (user == null || worker == null) {
            throw new AccessDeniedException("Access denied.");
        }
        UserRole role = user.getRole();
        if (role == UserRole.PLATFORM_ADMIN || role == UserRole.FIELD_ENGINEER || role == UserRole.FINANCE_OFFICER) {
            return;
        }
        if (role == UserRole.VENDOR) {
            Vendor vendor = tenantAccessGuard.requireVendorAccount(user);
            boolean associated = associationRepository.existsByWorkerIdAndVendorIdAndAssociationStatus(
                worker.getId(), vendor.getId(), "ACTIVE"
            );
            if (!associated) {
                throw new AccessDeniedException("Vendors may only view Worker Support data for their active workers.");
            }
            return;
        }
        if (role == UserRole.PROJECT_MANAGER) {
            Set<String> managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(user);
            boolean assignedToManagedProject = assignmentRepository.findByWorkerId(worker.getId()).stream()
                .anyMatch(a -> a.getProject() != null && managedProjectIds.contains(a.getProject().getId()));
            if (!assignedToManagedProject) {
                throw new AccessDeniedException("Project managers may only view Worker Support data for workers assigned to their managed projects.");
            }
            return;
        }
        throw new AccessDeniedException("Access denied.");
    }

    public List<Worker> findAccessibleEligibleWorkers(User user) {
        if (user == null || user.getRole() == null) {
            return List.of();
        }
        Set<String> suspendedWorkerIds = suspensionRepository.findWorkerIdsBySuspensionStatus(SuspensionStatus.ACTIVE);
        Set<String> scopedWorkerIds = null;
        if (user.getRole() == UserRole.VENDOR) {
            Vendor vendor = tenantAccessGuard.requireVendorAccount(user);
            scopedWorkerIds = associationRepository.findByVendorId(vendor.getId()).stream()
                .filter(a -> "ACTIVE".equals(a.getAssociationStatus()) && a.getWorker() != null)
                .map(a -> a.getWorker().getId())
                .collect(java.util.stream.Collectors.toSet());
        } else if (user.getRole() == UserRole.PROJECT_MANAGER) {
            Set<String> managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(user);
            if (managedProjectIds.isEmpty()) {
                return List.of();
            }
            scopedWorkerIds = assignmentRepository.findDistinctWorkerIdsByProjectIdIn(managedProjectIds);
        } else if (user.getRole() != UserRole.PLATFORM_ADMIN
            && user.getRole() != UserRole.FIELD_ENGINEER
            && user.getRole() != UserRole.FINANCE_OFFICER) {
            return List.of();
        }

        final Set<String> finalScopedIds = scopedWorkerIds;
        return workerRepository.findAll().stream()
            .filter(w -> !w.isArchived()
                && w.getCurrentStatus() != null
                && WorkerSupportJwtFilter.ELIGIBLE_WORKER_STATUSES.contains(w.getCurrentStatus())
                && !suspendedWorkerIds.contains(w.getId()))
            .filter(w -> finalScopedIds == null || finalScopedIds.contains(w.getId()))
            .toList();
    }
}
