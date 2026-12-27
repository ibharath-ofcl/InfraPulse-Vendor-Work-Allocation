package com.infrapulse.modules.workersupport.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.notifications.service.PlatformNotificationService;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workersupport.dto.CreateWorksiteWelfareChecklistRequest;
import com.infrapulse.modules.workersupport.dto.WorksiteWelfareChecklistDto;
import com.infrapulse.modules.workersupport.entity.WorksiteWelfareChecklist;
import com.infrapulse.modules.workersupport.enums.WelfareComplianceStatus;
import com.infrapulse.modules.workersupport.enums.WelfareProvisionStatus;
import com.infrapulse.modules.workersupport.repository.WorksiteWelfareChecklistRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.TenantAccessGuard;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;
import java.util.Comparator;
import java.util.List;
import java.util.Set;

@Service
public class WorksiteWelfareChecklistService {

    private final WorksiteWelfareChecklistRepository checklistRepository;
    private final WorkZoneRepository workZoneRepository;
    private final VendorRepository vendorRepository;
    private final TenantAccessGuard tenantAccessGuard;
    private final PlatformNotificationService platformNotificationService;
    private final AuditService auditService;

    public WorksiteWelfareChecklistService(
        WorksiteWelfareChecklistRepository checklistRepository,
        WorkZoneRepository workZoneRepository,
        VendorRepository vendorRepository,
        TenantAccessGuard tenantAccessGuard,
        PlatformNotificationService platformNotificationService,
        AuditService auditService
    ) {
        this.checklistRepository = checklistRepository;
        this.workZoneRepository = workZoneRepository;
        this.vendorRepository = vendorRepository;
        this.tenantAccessGuard = tenantAccessGuard;
        this.platformNotificationService = platformNotificationService;
        this.auditService = auditService;
    }

