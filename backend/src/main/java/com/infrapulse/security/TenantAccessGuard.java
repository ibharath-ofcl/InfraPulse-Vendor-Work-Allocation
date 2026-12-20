package com.infrapulse.security;

import com.infrapulse.common.exception.ApiException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectManagerAssignmentRepository;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import org.hibernate.proxy.HibernateProxy;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

/**
 * Authoritative multi-tenant and role-scoping guard resolving User -> Vendor,
 * User -> ProjectManager, and Vendor <-> Project associations consistently across modules.
 */
@Component
@Transactional(readOnly = true)
public class TenantAccessGuard {

    private final VendorRepository vendorRepository;
    private final ProjectRepository projectRepository;
    private final ProjectVendorRepository projectVendorRepository;
    private final ProjectManagerAssignmentRepository managerAssignmentRepository;

    public TenantAccessGuard(
        VendorRepository vendorRepository,
        ProjectRepository projectRepository,
        ProjectVendorRepository projectVendorRepository,
        ProjectManagerAssignmentRepository managerAssignmentRepository
    ) {
        this.vendorRepository = vendorRepository;
        this.projectRepository = projectRepository;
        this.projectVendorRepository = projectVendorRepository;
        this.managerAssignmentRepository = managerAssignmentRepository;
    }

    public Optional<Vendor> findVendorOptional(User user) {
        if (user == null) {
            return Optional.empty();
        }
        return vendorRepository.findByUserId(user.getId());
    }

    public Vendor requireVendorAccount(User user) {
        return findVendorOptional(user).orElseThrow(() ->
            new AccessDeniedException("No registered vendor profile is associated with this user account.")
        );
    }

    public void assertVendorOwnsVendorId(String vendorId, User user) {
        if (user == null) {
            throw new AccessDeniedException("Authentication required");
        }
        if (user.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = requireVendorAccount(user);
            if (!callerVendor.getId().equals(vendorId)) {
                throw new AccessDeniedException("Vendors are only permitted to access their own company records.");
            }
        }
    }

    public boolean canAccessVendor(String vendorId, User user) {
        if (user == null || vendorId == null || vendorId.isBlank()) {
            return false;
        }
        return switch (user.getRole()) {
            case PLATFORM_ADMIN, FINANCE_OFFICER, FIELD_ENGINEER -> true;
            case VENDOR -> findVendorOptional(user).map(v -> v.getId().equals(vendorId)).orElse(false);
            case PROJECT_MANAGER -> projectVendorRepository.isVendorAssociatedWithManagerProjects(vendorId, user.getId());
        };
    }

    public void assertCanAccessVendor(String vendorId, User user) {
        if (!canAccessVendor(vendorId, user)) {
            throw new AccessDeniedException("Access denied: vendor record is outside your authorized scope.");
        }
    }

    public boolean isProjectManagedBy(Project project, User user) {
        String projectId = extractProjectId(project);
        if (projectId == null || user == null) {
            return false;
        }
        return projectRepository.isProjectManagedByUser(projectId, user.getId());
    }

    private String extractProjectId(Project project) {
        if (project == null) {
            return null;
        }
        if (project instanceof HibernateProxy proxy) {
            Object identifier = proxy.getHibernateLazyInitializer().getIdentifier();
            return identifier != null ? identifier.toString() : null;
        }
        return project.getId();
    }

    public boolean canAccessProject(Project project, User user, boolean allowFieldEngineer, boolean allowFinance) {
        if (user == null) {
            return false;
        }
        return switch (user.getRole()) {
            case PLATFORM_ADMIN -> true;
            case FIELD_ENGINEER -> allowFieldEngineer;
            case FINANCE_OFFICER -> allowFinance;
            case PROJECT_MANAGER -> isProjectManagedBy(project, user);
            case VENDOR -> {
                String pid = extractProjectId(project);
                yield pid != null && projectRepository.isVendorAssociatedWithProject(pid, user.getId());
            }
        };
    }

    public void assertCanAccessProject(Project project, User user, boolean allowFieldEngineer, boolean allowFinance) {
        if (!canAccessProject(project, user, allowFieldEngineer, allowFinance)) {
            throw new AccessDeniedException("Access denied: project is outside your authorized role scope.");
        }
    }

    public Project assertCanAccessProjectId(String projectId, User user, boolean allowFieldEngineer, boolean allowFinance) {
        Project project = projectRepository.findById(projectId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Project not found with id: " + projectId));
        assertCanAccessProject(project, user, allowFieldEngineer, allowFinance);
        return project;
    }

    public Set<String> resolveManagedProjectIds(User pm) {
        Set<String> ids = new HashSet<>();
        if (pm == null) {
            return ids;
        }
        projectRepository.findByProjectManagerId(pm.getId(), org.springframework.data.domain.Pageable.unpaged())
            .forEach(p -> ids.add(p.getId()));
        managerAssignmentRepository.findByManagerIdAndActiveTrue(pm.getId())
            .forEach(a -> {
                if (a.getProject() != null) {
                    ids.add(a.getProject().getId());
                }
            });
        return ids;
    }

    public Set<String> resolveVendorAssociatedProjectIds(User vendorUser) {
        Set<String> ids = new HashSet<>();
        if (vendorUser == null) {
            return ids;
        }
        projectRepository.findProjectsForVendorUserId(vendorUser.getId(), org.springframework.data.domain.Pageable.unpaged())
            .forEach(p -> ids.add(p.getId()));
        return ids;
    }
}
