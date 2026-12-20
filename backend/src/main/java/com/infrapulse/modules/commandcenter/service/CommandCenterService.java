package com.infrapulse.modules.commandcenter.service;

import com.infrapulse.common.audit.AuditEventRepository;
import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.commandcenter.dto.*;
import com.infrapulse.modules.commandcenter.entity.AlertAcknowledgement;
import com.infrapulse.modules.commandcenter.entity.DashboardPreference;
import com.infrapulse.modules.commandcenter.entity.OperationalAlert;
import com.infrapulse.modules.commandcenter.enums.AlertActionType;
import com.infrapulse.modules.commandcenter.enums.AlertCategory;
import com.infrapulse.modules.commandcenter.enums.AlertSeverity;
import com.infrapulse.modules.commandcenter.enums.AlertStatus;
import com.infrapulse.modules.commandcenter.repository.DashboardPreferenceRepository;
import com.infrapulse.modules.commandcenter.repository.OperationalAlertRepository;
import com.infrapulse.modules.dashboard.dto.RecentActivityItem;
import com.infrapulse.modules.dashboard.service.DashboardAnalyticsService;
import com.infrapulse.modules.evidence.repository.WorkEvidenceRepository;
import com.infrapulse.modules.finance.entity.PaymentAuthorization;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.finance.entity.VendorPaymentRequest;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentAuthorizationStatus;
import com.infrapulse.modules.finance.enums.PaymentRequestStatus;
import com.infrapulse.modules.finance.repository.PaymentAuthorizationRepository;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.finance.repository.VendorPaymentRequestRepository;
import com.infrapulse.modules.humanreview.entity.CorrectiveAction;
import com.infrapulse.modules.humanreview.entity.HumanInspectionReview;
import com.infrapulse.modules.humanreview.model.CorrectiveActionStatus;
import com.infrapulse.modules.humanreview.model.ReviewStatus;
import com.infrapulse.modules.humanreview.repository.CorrectiveActionRepository;
import com.infrapulse.modules.humanreview.repository.HumanInspectionReviewRepository;
import com.infrapulse.modules.intelligence.defect.entity.InfrastructureDefect;
import com.infrapulse.modules.intelligence.defect.repository.InfrastructureDefectRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.entity.ProjectVendor;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.quality.entity.QualityAssessment;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.quality.repository.QualityAssessmentRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.enums.ReleaseStatus;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workdependency.dto.BlockedDependencyDetail;
import com.infrapulse.modules.workdependency.service.WorkDependencyService;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.IncidentStatus;
import com.infrapulse.modules.workertrust.enums.SiteAccessStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CommandCenterService {

    private static final EnumSet<WorkerStatus> APPROVED_WORKER_STATES = EnumSet.of(
        WorkerStatus.APPROVED, WorkerStatus.ASSIGNED, WorkerStatus.ACTIVE_ON_SITE
    );

    private static final EnumSet<MilestoneStatus> PENDING_MILESTONE_STATES = EnumSet.of(
        MilestoneStatus.PENDING_VERIFICATION, MilestoneStatus.ELIGIBLE_FOR_PAYMENT, MilestoneStatus.PAYMENT_REQUESTED
    );

    private final ProjectRepository projectRepository;
    private final ProjectVendorRepository projectVendorRepository;
    private final WorkZoneRepository workZoneRepository;
    private final VendorRepository vendorRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final WorkDependencyService workDependencyService;
    private final QualityAssessmentRepository qualityAssessmentRepository;
    private final HumanInspectionReviewRepository humanReviewRepository;
    private final CorrectiveActionRepository correctiveActionRepository;
    private final ProjectMilestoneRepository milestoneRepository;
    private final VendorAgreementRepository agreementRepository;
    private final VendorPaymentRequestRepository paymentRequestRepository;
    private final PaymentAuthorizationRepository paymentAuthorizationRepository;
    private final InfrastructureDefectRepository defectRepository;
    private final WorkEvidenceRepository evidenceRepository;
    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository workerVendorRepository;
    private final WorkerCertificationRepository workerCertificationRepository;
    private final WorkerIncidentRepository workerIncidentRepository;
    private final WorkerSiteAccessRepository workerSiteAccessRepository;
    private final WorkerAccessSuspensionRepository workerSuspensionRepository;
    private final AuditEventRepository auditEventRepository;
    private final UserRepository userRepository;
    private final DashboardPreferenceRepository preferenceRepository;
    private final OperationalAlertRepository alertRepository;
    private final CommandCenterAlertSyncService alertSyncService;
    private final DashboardAnalyticsService dashboardAnalyticsService;
    private final AuditService auditService;

    public CommandCenterService(
        ProjectRepository projectRepository,
        ProjectVendorRepository projectVendorRepository,
        WorkZoneRepository workZoneRepository,
        VendorRepository vendorRepository,
        WorkAssignmentRepository workAssignmentRepository,
        WorkDependencyService workDependencyService,
        QualityAssessmentRepository qualityAssessmentRepository,
        HumanInspectionReviewRepository humanReviewRepository,
        CorrectiveActionRepository correctiveActionRepository,
        ProjectMilestoneRepository milestoneRepository,
        VendorAgreementRepository agreementRepository,
        VendorPaymentRequestRepository paymentRequestRepository,
        PaymentAuthorizationRepository paymentAuthorizationRepository,
        InfrastructureDefectRepository defectRepository,
        WorkEvidenceRepository evidenceRepository,
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository workerVendorRepository,
        WorkerCertificationRepository workerCertificationRepository,
        WorkerIncidentRepository workerIncidentRepository,
        WorkerSiteAccessRepository workerSiteAccessRepository,
        WorkerAccessSuspensionRepository workerSuspensionRepository,
        AuditEventRepository auditEventRepository,
        UserRepository userRepository,
        DashboardPreferenceRepository preferenceRepository,
        OperationalAlertRepository alertRepository,
        CommandCenterAlertSyncService alertSyncService,
        DashboardAnalyticsService dashboardAnalyticsService,
        AuditService auditService
    ) {
        this.projectRepository = projectRepository;
        this.projectVendorRepository = projectVendorRepository;
        this.workZoneRepository = workZoneRepository;
        this.vendorRepository = vendorRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.workDependencyService = workDependencyService;
        this.qualityAssessmentRepository = qualityAssessmentRepository;
        this.humanReviewRepository = humanReviewRepository;
        this.correctiveActionRepository = correctiveActionRepository;
        this.milestoneRepository = milestoneRepository;
        this.agreementRepository = agreementRepository;
        this.paymentRequestRepository = paymentRequestRepository;
        this.paymentAuthorizationRepository = paymentAuthorizationRepository;
        this.defectRepository = defectRepository;
        this.evidenceRepository = evidenceRepository;
        this.workerRepository = workerRepository;
        this.workerVendorRepository = workerVendorRepository;
        this.workerCertificationRepository = workerCertificationRepository;
        this.workerIncidentRepository = workerIncidentRepository;
        this.workerSiteAccessRepository = workerSiteAccessRepository;
        this.workerSuspensionRepository = workerSuspensionRepository;
        this.auditEventRepository = auditEventRepository;
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.alertRepository = alertRepository;
        this.alertSyncService = alertSyncService;
        this.dashboardAnalyticsService = dashboardAnalyticsService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public CommandCenterOverviewResponse getOverview(
        String projectId,
        String pincode,
        String workZoneId,
        String vendorId,
        WorkType workType,
        String status,
        LocalDate startDate,
        LocalDate endDate,
        String search,
        User currentUser
    ) {
        LocalDate today = LocalDate.now();
        Optional<Vendor> currentVendorOpt = currentUser.getRole() == UserRole.VENDOR
            ? vendorRepository.findByUserId(currentUser.getId())
            : Optional.empty();
        String currentVendorId = currentVendorOpt.map(Vendor::getId).orElse(null);

        // Load core repositories once per evaluation
        List<Project> allProjects = projectRepository.findAll();
        List<WorkZone> allZones = workZoneRepository.findAll();
        List<Vendor> allVendors = vendorRepository.findAll();
        List<ProjectVendor> allProjectVendors = projectVendorRepository.findAll();
        List<WorkAssignment> allAssignments = workAssignmentRepository.findAll();
        List<QualityAssessment> allAssessments = qualityAssessmentRepository.findAll();
        List<HumanInspectionReview> allReviews = humanReviewRepository.findAll();
        List<CorrectiveAction> allCorrectiveActions = correctiveActionRepository.findAll();
        List<ProjectMilestone> allMilestones = milestoneRepository.findAll();
        List<InfrastructureDefect> allDefects = defectRepository.findAll();
        List<Worker> allWorkers = workerRepository.findAll();
        List<WorkerCertification> allCertifications = workerCertificationRepository.findAll();
        List<WorkerIncident> allIncidents = workerIncidentRepository.findAll();
        List<WorkerSiteAccess> allAccessLogs = workerSiteAccessRepository.findAll();
        List<WorkerVendorAssociation> allWorkerVendors = workerVendorRepository.findAll();

        // Compute alerts cleanly in read-only mode (ZERO DB writes during GET)
        List<OperationalAlert> allPersistedAlerts = alertSyncService.computeAlertsReadOnly(
            allProjects, allAssignments, allAssessments, allMilestones,
            allWorkers, allCertifications, allIncidents, allAccessLogs
        );

        // 1. Role-authorized projects
        Set<String> vendorAssociatedProjectIds = computeVendorProjectIds(currentVendorId, allProjectVendors, allAssignments);
        List<Project> authorizedProjects = allProjects.stream()
            .filter(p -> isProjectAuthorized(p, currentUser, vendorAssociatedProjectIds))
            .toList();

        // Filter projects
        List<Project> filteredProjects = authorizedProjects.stream()
            .filter(p -> matchesProjectFilters(p, projectId, pincode, workZoneId, vendorId, status, startDate, endDate, search, allZones, allAssignments, allProjectVendors))
            .toList();
        Set<String> filteredProjectIds = filteredProjects.stream().map(Project::getId).collect(Collectors.toSet());

        // 2. Role & filter-scoped zones
        List<WorkZone> filteredZones = allZones.stream()
            .filter(z -> filteredProjectIds.contains(z.getProject().getId()))
            .filter(z -> blank(pincode) || pincode.trim().equalsIgnoreCase(z.getPincode()))
            .filter(z -> blank(workZoneId) || workZoneId.trim().equalsIgnoreCase(z.getId()))
            .filter(z -> blank(search) || containsIgnoreCase(z.getZoneName(), search)
                || containsIgnoreCase(z.getZoneCode(), search)
                || containsIgnoreCase(z.getPincode(), search)
                || containsIgnoreCase(z.getProject().getProjectName(), search))
            .toList();
        Set<String> filteredZoneIds = filteredZones.stream().map(WorkZone::getId).collect(Collectors.toSet());

        // 3. Role & filter-scoped assignments
        List<WorkAssignment> filteredAssignments = allAssignments.stream()
            .filter(a -> filteredProjectIds.contains(a.getProject().getId()))
            .filter(a -> filteredZoneIds.contains(a.getWorkZone().getId()))
            .filter(a -> currentVendorId == null || a.getVendor().getId().equals(currentVendorId))
            .filter(a -> blank(vendorId) || vendorId.trim().equalsIgnoreCase(a.getVendor().getId()))
            .filter(a -> workType == null || a.getWorkType() == workType)
            .filter(a -> matchesAssignmentStatusFilter(a, status))
            .filter(a -> startDate == null || !a.getPlannedStartDate().isBefore(startDate))
            .filter(a -> endDate == null || !a.getPlannedStartDate().isAfter(endDate))
            .filter(a -> blank(search) || containsIgnoreCase(a.getAssignmentCode(), search)
                || containsIgnoreCase(a.getTitle(), search)
                || containsIgnoreCase(a.getVendor().getCompanyName(), search)
                || containsIgnoreCase(a.getWorkZone().getZoneName(), search)
                || containsIgnoreCase(a.getProject().getProjectName(), search))
            .toList();

        // Compute dependency blockers per assignment
        Set<String> blockedAssignmentIds = new HashSet<>();
        for (WorkAssignment a : filteredAssignments) {
            if (a.getStatus() == AssignmentStatus.COMPLETED || a.getStatus() == AssignmentStatus.CANCELLED) {
                continue;
            }
            if (a.getReleaseStatus() == ReleaseStatus.REJECTED || a.getStatus() == AssignmentStatus.REJECTED) {
                blockedAssignmentIds.add(a.getId());
                continue;
            }
            List<BlockedDependencyDetail> blockers = workDependencyService.evaluateDependencies(
                a.getProject().getId(), a.getWorkZone().getId(), a.getWorkType(), a.getWorkZone().getZoneName()
            );
            if (!blockers.isEmpty()) {
                blockedAssignmentIds.add(a.getId());
            }
        }

        // Map assessments, reviews, corrective actions, milestones, workers, incidents, site access
        Set<String> filteredAssignmentIds = filteredAssignments.stream().map(WorkAssignment::getId).collect(Collectors.toSet());
        List<QualityAssessment> scopedAssessments = allAssessments.stream()
            .filter(qa -> qa.getAssignment() != null && filteredAssignmentIds.contains(qa.getAssignment().getId()))
            .toList();
        List<HumanInspectionReview> scopedReviews = allReviews.stream()
            .filter(r -> r.getAssignment() != null && filteredAssignmentIds.contains(r.getAssignment().getId()))
            .toList();
        List<CorrectiveAction> scopedCorrectiveActions = allCorrectiveActions.stream()
            .filter(ca -> ca.getAssignment() != null && filteredAssignmentIds.contains(ca.getAssignment().getId()))
            .toList();
        List<ProjectMilestone> scopedMilestones = allMilestones.stream()
            .filter(ms -> filteredProjectIds.contains(ms.getProject().getId()))
            .filter(ms -> currentVendorId == null || ms.getVendor().getId().equals(currentVendorId))
            .filter(ms -> blank(vendorId) || ms.getVendor().getId().equalsIgnoreCase(vendorId.trim()))
            .toList();

        // Scoped workers (Privacy rule: Finance sees aggregate approved count only without security/incident exposure)
        boolean isFinance = currentUser.getRole() == UserRole.FINANCE_OFFICER;
        Map<String, String> vendorByWorkerId = new HashMap<>();
        for (WorkerVendorAssociation assoc : allWorkerVendors) {
            if ("ACTIVE".equalsIgnoreCase(assoc.getAssociationStatus()) && assoc.getWorker() != null && assoc.getVendor() != null) {
                vendorByWorkerId.putIfAbsent(assoc.getWorker().getId(), assoc.getVendor().getId());
            }
        }
        List<Worker> scopedWorkers = allWorkers.stream()
            .filter(w -> !w.isArchived())
            .filter(w -> {
                String wVendor = vendorByWorkerId.get(w.getId());
                if (currentVendorId != null) return currentVendorId.equals(wVendor);
                if (!blank(vendorId)) return vendorId.trim().equalsIgnoreCase(wVendor);
                return true;
            })
            .toList();
        Set<String> scopedWorkerIds = scopedWorkers.stream().map(Worker::getId).collect(Collectors.toSet());

        List<WorkerSiteAccess> onSiteLogs = isFinance ? List.of() : allAccessLogs.stream()
            .filter(sa -> sa.getAccessStatus() == SiteAccessStatus.ALLOW_ENTRY && sa.getExitTime() == null)
            .filter(sa -> sa.getProject() == null || filteredProjectIds.contains(sa.getProject().getId()))
            .filter(sa -> sa.getWorkZone() == null || filteredZoneIds.contains(sa.getWorkZone().getId()))
            .filter(sa -> sa.getWorker() != null && scopedWorkerIds.contains(sa.getWorker().getId()))
            .toList();

        List<WorkerIncident> scopedOpenIncidents = isFinance ? List.of() : allIncidents.stream()
            .filter(inc -> inc.getIncidentStatus() != IncidentStatus.RESOLVED && inc.getIncidentStatus() != IncidentStatus.CLOSED)
            .filter(inc -> inc.getProject() == null || filteredProjectIds.contains(inc.getProject().getId()))
            .filter(inc -> inc.getWorkZone() == null || filteredZoneIds.contains(inc.getWorkZone().getId()))
            .filter(inc -> currentVendorId == null || (inc.getWorker() != null && currentVendorId.equals(vendorByWorkerId.get(inc.getWorker().getId()))))
            .toList();

        // Scoped Vendors
        Set<String> activeProjectVendorIds = allProjectVendors.stream()
            .filter(pv -> "ACTIVE".equalsIgnoreCase(pv.getAssociationStatus()) && filteredProjectIds.contains(pv.getProject().getId()))
            .map(pv -> pv.getVendor().getId())
            .collect(Collectors.toSet());
        List<Vendor> scopedVendors = allVendors.stream()
            .filter(v -> currentVendorId == null || v.getId().equals(currentVendorId))
            .filter(v -> blank(vendorId) || v.getId().equalsIgnoreCase(vendorId.trim()))
            .filter(v -> blank(projectId) || "ALL".equalsIgnoreCase(projectId)
                || activeProjectVendorIds.contains(v.getId())
                || filteredAssignments.stream().anyMatch(a -> a.getVendor().getId().equals(v.getId())))
            .filter(v -> blank(search) || containsIgnoreCase(v.getCompanyName(), search) || containsIgnoreCase(v.getVendorCode(), search))
            .toList();

        // Build 14 Top-Level KPIs
        long delayedProjectCount = filteredProjects.stream()
            .filter(p -> isProjectDelayed(p, allAssignments, allMilestones, today))
            .count();

        long activeVendorsCount = scopedVendors.stream()
            .filter(v -> v.getStatus() == VendorStatus.ACTIVE)
            .count();

        long approvedWorkersCount = scopedWorkers.stream()
            .filter(w -> APPROVED_WORKER_STATES.contains(w.getCurrentStatus()))
            .count();

        long pendingInspectionsCount = computePendingInspectionsCount(filteredAssignments, scopedReviews);
        long failedInspectionsCount = scopedAssessments.stream()
            .filter(qa -> qa.getStatus() == AssessmentStatus.FAIL)
            .count();
        long pendingMilestoneCount = scopedMilestones.stream()
            .filter(m -> PENDING_MILESTONE_STATES.contains(m.getStatus()))
            .count();
        long outstandingActionsCount = scopedCorrectiveActions.stream()
            .filter(ca -> ca.getStatus() != CorrectiveActionStatus.CLOSED
                && ca.getStatus() != CorrectiveActionStatus.CANCELLED
                && ca.getStatus() != CorrectiveActionStatus.VERIFIED)
            .count();

        CommandCenterKpiDto kpis = new CommandCenterKpiDto(
            filteredProjects.size(),
            filteredProjects.stream().filter(p -> p.getStatus() == ProjectStatus.ACTIVE).count(),
            filteredProjects.stream().filter(p -> p.getStatus() == ProjectStatus.COMPLETED).count(),
            delayedProjectCount,
            filteredZones.size(),
            activeVendorsCount,
            approvedWorkersCount,
            onSiteLogs.size(),
            pendingInspectionsCount,
            failedInspectionsCount,
            blockedAssignmentIds.size(),
            pendingMilestoneCount,
            scopedOpenIncidents.size(),
            outstandingActionsCount
        );

        // Project performance matrix
        List<CommandProjectPerformanceDto> projectPerformance = buildProjectPerformance(
            filteredProjects, allProjectVendors, allAssignments, allMilestones, allAssessments, blockedAssignmentIds, today
        );

        // Map overlay zones
        List<CommandMapZoneDto> mapZones = buildMapZones(
            filteredZones, filteredAssignments, blockedAssignmentIds, scopedAssessments, scopedReviews, scopedOpenIncidents, onSiteLogs, today, isFinance
        );

        // Vendor factual performance metrics
        List<CommandVendorMetricDto> vendorPerformance = buildVendorMetrics(
            scopedVendors, filteredAssignments, blockedAssignmentIds, scopedAssessments, allDefects, scopedCorrectiveActions
        );

        // Filter persisted alerts strictly by role & active filters
        List<OperationalAlertDto> filteredAlerts = allPersistedAlerts.stream()
            .filter(a -> isAlertVisibleToUser(a, currentUser, currentVendorId, authorizedProjects))
            .filter(a -> matchesAlertFilters(a, filteredProjectIds, workZoneId, vendorId, search))
            .sorted(Comparator
                .comparing((OperationalAlert a) -> a.getStatus() == AlertStatus.RESOLVED ? 1 : 0)
                .thenComparingInt(a -> severityOrder(a.getSeverity()))
                .thenComparing(OperationalAlert::getCreatedAt, Comparator.reverseOrder()))
            .map(this::toAlertDto)
            .toList();

        CommandRoleSectionDto roleSection = buildRoleSection(
            currentUser, currentVendorId, filteredProjects, scopedWorkers,
            filteredAssignments, scopedReviews, scopedMilestones, filteredAlerts
        );

        List<RecentActivityItem> recentEvents = dashboardAnalyticsService
            .getRecentActivity(projectId, PageRequest.of(0, 12), currentUser)
            .events();

        DashboardPreferenceDto prefs = getOrCreatePreferences(currentUser);
        CommandSyncMetadataDto syncMetadata = new CommandSyncMetadataDto(
            Instant.now(),
            "CONTROLLED_POLLING",
            prefs.refreshIntervalSeconds(),
            prefs.autoRefreshEnabled()
        );

        return new CommandCenterOverviewResponse(
            kpis,
            projectPerformance,
            mapZones,
            vendorPerformance,
            filteredAlerts,
            filteredAlerts.size(),
            roleSection,
            recentEvents,
            syncMetadata,
            prefs
        );
    }

    @Transactional(readOnly = true)
    public List<OperationalAlertDto> getAlerts(
        String projectId,
        String workZoneId,
        String vendorId,
        AlertSeverity severity,
        AlertCategory category,
        AlertStatus status,
        String search,
        User currentUser
    ) {
        Optional<Vendor> currentVendorOpt = currentUser.getRole() == UserRole.VENDOR
            ? vendorRepository.findByUserId(currentUser.getId())
            : Optional.empty();
        String currentVendorId = currentVendorOpt.map(Vendor::getId).orElse(null);

        List<Project> allProjects = projectRepository.findAll();
        List<ProjectVendor> allPv = projectVendorRepository.findAll();
        List<WorkAssignment> allAssignments = workAssignmentRepository.findAll();

        List<OperationalAlert> synced = alertSyncService.computeAlertsReadOnly(
            allProjects, allAssignments, qualityAssessmentRepository.findAll(),
            milestoneRepository.findAll(), workerRepository.findAll(),
            workerCertificationRepository.findAll(), workerIncidentRepository.findAll(),
            workerSiteAccessRepository.findAll()
        );

        Set<String> vendorProjectIds = computeVendorProjectIds(currentVendorId, allPv, allAssignments);
        List<Project> authorizedProjects = allProjects.stream()
            .filter(p -> isProjectAuthorized(p, currentUser, vendorProjectIds))
            .toList();

        return synced.stream()
            .filter(a -> isAlertVisibleToUser(a, currentUser, currentVendorId, authorizedProjects))
            .filter(a -> blank(projectId) || "ALL".equalsIgnoreCase(projectId) || (a.getProject() != null && projectId.trim().equalsIgnoreCase(a.getProject().getId())))
            .filter(a -> blank(workZoneId) || (a.getWorkZone() != null && workZoneId.trim().equalsIgnoreCase(a.getWorkZone().getId())))
            .filter(a -> blank(vendorId) || (a.getVendor() != null && vendorId.trim().equalsIgnoreCase(a.getVendor().getId())))
            .filter(a -> severity == null || a.getSeverity() == severity)
            .filter(a -> category == null || a.getAlertCategory() == category)
            .filter(a -> status == null || a.getStatus() == status)
            .filter(a -> blank(search) || containsIgnoreCase(a.getTitle(), search)
                || containsIgnoreCase(a.getMessage(), search)
                || containsIgnoreCase(a.getAlertCode(), search))
            .sorted(Comparator
                .comparing((OperationalAlert a) -> a.getStatus() == AlertStatus.RESOLVED ? 1 : 0)
                .thenComparingInt(a -> severityOrder(a.getSeverity()))
                .thenComparing(OperationalAlert::getCreatedAt, Comparator.reverseOrder()))
            .map(this::toAlertDto)
            .toList();
    }

    @Transactional
    public int synchronizeAlertsExplicit() {
        List<OperationalAlert> synced = alertSyncService.synchronizeAllAlerts(
            projectRepository.findAll(),
            workAssignmentRepository.findAll(),
            qualityAssessmentRepository.findAll(),
            milestoneRepository.findAll(),
            workerRepository.findAll(),
            workerCertificationRepository.findAll(),
            workerIncidentRepository.findAll(),
            workerSiteAccessRepository.findAll()
        );
        return synced.size();
    }

    @Transactional
    public OperationalAlertDto acknowledgeAlert(String alertId, AlertActionRequest request, User currentUser) {
        OperationalAlert alert = alertRepository.findById(alertId)
            .orElseGet(() -> {
                synchronizeAlertsExplicit();
                return alertRepository.findById(alertId)
                    .orElseThrow(() -> new ResourceNotFoundException("Operational alert not found: " + alertId));
            });

        validateAlertMutationAuthorization(alert, currentUser, false);

        if (alert.getStatus() == AlertStatus.OPEN) {
            alert.setStatus(AlertStatus.ACKNOWLEDGED);
        }
        String comment = request != null && !blank(request.comment()) ? request.comment().trim() : "Acknowledged in Command Center.";
        alert.getAcknowledgements().add(new AlertAcknowledgement(alert, currentUser, AlertActionType.ACKNOWLEDGED, comment));
        OperationalAlert saved = alertRepository.save(alert);

        auditService.recordEvent(
            currentUser.getId(),
            "COMMAND_CENTER_ALERT_ACKNOWLEDGED",
            "OPERATIONAL_ALERT",
            saved.getId(),
            "Alert " + saved.getAlertCode() + " acknowledged by " + currentUser.getFullName(),
            comment
        );
        return toAlertDto(saved);
    }

    @Transactional
    public OperationalAlertDto resolveAlert(String alertId, AlertActionRequest request, User currentUser) {
        OperationalAlert alert = alertRepository.findById(alertId)
            .orElseGet(() -> {
                synchronizeAlertsExplicit();
                return alertRepository.findById(alertId)
                    .orElseThrow(() -> new ResourceNotFoundException("Operational alert not found: " + alertId));
            });

        validateAlertMutationAuthorization(alert, currentUser, true);

        if (request == null || blank(request.comment())) {
            throw new BadRequestException("A resolution note is required to resolve an operational alert.");
        }
        String notes = request.comment().trim();
        alert.setStatus(AlertStatus.RESOLVED);
        alert.setResolutionNotes(notes);
        alert.setResolvedAt(Instant.now());
        alert.setResolvedBy(currentUser);
        alert.getAcknowledgements().add(new AlertAcknowledgement(alert, currentUser, AlertActionType.RESOLVED, notes));
        OperationalAlert saved = alertRepository.save(alert);

        auditService.recordEvent(
            currentUser.getId(),
            "COMMAND_CENTER_ALERT_RESOLVED",
            "OPERATIONAL_ALERT",
            saved.getId(),
            "Alert " + saved.getAlertCode() + " resolved by " + currentUser.getFullName(),
            notes
        );
        return toAlertDto(saved);
    }

    @Transactional(readOnly = true)
    public DashboardPreferenceDto getPreferences(User currentUser) {
        return getOrCreatePreferences(currentUser);
    }

    @Transactional
    public DashboardPreferenceDto updatePreferences(UpdateDashboardPreferenceRequest req, User currentUser) {
        DashboardPreference pref = preferenceRepository.findByUserId(currentUser.getId())
            .orElseGet(() -> new DashboardPreference(currentUser));

        if (req.defaultProjectId() != null) {
            if (req.defaultProjectId().isBlank() || "ALL".equalsIgnoreCase(req.defaultProjectId())) {
                pref.setDefaultProject(null);
            } else {
                Project proj = projectRepository.findById(req.defaultProjectId().trim())
                    .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + req.defaultProjectId()));
                pref.setDefaultProject(proj);
            }
        }
        if (req.autoRefreshEnabled() != null) {
            pref.setAutoRefreshEnabled(req.autoRefreshEnabled());
        }
        if (req.refreshIntervalSeconds() != null) {
            pref.setRefreshIntervalSeconds(req.refreshIntervalSeconds());
        }
        if (req.compactKpis() != null) {
            pref.setCompactKpis(req.compactKpis());
        }
        if (!blank(req.preferredMapLayer())) {
            pref.setPreferredMapLayer(req.preferredMapLayer().trim().toUpperCase());
        }
        if (req.savedFiltersJson() != null) {
            pref.setSavedFiltersJson(req.savedFiltersJson());
        }

        DashboardPreference saved = preferenceRepository.save(pref);
        return toPreferenceDto(saved);
    }

    private DashboardPreferenceDto getOrCreatePreferences(User currentUser) {
        DashboardPreference pref = preferenceRepository.findByUserId(currentUser.getId())
            .orElseGet(() -> new DashboardPreference(currentUser));
        return toPreferenceDto(pref);
    }

    private void validateAlertMutationAuthorization(OperationalAlert alert, User user, boolean resolving) {
        UserRole role = user.getRole();
        if (role == UserRole.PLATFORM_ADMIN) {
            return;
        }
        if (role == UserRole.PROJECT_MANAGER) {
            if (alert.getProject() == null || alert.getProject().getProjectManager() == null
                || !alert.getProject().getProjectManager().getId().equals(user.getId())) {
                throw new ForbiddenException("Project Managers may only manage alerts within their assigned projects.");
            }
            return;
        }
        if (role == UserRole.FIELD_ENGINEER) {
            boolean fieldCategory = alert.getAlertCategory() == AlertCategory.SAFETY_INCIDENT
                || alert.getAlertCategory() == AlertCategory.WORKER_ACCESS_VIOLATION
                || alert.getAlertCategory() == AlertCategory.EXPIRED_CERTIFICATION
                || alert.getAlertCategory() == AlertCategory.REPEATED_QUALITY_FAILURE;
            if (!fieldCategory) {
                throw new ForbiddenException("Field Engineers can only acknowledge or resolve field inspection and safety alerts.");
            }
            return;
        }
        if (role == UserRole.FINANCE_OFFICER && !resolving && alert.getAlertCategory() == AlertCategory.DELAYED_MILESTONE) {
            return;
        }
        throw new ForbiddenException("Your role is not authorized to modify operational alert state.");
    }

    private Set<String> computeVendorProjectIds(String vendorId, List<ProjectVendor> allPv, List<WorkAssignment> allAssignments) {
        if (vendorId == null) return Collections.emptySet();
        Set<String> ids = new HashSet<>();
        for (ProjectVendor pv : allPv) {
            if (pv.getVendor().getId().equals(vendorId) && "ACTIVE".equalsIgnoreCase(pv.getAssociationStatus())) {
                ids.add(pv.getProject().getId());
            }
        }
        for (WorkAssignment a : allAssignments) {
            if (a.getVendor().getId().equals(vendorId)) {
                ids.add(a.getProject().getId());
            }
        }
        return ids;
    }

    private boolean isProjectAuthorized(Project p, User currentUser, Set<String> vendorProjectIds) {
        if (currentUser.getRole() == UserRole.PROJECT_MANAGER) {
            return p.getProjectManager() != null && p.getProjectManager().getId().equals(currentUser.getId());
        }
        if (currentUser.getRole() == UserRole.VENDOR) {
            return vendorProjectIds.contains(p.getId());
        }
        return true;
    }

    private boolean matchesProjectFilters(
        Project p,
        String projectId,
        String pincode,
        String workZoneId,
        String vendorId,
        String status,
        LocalDate startDate,
        LocalDate endDate,
        String search,
        List<WorkZone> allZones,
        List<WorkAssignment> allAssignments,
        List<ProjectVendor> allProjectVendors
    ) {
        if (!blank(projectId) && !"ALL".equalsIgnoreCase(projectId)) {
            if (!p.getId().equalsIgnoreCase(projectId.trim()) && !p.getProjectCode().equalsIgnoreCase(projectId.trim())) {
                return false;
            }
        }
        if (!blank(pincode)) {
            boolean projectPincodeMatches = pincode.trim().equalsIgnoreCase(p.getPrimaryPincode());
            boolean zonePincodeMatches = allZones.stream().anyMatch(z ->
                z.getProject().getId().equals(p.getId()) && pincode.trim().equalsIgnoreCase(z.getPincode())
            );
            if (!projectPincodeMatches && !zonePincodeMatches) {
                return false;
            }
        }
        if (!blank(workZoneId)) {
            boolean hasZone = allZones.stream().anyMatch(z -> z.getId().equalsIgnoreCase(workZoneId.trim()) && z.getProject().getId().equals(p.getId()));
            if (!hasZone) return false;
        }
        if (!blank(vendorId)) {
            boolean associated = allProjectVendors.stream().anyMatch(pv ->
                pv.getProject().getId().equals(p.getId()) && pv.getVendor().getId().equalsIgnoreCase(vendorId.trim())
            ) || allAssignments.stream().anyMatch(a ->
                a.getProject().getId().equals(p.getId()) && a.getVendor().getId().equalsIgnoreCase(vendorId.trim())
            );
            if (!associated) return false;
        }
        if (startDate != null && p.getTargetEndDate() != null && p.getTargetEndDate().isBefore(startDate)) {
            return false;
        }
        if (endDate != null && p.getStartDate() != null && p.getStartDate().isAfter(endDate)) {
            return false;
        }
        if (!blank(status)) {
            // If status matches ProjectStatus explicitly, enforce; otherwise check if project has assignment with that status
            try {
                ProjectStatus ps = ProjectStatus.valueOf(status.trim().toUpperCase());
                return p.getStatus() == ps;
            } catch (IllegalArgumentException ignored) {
                try {
                    AssignmentStatus as = AssignmentStatus.valueOf(status.trim().toUpperCase());
                    return allAssignments.stream().anyMatch(a -> a.getProject().getId().equals(p.getId()) && a.getStatus() == as);
                } catch (IllegalArgumentException ignored2) {
                    return true;
                }
            }
        }
        if (!blank(search)) {
            boolean matchesSelf = containsIgnoreCase(p.getProjectName(), search)
                || containsIgnoreCase(p.getProjectCode(), search)
                || containsIgnoreCase(p.getPrimaryPincode(), search)
                || containsIgnoreCase(p.getDistrict(), search);
            boolean matchesZone = allZones.stream().anyMatch(z -> z.getProject().getId().equals(p.getId())
                && (containsIgnoreCase(z.getZoneName(), search) || containsIgnoreCase(z.getZoneCode(), search)));
            boolean matchesAssignment = allAssignments.stream().anyMatch(a -> a.getProject().getId().equals(p.getId())
                && (containsIgnoreCase(a.getAssignmentCode(), search) || containsIgnoreCase(a.getVendor().getCompanyName(), search)));
            return matchesSelf || matchesZone || matchesAssignment;
        }
        return true;
    }

    private boolean matchesAssignmentStatusFilter(WorkAssignment a, String status) {
        if (blank(status)) return true;
        try {
            AssignmentStatus as = AssignmentStatus.valueOf(status.trim().toUpperCase());
            return a.getStatus() == as;
        } catch (IllegalArgumentException ignored) {
            return true;
        }
    }

    private boolean isProjectDelayed(Project p, List<WorkAssignment> allAssignments, List<ProjectMilestone> allMilestones, LocalDate today) {
        if (p.getStatus() == ProjectStatus.COMPLETED || p.getStatus() == ProjectStatus.CANCELLED) {
            return false;
        }
        if (p.getTargetEndDate() != null && p.getTargetEndDate().isBefore(today)) {
            return true;
        }
        boolean hasDelayedAssignment = allAssignments.stream().anyMatch(a ->
            a.getProject().getId().equals(p.getId())
                && a.getStatus() != AssignmentStatus.COMPLETED && a.getStatus() != AssignmentStatus.CANCELLED
                && a.getTargetEndDate() != null && a.getTargetEndDate().isBefore(today)
        );
        if (hasDelayedAssignment) return true;
        return allMilestones.stream().anyMatch(m ->
            m.getProject().getId().equals(p.getId()) && !m.getStatus().isTerminal()
                && m.getPlannedEndDate() != null && m.getPlannedEndDate().isBefore(today)
        );
    }

    private long computePendingInspectionsCount(List<WorkAssignment> assignments, List<HumanInspectionReview> reviews) {
        Set<String> reviewedAssignmentIds = new HashSet<>();
        long openReviews = 0;
        for (HumanInspectionReview r : reviews) {
            if (r.getReviewStatus() != ReviewStatus.COMPLETED) {
                openReviews++;
                if (r.getAssignment() != null) {
                    reviewedAssignmentIds.add(r.getAssignment().getId());
                }
            }
        }
        long awaitingWithoutOpenReview = assignments.stream()
            .filter(a -> a.getStatus() == AssignmentStatus.SUBMITTED_FOR_REVIEW && !reviewedAssignmentIds.contains(a.getId()))
            .count();
        return openReviews + awaitingWithoutOpenReview;
    }

    private List<CommandProjectPerformanceDto> buildProjectPerformance(
        List<Project> projects,
        List<ProjectVendor> allPv,
        List<WorkAssignment> allAssignments,
        List<ProjectMilestone> allMilestones,
        List<QualityAssessment> allAssessments,
        Set<String> blockedAssignmentIds,
        LocalDate today
    ) {
        List<CommandProjectPerformanceDto> list = new ArrayList<>();
        for (Project p : projects) {
            List<String> vendors = allPv.stream()
                .filter(pv -> pv.getProject().getId().equals(p.getId()) && "ACTIVE".equalsIgnoreCase(pv.getAssociationStatus()))
                .map(pv -> pv.getVendor().getCompanyName())
                .distinct()
                .sorted()
                .toList();

            List<WorkAssignment> pAssignments = allAssignments.stream()
                .filter(a -> a.getProject().getId().equals(p.getId()) && a.getStatus() != AssignmentStatus.CANCELLED)
                .toList();
            long totalA = pAssignments.size();
            long completedA = pAssignments.stream().filter(a -> a.getStatus() == AssignmentStatus.COMPLETED).count();
            long blockedA = pAssignments.stream().filter(a -> blockedAssignmentIds.contains(a.getId())).count();

            double plannedPct = computePlannedProgress(p.getStartDate(), p.getTargetEndDate(), today);
            Double actualPct = null;
            String progressDataStatus = "Insufficient progress data";

            if (p.getStatus() == ProjectStatus.COMPLETED) {
                actualPct = 100.0;
                progressDataStatus = "COMPLETED";
            } else if (totalA > 0) {
                actualPct = Math.round(((double) completedA / totalA) * 1000.0) / 10.0;
                progressDataStatus = "VERIFIED_ASSIGNMENTS";
            } else {
                List<ProjectMilestone> pMilestones = allMilestones.stream()
                    .filter(m -> m.getProject().getId().equals(p.getId()) && m.getStatus() != MilestoneStatus.CANCELLED)
                    .toList();
                if (!pMilestones.isEmpty()) {
                    long verifiedMs = pMilestones.stream()
                        .filter(m -> m.getStatus() == MilestoneStatus.ELIGIBLE_FOR_PAYMENT
                            || m.getStatus() == MilestoneStatus.PAYMENT_APPROVED
                            || m.getStatus() == MilestoneStatus.PAID)
                        .count();
                    actualPct = Math.round(((double) verifiedMs / pMilestones.size()) * 1000.0) / 10.0;
                    progressDataStatus = "VERIFIED_MILESTONES";
                }
            }

            long delayDays = 0;
            boolean delayed = false;
            if (p.getStatus() != ProjectStatus.COMPLETED && p.getStatus() != ProjectStatus.CANCELLED
                && p.getTargetEndDate() != null && p.getTargetEndDate().isBefore(today)) {
                delayed = true;
                delayDays = ChronoUnit.DAYS.between(p.getTargetEndDate(), today);
            } else if (isProjectDelayed(p, allAssignments, allMilestones, today)) {
                delayed = true;
            }
            String delayStatus = delayed
                ? (delayDays > 0 ? delayDays + "d overdue" : "Package overdue")
                : (p.getStatus() == ProjectStatus.COMPLETED ? "Completed" : "On Schedule");

            List<QualityAssessment> pAssessments = allAssessments.stream()
                .filter(qa -> qa.getAssignment() != null && qa.getAssignment().getProject().getId().equals(p.getId()))
                .toList();
            String qualityStatus = deriveQualityStatus(pAssessments);

            String health = deriveProjectHealth(p, delayed, blockedA, pAssessments);

            list.add(new CommandProjectPerformanceDto(
                p.getId(),
                p.getProjectCode(),
                p.getProjectName(),
                p.getDistrict() + ", " + p.getState() + " (" + p.getPrimaryPincode() + ")",
                p.getProjectManager() != null ? p.getProjectManager().getFullName() : "Unassigned",
                vendors,
                p.getStartDate(),
                p.getTargetEndDate(),
                p.getActualEndDate(),
                plannedPct,
                actualPct,
                progressDataStatus,
                health,
                delayed,
                delayDays,
                delayStatus,
                qualityStatus,
                p.getStatus().name(),
                totalA,
                completedA,
                blockedA
            ));
        }
        return list;
    }

    private double computePlannedProgress(LocalDate start, LocalDate end, LocalDate today) {
        if (start == null || end == null || !end.isAfter(start)) return 0.0;
        if (today.isBefore(start)) return 0.0;
        if (!today.isBefore(end)) return 100.0;
        long totalDays = ChronoUnit.DAYS.between(start, end);
        long elapsed = ChronoUnit.DAYS.between(start, today);
        return Math.round(((double) elapsed / totalDays) * 1000.0) / 10.0;
    }

    private String deriveQualityStatus(List<QualityAssessment> assessments) {
        if (assessments.isEmpty()) return "NO_INSPECTIONS";
        boolean hasFail = assessments.stream().anyMatch(q -> q.getStatus() == AssessmentStatus.FAIL);
        if (hasFail) return "FAILED";
        boolean hasFlag = assessments.stream().anyMatch(q -> q.getStatus() == AssessmentStatus.FLAGGED || q.getStatus() == AssessmentStatus.REQUIRES_HUMAN_REVIEW);
        if (hasFlag) return "ATTENTION_REQUIRED";
        return "PASSING";
    }

    private String deriveProjectHealth(Project p, boolean delayed, long blockedCount, List<QualityAssessment> pAssessments) {
        if (p.getStatus() == ProjectStatus.COMPLETED) return "COMPLETED";
        if (p.getStatus() == ProjectStatus.CANCELLED) return "CANCELLED";
        if (p.getStatus() == ProjectStatus.ON_HOLD) return "ON_HOLD";
        if (p.getStatus() == ProjectStatus.PLANNED) return "PLANNED";
        boolean hasFail = pAssessments.stream().anyMatch(q -> q.getStatus() == AssessmentStatus.FAIL);
        if (delayed || hasFail) return "CRITICAL";
        if (blockedCount > 0) return "AT_RISK";
        return "HEALTHY";
    }

    private List<CommandMapZoneDto> buildMapZones(
        List<WorkZone> zones,
        List<WorkAssignment> assignments,
        Set<String> blockedAssignmentIds,
        List<QualityAssessment> assessments,
        List<HumanInspectionReview> reviews,
        List<WorkerIncident> openIncidents,
        List<WorkerSiteAccess> onSiteLogs,
        LocalDate today,
        boolean isFinance
    ) {
        List<CommandMapZoneDto> out = new ArrayList<>();
        for (WorkZone z : zones) {
            List<WorkAssignment> zAssignments = assignments.stream()
                .filter(a -> a.getWorkZone().getId().equals(z.getId()) && a.getStatus() != AssignmentStatus.CANCELLED)
                .toList();

            long totalA = zAssignments.size();
            long activeA = zAssignments.stream().filter(a -> a.getStatus() == AssignmentStatus.ASSIGNED || a.getStatus() == AssignmentStatus.ACCEPTED || a.getStatus() == AssignmentStatus.IN_PROGRESS).count();
            long completedA = zAssignments.stream().filter(a -> a.getStatus() == AssignmentStatus.COMPLETED).count();
            long blockedA = zAssignments.stream().filter(a -> blockedAssignmentIds.contains(a.getId())).count();
            long delayedA = zAssignments.stream().filter(a -> a.getStatus() != AssignmentStatus.COMPLETED && a.getTargetEndDate() != null && a.getTargetEndDate().isBefore(today)).count();

            Set<String> zAssignIds = zAssignments.stream().map(WorkAssignment::getId).collect(Collectors.toSet());
            long pendingInspections = computePendingInspectionsCount(zAssignments, reviews.stream().filter(r -> r.getAssignment() != null && zAssignIds.contains(r.getAssignment().getId())).toList());

            long zoneIncidents = isFinance ? 0 : openIncidents.stream()
                .filter(inc -> inc.getWorkZone() != null && inc.getWorkZone().getId().equals(z.getId()))
                .count();
            long zoneWorkers = isFinance ? 0 : onSiteLogs.stream()
                .filter(sa -> sa.getWorkZone() != null && sa.getWorkZone().getId().equals(z.getId()))
                .count();

            List<String> vendorNames = zAssignments.stream()
                .map(a -> a.getVendor().getCompanyName())
                .distinct()
                .toList();
            String latestVendor = zAssignments.isEmpty() ? null : zAssignments.get(0).getVendor().getCompanyName();
            String latestWorkType = zAssignments.isEmpty() ? null : zAssignments.get(0).getWorkType().name();

            String visualStatus;
            if (blockedA > 0) visualStatus = "BLOCKED";
            else if (delayedA > 0) visualStatus = "DELAYED";
            else if (totalA > 0 && completedA == totalA) visualStatus = "COMPLETED";
            else if (activeA > 0 || pendingInspections > 0) visualStatus = "IN_PROGRESS";
            else visualStatus = z.getStatus().name();

            String dependencyStatus = blockedA > 0 ? "BLOCKED (" + blockedA + ")" : "CLEAR";

            out.add(new CommandMapZoneDto(
                z.getId(),
                z.getZoneCode(),
                z.getZoneName(),
                z.getProject().getId(),
                z.getProject().getProjectCode(),
                z.getProject().getProjectName(),
                z.getPincode(),
                z.getLocality(),
                z.getDistrict(),
                z.getState(),
                z.getCenterLatitude() != null ? z.getCenterLatitude().doubleValue() : null,
                z.getCenterLongitude() != null ? z.getCenterLongitude().doubleValue() : null,
                z.getGeofenceRadiusMeters(),
                z.getBoundaryPolygonJson(),
                z.getStatus().name(),
                visualStatus,
                vendorNames,
                latestVendor,
                latestWorkType,
                activeA,
                totalA,
                blockedA,
                completedA,
                delayedA,
                pendingInspections,
                zoneIncidents,
                zoneWorkers,
                dependencyStatus,
                blockedA > 0 ? "Upstream prerequisite clearance pending" : null
            ));
        }
        return out;
    }

    private List<CommandVendorMetricDto> buildVendorMetrics(
        List<Vendor> vendors,
        List<WorkAssignment> assignments,
        Set<String> blockedAssignmentIds,
        List<QualityAssessment> assessments,
        List<InfrastructureDefect> defects,
        List<CorrectiveAction> correctiveActions
    ) {
        List<CommandVendorMetricDto> out = new ArrayList<>();
        for (Vendor v : vendors) {
            List<WorkAssignment> vAssignments = assignments.stream()
                .filter(a -> a.getVendor().getId().equals(v.getId()) && a.getStatus() != AssignmentStatus.CANCELLED)
                .toList();

            long assigned = vAssignments.size();
            long completed = vAssignments.stream().filter(a -> a.getStatus() == AssignmentStatus.COMPLETED).count();
            long onTime = vAssignments.stream()
                .filter(a -> a.getStatus() == AssignmentStatus.COMPLETED
                    && a.getTargetEndDate() != null
                    && a.getActualEndDate() != null
                    && !a.getActualEndDate().isAfter(a.getTargetEndDate()))
                .count();
            long pending = vAssignments.stream().filter(a -> a.getStatus() != AssignmentStatus.COMPLETED).count();
            long blocked = vAssignments.stream().filter(a -> blockedAssignmentIds.contains(a.getId())).count();
            long zonesCount = vAssignments.stream().map(a -> a.getWorkZone().getId()).distinct().count();

            Set<String> vAssignIds = vAssignments.stream().map(WorkAssignment::getId).collect(Collectors.toSet());
            List<QualityAssessment> vQa = assessments.stream()
                .filter(q -> q.getAssignment() != null && vAssignIds.contains(q.getAssignment().getId()))
                .toList();
            long passedQa = vQa.stream().filter(q -> q.getStatus() == AssessmentStatus.PASS).count();
            long failedQa = vQa.stream().filter(q -> q.getStatus() == AssessmentStatus.FAIL).count();

            long repeatedDefects = defects.stream()
                .filter(d -> d.getVendor() != null && d.getVendor().getId().equals(v.getId()) && d.isRecurring())
                .count();

            List<CorrectiveAction> vActions = correctiveActions.stream()
                .filter(ca -> ca.getVendor() != null && ca.getVendor().getId().equals(v.getId()))
                .toList();
            long openActions = vActions.stream().filter(ca -> ca.getStatus() != CorrectiveActionStatus.CLOSED && ca.getStatus() != CorrectiveActionStatus.CANCELLED && ca.getStatus() != CorrectiveActionStatus.VERIFIED).count();
            long closedActions = vActions.stream().filter(ca -> ca.getStatus() == CorrectiveActionStatus.CLOSED || ca.getStatus() == CorrectiveActionStatus.VERIFIED).count();

            out.add(new CommandVendorMetricDto(
                v.getId(),
                v.getVendorCode(),
                v.getCompanyName(),
                v.getStatus().name(),
                assigned,
                completed,
                onTime,
                passedQa,
                failedQa,
                repeatedDefects,
                openActions,
                closedActions,
                pending,
                blocked,
                zonesCount
            ));
        }
        return out;
    }

    private CommandRoleSectionDto buildRoleSection(
        User user,
        String currentVendorId,
        List<Project> filteredProjects,
        List<Worker> scopedWorkers,
        List<WorkAssignment> filteredAssignments,
        List<HumanInspectionReview> scopedReviews,
        List<ProjectMilestone> scopedMilestones,
        List<OperationalAlertDto> filteredAlerts
    ) {
        UserRole role = user.getRole();
        Set<String> projIds = filteredProjects.stream().map(Project::getId).collect(Collectors.toSet());

        long workerApprovalsPending = role == UserRole.FINANCE_OFFICER ? 0
            : scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.PENDING_REVIEW).count();
        long qualityReviewsPending = scopedReviews.stream().filter(r -> r.getReviewStatus() != ReviewStatus.COMPLETED).count();
        long milestoneApprovalsPending = scopedMilestones.stream().filter(m -> PENDING_MILESTONE_STATES.contains(m.getStatus())).count();
        long pendingManagerApprovals = workerApprovalsPending + qualityReviewsPending + milestoneApprovalsPending;

        long securityAlerts = (role == UserRole.PLATFORM_ADMIN)
            ? filteredAlerts.stream().filter(a -> !"RESOLVED".equals(a.status())
                && ("SAFETY_INCIDENT".equals(a.category()) || "WORKER_ACCESS_VIOLATION".equals(a.category()))).count()
            : 0;
        long suspendedWorkers = role == UserRole.FINANCE_OFFICER ? 0
            : scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.SUSPENDED).count();
        long vendorAvailableWorkers = scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.APPROVED).count();
        long vendorAssignedWorkers = scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.ASSIGNED || w.getCurrentStatus() == WorkerStatus.ACTIVE_ON_SITE).count();

        long evidenceSubmittedCount = role == UserRole.FINANCE_OFFICER ? 0
            : filteredAssignments.stream()
                .mapToLong(a -> evidenceRepository.countByWorkAssignmentIdAndIsDeletedFalse(a.getId()))
                .sum();

        List<VendorPaymentRequest> paymentRequests = paymentRequestRepository.findAll().stream()
            .filter(pr -> projIds.contains(pr.getProject().getId()))
            .filter(pr -> currentVendorId == null || pr.getVendor().getId().equals(currentVendorId))
            .toList();
        List<PaymentAuthorization> authorizations = projIds.isEmpty() ? List.of() : paymentAuthorizationRepository.findAll().stream()
            .filter(pa -> projIds.contains(pa.getProject().getId()))
            .filter(pa -> currentVendorId == null || pa.getVendor().getId().equals(currentVendorId))
            .toList();

        long milestonesAwaitingFin = scopedMilestones.stream()
            .filter(m -> m.getStatus() == MilestoneStatus.ELIGIBLE_FOR_PAYMENT || m.getStatus() == MilestoneStatus.PAYMENT_REQUESTED)
            .count();
        long approvedAuthorizations = authorizations.stream()
            .filter(pa -> pa.getStatus() == PaymentAuthorizationStatus.AUTHORIZED || pa.getStatus() == PaymentAuthorizationStatus.SETTLED_SIMULATED)
            .count();
        BigDecimal authorizedTotal = authorizations.stream()
            .filter(pa -> pa.getStatus() == PaymentAuthorizationStatus.AUTHORIZED || pa.getStatus() == PaymentAuthorizationStatus.PROCESSING || pa.getStatus() == PaymentAuthorizationStatus.SETTLED_SIMULATED)
            .map(PaymentAuthorization::getAuthorizedAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal disbursedTotal = authorizations.stream()
            .filter(pa -> pa.getStatus() == PaymentAuthorizationStatus.SETTLED_SIMULATED)
            .map(PaymentAuthorization::getAuthorizedAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        long pendingPayReqs = paymentRequests.stream()
            .filter(pr -> pr.getStatus() == PaymentRequestStatus.SUBMITTED || pr.getStatus() == PaymentRequestStatus.UNDER_FINANCIAL_REVIEW)
            .count();

        String focusTitle;
        String focusDesc;
        switch (role) {
            case PLATFORM_ADMIN -> {
                focusTitle = "Global Platform Governance & Operational Oversight";
                focusDesc = "Full visibility across infrastructure portfolios, contractor delivery, audit integrity, and active workforce safety policies.";
            }
            case PROJECT_MANAGER -> {
                focusTitle = "Assigned Corridor Execution & Approval Queue";
                focusDesc = "Monitoring assigned infrastructure schedules, pending worker & milestone approvals, quality outcomes, and dependency blocks.";
            }
            case VENDOR -> {
                focusTitle = "Contractor Dispatch, Workforce Readiness & QA Standing";
                focusDesc = "Scoped strictly to your company's assigned projects, work zones, approved site workforce, and inspection outcomes.";
            }
            case FIELD_ENGINEER -> {
                focusTitle = "Field QA Queue, Site Attendance & Incident Response";
                focusDesc = "Focused on pending evidence inspections, on-site headcount presence, certification compliance, and safety incident triage.";
            }
            case FINANCE_OFFICER -> {
                focusTitle = "Milestone Verification, Expenditure & Escrow Authorization";
                focusDesc = "Restricted financial oversight covering verified milestones, payment requests, and simulated disbursement totals without worker PII exposure.";
            }
            default -> {
                focusTitle = "Operations Command";
                focusDesc = "Infrastructure operations summary.";
            }
        }

        return new CommandRoleSectionDto(
            role.name(),
            focusTitle,
            focusDesc,
            pendingManagerApprovals,
            securityAlerts,
            suspendedWorkers,
            vendorAvailableWorkers,
            vendorAssignedWorkers,
            evidenceSubmittedCount,
            milestonesAwaitingFin,
            approvedAuthorizations,
            authorizedTotal,
            disbursedTotal,
            pendingPayReqs
        );
    }

    private boolean isAlertVisibleToUser(OperationalAlert alert, User user, String currentVendorId, List<Project> authorizedProjects) {
        UserRole role = user.getRole();
        if (role == UserRole.PLATFORM_ADMIN) return true;
        if (role == UserRole.FINANCE_OFFICER) {
            AlertCategory cat = alert.getAlertCategory();
            return cat == AlertCategory.DELAYED_MILESTONE
                || cat == AlertCategory.PROJECT_DELAY
                || cat == AlertCategory.MATERIAL_SHORTAGE
                || cat == AlertCategory.DEPENDENCY_CONFLICT;
        }
        Set<String> authProjectIds = authorizedProjects.stream().map(Project::getId).collect(Collectors.toSet());
        if (role == UserRole.PROJECT_MANAGER) {
            return alert.getProject() != null && authProjectIds.contains(alert.getProject().getId());
        }
        if (role == UserRole.VENDOR) {
            if (currentVendorId == null) return false;
            return alert.getVendor() != null && currentVendorId.equals(alert.getVendor().getId());
        }
        return true;
    }

    private boolean matchesAlertFilters(OperationalAlert a, Set<String> filteredProjectIds, String workZoneId, String vendorId, String search) {
        if (a.getProject() != null && !filteredProjectIds.contains(a.getProject().getId())) {
            return false;
        }
        if (!blank(workZoneId) && (a.getWorkZone() == null || !workZoneId.trim().equalsIgnoreCase(a.getWorkZone().getId()))) {
            return false;
        }
        if (!blank(vendorId) && (a.getVendor() == null || !vendorId.trim().equalsIgnoreCase(a.getVendor().getId()))) {
            return false;
        }
        if (!blank(search)) {
            return containsIgnoreCase(a.getTitle(), search)
                || containsIgnoreCase(a.getMessage(), search)
                || containsIgnoreCase(a.getAlertCode(), search)
                || (a.getProject() != null && containsIgnoreCase(a.getProject().getProjectName(), search));
        }
        return true;
    }

    private int severityOrder(AlertSeverity s) {
        return switch (s) {
            case CRITICAL -> 0;
            case HIGH -> 1;
            case MEDIUM -> 2;
            case LOW -> 3;
            case INFO -> 4;
        };
    }

    private OperationalAlertDto toAlertDto(OperationalAlert a) {
        List<AlertAcknowledgementDto> history = a.getAcknowledgements().stream()
            .map(ack -> new AlertAcknowledgementDto(
                ack.getId(),
                ack.getActor() != null ? ack.getActor().getId() : null,
                ack.getActor() != null ? ack.getActor().getFullName() : "System",
                ack.getActor() != null && ack.getActor().getRole() != null ? ack.getActor().getRole().name() : "SYSTEM",
                ack.getActionType().name(),
                ack.getComment(),
                ack.getCreatedAt()
            ))
            .toList();

        return new OperationalAlertDto(
            a.getId(),
            a.getAlertCode(),
            a.getAlertCategory().name(),
            a.getSeverity().name(),
            a.getSourceModule(),
            a.getTitle(),
            a.getMessage(),
            a.getProject() != null ? a.getProject().getId() : null,
            a.getProject() != null ? a.getProject().getProjectCode() : null,
            a.getProject() != null ? a.getProject().getProjectName() : null,
            a.getWorkZone() != null ? a.getWorkZone().getId() : null,
            a.getWorkZone() != null ? a.getWorkZone().getZoneCode() : null,
            a.getWorkZone() != null ? a.getWorkZone().getZoneName() : null,
            a.getVendor() != null ? a.getVendor().getId() : null,
            a.getVendor() != null ? a.getVendor().getCompanyName() : null,
            a.getAssignment() != null ? a.getAssignment().getId() : null,
            a.getReferenceType(),
            a.getReferenceId(),
            a.getResponsibleUser() != null ? a.getResponsibleUser().getFullName() : "Unassigned",
            a.getResponsibleUser() != null && a.getResponsibleUser().getRole() != null ? a.getResponsibleUser().getRole().name() : null,
            a.getStatus().name(),
            a.getResolutionNotes(),
            a.getCreatedAt(),
            a.getUpdatedAt(),
            a.getResolvedAt(),
            a.getResolvedBy() != null ? a.getResolvedBy().getFullName() : null,
            history
        );
    }

    private DashboardPreferenceDto toPreferenceDto(DashboardPreference pref) {
        return new DashboardPreferenceDto(
            pref.getId(),
            pref.getUser().getId(),
            pref.getDefaultProject() != null ? pref.getDefaultProject().getId() : null,
            pref.isAutoRefreshEnabled(),
            pref.getRefreshIntervalSeconds() != null ? pref.getRefreshIntervalSeconds() : 60,
            pref.isCompactKpis(),
            pref.getPreferredMapLayer(),
            pref.getSavedFiltersJson(),
            pref.getUpdatedAt()
        );
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static boolean containsIgnoreCase(String field, String query) {
        if (field == null || query == null) return false;
        return field.toLowerCase().contains(query.trim().toLowerCase());
    }
}