    @Transactional
    public WorksiteWelfareChecklistDto submitChecklist(CreateWorksiteWelfareChecklistRequest request, User actor) {
        if (actor == null || actor.getRole() == UserRole.FINANCE_OFFICER) {
            throw new AccessDeniedException("Authorized operational role required to submit worksite welfare checklists.");
        }

        Project project = tenantAccessGuard.assertCanAccessProjectId(request.projectId(), actor, true, false);
        WorkZone zone = workZoneRepository.findById(request.workZoneId())
            .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + request.workZoneId()));
        if (zone.getProject() == null || !zone.getProject().getId().equals(project.getId())) {
            throw new BadRequestException("Selected work zone does not belong to the specified project.");
        }

        Vendor vendor = null;
        if (actor.getRole() == UserRole.VENDOR) {
            vendor = tenantAccessGuard.requireVendorAccount(actor);
        } else if (request.vendorId() != null && !request.vendorId().isBlank()) {
            vendor = vendorRepository.findById(request.vendorId())
                .orElseThrow(() -> new ResourceNotFoundException("Vendor not found: " + request.vendorId()));
        }

        WelfareComplianceStatus complianceStatus = computeCompliance(request);
        WorksiteWelfareChecklist checklist = new WorksiteWelfareChecklist();
        long seq = checklistRepository.getNextChecklistSequence();
        checklist.setChecklistCode(String.format("WCHK-%d-%05d", Year.now().getValue(), seq));
        checklist.setProject(project);
        checklist.setWorkZone(zone);
        checklist.setVendor(vendor);
        checklist.setAssessedBy(actor);
        checklist.setDrinkingWaterStatus(request.drinkingWaterStatus());
        checklist.setSanitationStatus(request.sanitationStatus());
        checklist.setShadedRestAreaAvailable(request.shadedRestAreaAvailable());
        checklist.setFirstAidKitAvailable(request.firstAidKitAvailable());
        checklist.setNearbyGovtHospitalPosted(request.nearbyGovtHospitalPosted());
        checklist.setCscWelfareNoticePosted(request.cscWelfareNoticePosted());
        checklist.setOverallComplianceStatus(complianceStatus);
        checklist.setObservations(request.observations() != null && !request.observations().isBlank()
            ? request.observations().trim()
            : null);

        checklist = checklistRepository.save(checklist);

        auditService.logEvent(
            actor,
            "WORKSITE_WELFARE_CHECKLIST_SUBMITTED",
            "WORKSITE_WELFARE_CHECKLIST",
            checklist.getId(),
            "Submitted " + checklist.getChecklistCode() + " with status " + complianceStatus,
            "Worksite welfare audit"
        );

        if (complianceStatus == WelfareComplianceStatus.CRITICAL_DEFICIENCY) {
            platformNotificationService.publishToRoles(
                List.of(UserRole.PLATFORM_ADMIN, UserRole.PROJECT_MANAGER),
                "WORKER_SUPPORT",
                "CRITICAL",
                "WORKSITE_WELFARE_DEFICIENCY",
                "Critical Worksite Welfare Deficiency: " + zone.getZoneName(),
                checklist.getChecklistCode() + " reported unavailable drinking water or sanitation at " + project.getProjectCode(),
                "WORKSITE_WELFARE_CHECKLIST",
                checklist.getId(),
                "/workertrust",
                "welfare-checklist:" + checklist.getId()
            );
        }

        return toDto(checklist);
    }

    @Transactional(readOnly = true)
    public List<WorksiteWelfareChecklistDto> listChecklists(User actor, String projectId, String workZoneId) {
        if (projectId != null && !projectId.isBlank()) {
            Project project = tenantAccessGuard.assertCanAccessProjectId(projectId, actor, true, true);
            return checklistRepository.findByProjectIdOrderByAssessedAtDesc(project.getId()).stream()
                .filter(c -> workZoneId == null || workZoneId.isBlank() || c.getWorkZone().getId().equals(workZoneId))
                .map(this::toDto)
                .toList();
        }
        if (workZoneId != null && !workZoneId.isBlank()) {
            WorkZone zone = workZoneRepository.findById(workZoneId)
                .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + workZoneId));
            tenantAccessGuard.assertCanAccessProject(zone.getProject(), actor, true, true);
            return checklistRepository.findByWorkZoneIdOrderByAssessedAtDesc(workZoneId).stream()
                .map(this::toDto)
                .toList();
        }

        List<WorksiteWelfareChecklist> all = checklistRepository.findAllByOrderByAssessedAtDesc(PageRequest.of(0, 100)).getContent();
        if (actor.getRole() == UserRole.PROJECT_MANAGER) {
            Set<String> managed = tenantAccessGuard.resolveManagedProjectIds(actor);
            all = all.stream().filter(c -> managed.contains(c.getProject().getId())).toList();
        } else if (actor.getRole() == UserRole.VENDOR) {
            Set<String> vendorProjects = tenantAccessGuard.resolveVendorAssociatedProjectIds(actor);
            all = all.stream().filter(c -> vendorProjects.contains(c.getProject().getId())).toList();
        }

        return all.stream()
            .sorted(Comparator.comparing(WorksiteWelfareChecklist::getAssessedAt).reversed())
            .limit(100)
            .map(this::toDto)
            .toList();
    }

    private WelfareComplianceStatus computeCompliance(CreateWorksiteWelfareChecklistRequest r) {
        if (r.drinkingWaterStatus() == WelfareProvisionStatus.UNAVAILABLE
            || r.sanitationStatus() == WelfareProvisionStatus.UNAVAILABLE) {
            return WelfareComplianceStatus.CRITICAL_DEFICIENCY;
        }
        if (r.drinkingWaterStatus() == WelfareProvisionStatus.AVAILABLE_VERIFIED
            && r.sanitationStatus() == WelfareProvisionStatus.AVAILABLE_VERIFIED
            && r.shadedRestAreaAvailable()
            && r.firstAidKitAvailable()
            && r.nearbyGovtHospitalPosted()
            && r.cscWelfareNoticePosted()) {
            return WelfareComplianceStatus.COMPLIANT;
        }
        return WelfareComplianceStatus.ACTION_REQUIRED;
    }

    private WorksiteWelfareChecklistDto toDto(WorksiteWelfareChecklist c) {
        return new WorksiteWelfareChecklistDto(
            c.getId(),
            c.getChecklistCode(),
            c.getProject().getId(),
            c.getProject().getProjectCode(),
            c.getProject().getProjectName(),
            c.getWorkZone().getId(),
            c.getWorkZone().getZoneCode(),
            c.getWorkZone().getZoneName(),
            c.getVendor() != null ? c.getVendor().getId() : null,
            c.getVendor() != null ? c.getVendor().getCompanyName() : null,
            c.getAssessedBy() != null ? c.getAssessedBy().getFullName() : null,
            c.getDrinkingWaterStatus(),
            c.getSanitationStatus(),
            c.isShadedRestAreaAvailable(),
            c.isFirstAidKitAvailable(),
            c.isNearbyGovtHospitalPosted(),
            c.isCscWelfareNoticePosted(),
            c.getOverallComplianceStatus(),
            c.getObservations(),
            c.getAssessedAt()
        );
    }
}
