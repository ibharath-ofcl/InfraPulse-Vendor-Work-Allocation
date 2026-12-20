package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.finance.entity.MilestoneWorkAssignment;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.finance.enums.AgreementStatus;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentPolicy;
import com.infrapulse.modules.finance.repository.MilestoneWorkAssignmentRepository;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.humanreview.entity.CorrectiveAction;
import com.infrapulse.modules.humanreview.model.CorrectiveActionStatus;
import com.infrapulse.modules.humanreview.repository.CorrectiveActionRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.entity.ProjectVendor;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.enums.ProjectType;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.quality.entity.QualityAssessment;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.quality.repository.QualityAssessmentRepository;
import com.infrapulse.modules.smartbid.dto.SmartBidExecutionDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentPriority;
import com.infrapulse.modules.workassignment.enums.WorkType;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.enums.AssignmentStatus;
import com.infrapulse.modules.workertrust.repository.WorkerProjectAssignmentRepository;
import com.infrapulse.modules.workertrust.service.WorkerNotificationService;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.enums.ZoneStatus;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.Year;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class SmartBidExecutionTrackerService {

    private final BidExecutionBaselineRepository baselineRepository;
    private final ExecutionCommitmentDeviationRepository deviationRepository;
    private final BidTechnicalProposalRepository technicalProposalRepository;
    private final BidResourceCommitmentRepository commitmentRepository;
    private final ProjectRepository projectRepository;
    private final ProjectVendorRepository projectVendorRepository;
    private final VendorAgreementRepository agreementRepository;
    private final ProjectMilestoneRepository milestoneRepository;
    private final WorkerProjectAssignmentRepository workerProjectAssignmentRepository;
    private final VendorEquipmentAssetRepository equipmentAssetRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final QualityAssessmentRepository qualityAssessmentRepository;
    private final CorrectiveActionRepository correctiveActionRepository;
    private final VendorRepository vendorRepository;
    private final SmartBidAuditService auditService;
    private final WorkerNotificationService notificationService;
    private WorkZoneRepository workZoneRepository;
    private MilestoneWorkAssignmentRepository milestoneWorkAssignmentRepository;
    private com.infrapulse.security.TenantAccessGuard tenantAccessGuard;
    private TenderEvaluationCommitteeRepository committeeRepository;
    private BidEvaluationRepository bidEvaluationRepository;

    @Autowired(required = false)
    public void setExecutionProvisioningRepositories(
        WorkZoneRepository workZoneRepository,
        MilestoneWorkAssignmentRepository milestoneWorkAssignmentRepository
    ) {
        this.workZoneRepository = workZoneRepository;
        this.milestoneWorkAssignmentRepository = milestoneWorkAssignmentRepository;
    }

    @Autowired(required = false)
    public void setTenantAccessGuard(com.infrapulse.security.TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Autowired(required = false)
    public void setCommitteeRepository(TenderEvaluationCommitteeRepository committeeRepository) {
        this.committeeRepository = committeeRepository;
    }

    @Autowired(required = false)
    public void setBidEvaluationRepository(BidEvaluationRepository bidEvaluationRepository) {
        this.bidEvaluationRepository = bidEvaluationRepository;
    }

    public SmartBidExecutionTrackerService(
        BidExecutionBaselineRepository baselineRepository,
        ExecutionCommitmentDeviationRepository deviationRepository,
        BidTechnicalProposalRepository technicalProposalRepository,
        BidResourceCommitmentRepository commitmentRepository,
        ProjectRepository projectRepository,
        ProjectVendorRepository projectVendorRepository,
        VendorAgreementRepository agreementRepository,
        ProjectMilestoneRepository milestoneRepository,
        WorkerProjectAssignmentRepository workerProjectAssignmentRepository,
        VendorEquipmentAssetRepository equipmentAssetRepository,
        WorkAssignmentRepository workAssignmentRepository,
        QualityAssessmentRepository qualityAssessmentRepository,
        CorrectiveActionRepository correctiveActionRepository,
        VendorRepository vendorRepository,
        SmartBidAuditService auditService,
        WorkerNotificationService notificationService
    ) {
        this.baselineRepository = baselineRepository;
        this.deviationRepository = deviationRepository;
        this.technicalProposalRepository = technicalProposalRepository;
        this.commitmentRepository = commitmentRepository;
        this.projectRepository = projectRepository;
        this.projectVendorRepository = projectVendorRepository;
        this.agreementRepository = agreementRepository;
        this.milestoneRepository = milestoneRepository;
        this.workerProjectAssignmentRepository = workerProjectAssignmentRepository;
        this.equipmentAssetRepository = equipmentAssetRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.qualityAssessmentRepository = qualityAssessmentRepository;
        this.correctiveActionRepository = correctiveActionRepository;
        this.vendorRepository = vendorRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    @Transactional
    public BidExecutionBaseline createOrLinkExecutionBaseline(TenderAward award, String explicitProjectId, User actor) {
        Optional<BidExecutionBaseline> existing = baselineRepository.findByAwardId(award.getId());
        if (existing.isPresent()) {
            return existing.get();
        }

        Tender tender = award.getTender();
        ContractorBid winningBid = award.getWinningBid();
        Vendor contractor = award.getContractor();

        // 1. Resolve or create execution Project without creating duplicates
        Project project = null;
        if (explicitProjectId != null && !explicitProjectId.isBlank()) {
            project = projectRepository.findById(explicitProjectId)
                .orElseThrow(() -> new ResourceNotFoundException("Target project not found: " + explicitProjectId));
        } else if (tender.getProject() != null) {
            project = tender.getProject();
        } else {
            project = createExecutionProjectFromTender(tender, award, actor);
        }

        if (tender.getProject() == null) {
            tender.setProject(project);
        }

        // 2. Associate winning contractor with project via ProjectVendor (reusing existing entity)
        if (!projectVendorRepository.existsByProjectIdAndVendorIdAndAssociationStatus(project.getId(), contractor.getId(), "ACTIVE")) {
            ProjectVendor pv = new ProjectVendor();
            pv.setProject(project);
            pv.setVendor(contractor);
            pv.setAssociatedBy(actor);
            pv.setAssociationStatus("ACTIVE");
            projectVendorRepository.save(pv);
        }

        // 3. Link or create VendorAgreement (preserving existing active agreements cleanly)
        final Project targetProject = project;
        VendorAgreement agreement = agreementRepository.findByProjectIdAndVendorId(targetProject.getId(), contractor.getId()).stream()
            .filter(a -> a.getStatus() == AgreementStatus.ACTIVE)
            .findFirst()
            .orElseGet(() -> createAwardAgreement(targetProject, contractor, award, actor));

        // 4. Freeze promised resources from accepted bid into BidExecutionBaseline
        BidTechnicalProposal tech = technicalProposalRepository.findByBidId(winningBid.getId()).orElse(null);
        List<BidResourceCommitment> commitments = commitmentRepository.findByBidId(winningBid.getId());

        int promisedWorkers = sumResource(commitments, "WORKFORCE");
        int promisedEngineers = sumResource(commitments, "ENGINEER");
        int promisedSupervisors = sumResource(commitments, "SUPERVISOR");
        int promisedExcavators = commitments.stream()
            .filter(c -> "EQUIPMENT".equalsIgnoreCase(c.getResourceCategory()) && c.getResourceType().toLowerCase().contains("excavator"))
            .mapToInt(c -> c.getProposedQuantity().intValue())
            .sum();
        int promisedEquipmentTotal = sumResource(commitments, "EQUIPMENT");
        int promisedMilestones = countJsonMilestones(tech != null ? tech.getMilestonesJson() : null);

        BidExecutionBaseline baseline = new BidExecutionBaseline();
        baseline.setAward(award);
        baseline.setTender(tender);
        baseline.setProject(project);
        baseline.setAcceptedBid(winningBid);
        baseline.setContractor(contractor);
        baseline.setVendorAgreement(agreement);
        baseline.setApprovedAmount(award.getApprovedAmount());
        baseline.setPromisedDurationDays(tech != null ? tech.getProposedDurationDays() : tender.getExpectedDurationDays());
        baseline.setPromisedWorkers(promisedWorkers);
        baseline.setPromisedEngineers(promisedEngineers);
        baseline.setPromisedSupervisors(promisedSupervisors);
        baseline.setPromisedExcavators(promisedExcavators);
        baseline.setPromisedEquipmentTotal(promisedEquipmentTotal);
        baseline.setPromisedMilestones(promisedMilestones);

        Map<String, Object> snapMap = new LinkedHashMap<>();
        snapMap.put("awardNumber", award.getAwardNumber());
        snapMap.put("projectCode", project.getProjectCode());
        snapMap.put("contractorCode", contractor.getVendorCode());
        snapMap.put("approvedAmount", award.getApprovedAmount().toPlainString());
        snapMap.put("promisedDurationDays", baseline.getPromisedDurationDays());
        snapMap.put("promisedWorkers", promisedWorkers);
        snapMap.put("promisedEngineers", promisedEngineers);
        snapMap.put("promisedExcavators", promisedExcavators);
        baseline.setBaselineSnapshotJson(auditService.serializeCanonical(snapMap));

        BidExecutionBaseline saved = baselineRepository.save(baseline);

        // Lock pledged equipment assets onto this project
        LocalDate start = project.getStartDate() != null ? project.getStartDate() : LocalDate.now();
        LocalDate end = start.plusDays(baseline.getPromisedDurationDays());
        for (BidResourceCommitment c : commitments) {
            if (c.getEquipmentAsset() != null) {
                VendorEquipmentAsset eq = c.getEquipmentAsset();
                eq.setCurrentProject(project);
                eq.setAvailabilityStatus(EquipmentAvailabilityStatus.COMMITTED);
                eq.setCommittedFrom(c.getDeploymentStart() != null ? c.getDeploymentStart() : start);
                eq.setCommittedUntil(c.getDeploymentEnd() != null ? c.getDeploymentEnd() : end);
                equipmentAssetRepository.save(eq);
            }
        }

        // Provision execution baseline work zones, work assignments, and payment milestones if absent
        WorkAssignment initialAssignment = ensureExecutionZonesAndAssignments(project, tender, contractor, start, end, actor);
        ensureExecutionMilestones(project, tender, agreement, award, saved, initialAssignment, contractor, start, end, actor);

        auditService.recordTenderEvent(tender, winningBid.getId(), actor, "EXECUTION_BASELINE_CREATED", Map.of(
            "baselineId", saved.getId(),
            "projectId", project.getId(),
            "projectCode", project.getProjectCode(),
            "agreementCode", agreement.getAgreementCode(),
            "promisedWorkers", promisedWorkers,
            "promisedExcavators", promisedExcavators
        ), "Converted award " + award.getAwardNumber() + " to execution baseline on " + project.getProjectCode());

        return saved;
    }

    @Transactional(readOnly = true)
    public ExecutionPromiseTrackerDto getTrackerByAward(String awardId, User actor) {
        BidExecutionBaseline baseline = baselineRepository.findByAwardId(awardId)
            .orElseThrow(() -> new ResourceNotFoundException("Execution baseline not found for award: " + awardId));
        assertCanViewBaseline(baseline, actor);
        return buildTrackerDto(baseline);
    }

    @Transactional(readOnly = true)
    public ExecutionPromiseTrackerDto getTrackerByProject(String projectId, User actor) {
        List<BidExecutionBaseline> baselines = baselineRepository.findByProjectId(projectId);
        if (baselines.isEmpty()) {
            throw new ResourceNotFoundException("No SmartBid execution baseline linked to project: " + projectId);
        }
        BidExecutionBaseline baseline = baselines.get(0);
        assertCanViewBaseline(baseline, actor);
        return buildTrackerDto(baseline);
    }

    @Transactional(readOnly = true)
    public List<ExecutionPromiseTrackerDto> listAllTrackers(User actor) {
        List<BidExecutionBaseline> all;
        if (actor.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(actor.getId()).orElse(null);
            if (callerVendor == null) return List.of();
            all = baselineRepository.findByContractorId(callerVendor.getId());
        } else if (actor.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            Set<String> managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(actor);
            if (managedProjectIds.isEmpty()) return List.of();
            all = baselineRepository.findAll().stream()
                .filter(b -> b.getProject() != null && managedProjectIds.contains(b.getProject().getId()))
                .toList();
        } else {
            all = baselineRepository.findAll();
        }
        return all.stream().map(this::buildTrackerDto).toList();
    }

    @Transactional
    public ExecutionDeviationDto recordDeviation(String projectId, RecordExecutionDeviationRequest req, User actor) {
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            throw new ForbiddenException("Contractors are not permitted to self-certify or record commitment deviations.");
        }
        List<BidExecutionBaseline> baselines = baselineRepository.findByProjectId(projectId);
        if (baselines.isEmpty()) {
            throw new ResourceNotFoundException("No SmartBid baseline linked to project: " + projectId);
        }
        BidExecutionBaseline baseline = baselines.get(0);
        if (actor != null && actor.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            tenantAccessGuard.assertCanAccessProject(baseline.getProject(), actor, false, false);
        }

        ExecutionCommitmentDeviation dev = new ExecutionCommitmentDeviation();
        long seq = deviationRepository.getNextDeviationSequence();
        dev.setDeviationCode(String.format("DEV-%d-%06d", Year.now().getValue(), seq));
        dev.setProject(baseline.getProject());
        dev.setBaseline(baseline);
        dev.setDeviationType(req.deviationType());
        dev.setPromisedValue(req.promisedValue());
        dev.setActualValue(req.actualValue());
        dev.setVariancePct(computeNumericVariance(req.promisedValue(), req.actualValue()));
        dev.setSeverity(req.severity());
        dev.setEvidenceReference(req.evidenceReference());
        dev.setExplanation(req.explanation());
        dev.setReviewStatus("OPEN");
        ExecutionCommitmentDeviation saved = deviationRepository.save(dev);

        auditService.recordTenderEvent(baseline.getTender(), baseline.getAcceptedBid().getId(), actor, "EXECUTION_DEVIATION_RECORDED", Map.of(
            "deviationCode", saved.getDeviationCode(),
            "type", saved.getDeviationType().name(),
            "promised", saved.getPromisedValue(),
            "actual", saved.getActualValue()
        ), "Recorded commitment deviation " + saved.getDeviationCode() + " on " + baseline.getProject().getProjectCode());

        notificationService.notifyRoles(
            List.of(UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
            "SMARTBID_EXECUTION_DEVIATION",
            saved.getDeviationCode() + " on " + baseline.getProject().getProjectName() + ": " + saved.getExplanation(),
            "PROJECT",
            baseline.getProject().getId()
        );

        return toDeviationDto(saved);
    }

    @Transactional
    public ExecutionDeviationDto investigateDeviation(String deviationId, InvestigateDeviationRequest req, User actor) {
        ExecutionCommitmentDeviation dev = deviationRepository.findById(deviationId)
            .orElseThrow(() -> new ResourceNotFoundException("Deviation not found: " + deviationId));
        if (actor != null && actor.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            tenantAccessGuard.assertCanAccessProject(dev.getProject(), actor, false, false);
        }
        dev.setReviewStatus(req.reviewStatus().trim().toUpperCase());
        dev.setPmInvestigationNotes(req.pmInvestigationNotes().trim());
        dev.setReviewedBy(actor);
        ExecutionCommitmentDeviation saved = deviationRepository.save(dev);

        auditService.recordTenderEvent(dev.getBaseline().getTender(), dev.getBaseline().getAcceptedBid().getId(), actor, "EXECUTION_DEVIATION_INVESTIGATED", Map.of(
            "deviationCode", saved.getDeviationCode(),
            "reviewStatus", saved.getReviewStatus()
        ), "Updated investigation on deviation " + saved.getDeviationCode());

        return toDeviationDto(saved);
    }

    private ExecutionPromiseTrackerDto buildTrackerDto(BidExecutionBaseline b) {
        Project project = b.getProject();
        String projectId = project.getId();
        String vendorId = b.getContractor().getId();

        int actualAssignedWorkers = (int) workerProjectAssignmentRepository.findByProjectId(projectId).stream()
            .filter(w -> w.getVendor().getId().equals(vendorId) && w.getAssignmentStatus() == AssignmentStatus.ACTIVE)
            .count();

        List<VendorEquipmentAsset> committedAssets = equipmentAssetRepository.findByCurrentProjectId(projectId).stream()
            .filter(e -> e.getVendor().getId().equals(vendorId))
            .toList();
        int actualExcavators = (int) committedAssets.stream()
            .filter(e -> e.getEquipmentCategory().toLowerCase().contains("excavator"))
            .count();

        List<ProjectMilestone> milestones = milestoneRepository.findByProjectId(projectId).stream()
            .filter(m -> m.getVendor().getId().equals(vendorId))
            .toList();
        int completedMilestones = (int) milestones.stream()
            .filter(m -> m.getStatus() == MilestoneStatus.ELIGIBLE_FOR_PAYMENT
                || m.getStatus() == MilestoneStatus.PAYMENT_REQUESTED
                || m.getStatus() == MilestoneStatus.PAYMENT_APPROVED
                || m.getStatus() == MilestoneStatus.PARTIALLY_PAID
                || m.getStatus() == MilestoneStatus.PAID)
            .count();

        List<WorkAssignment> assignments = workAssignmentRepository.findByProjectId(projectId).stream()
            .filter(a -> a.getVendor().getId().equals(vendorId))
            .toList();

        long qaTotal = 0;
        long qaPassed = 0;
        for (WorkAssignment wa : assignments) {
            List<QualityAssessment> qas = qualityAssessmentRepository.findByAssignmentIdOrderByCreatedAtDesc(wa.getId());
            if (!qas.isEmpty()) {
                qaTotal++;
                QualityAssessment latest = qas.get(0);
                if (latest.getStatus() == AssessmentStatus.PASS) {
                    qaPassed++;
                }
            }
        }

        List<CorrectiveAction> cas = correctiveActionRepository.findByVendorIdOrderByCreatedAtDesc(vendorId).stream()
            .filter(ca -> ca.getAssignment() != null && ca.getAssignment().getProject().getId().equals(projectId))
            .toList();
        long openCa = cas.stream()
            .filter(ca -> ca.getStatus() != CorrectiveActionStatus.VERIFIED && ca.getStatus() != CorrectiveActionStatus.CLOSED)
            .count();

        long elapsedDays = project.getStartDate() != null
            ? Math.max(0L, ChronoUnit.DAYS.between(project.getStartDate(), LocalDate.now()))
            : 0L;

        List<ExecutionDeviationDto> deviations = deviationRepository.findByBaselineIdOrderByRecordedAtDesc(b.getId())
            .stream().map(this::toDeviationDto).toList();

        return new ExecutionPromiseTrackerDto(
            b.getId(),
            b.getAward().getId(),
            b.getAward().getAwardNumber(),
            b.getTender().getId(),
            b.getTender().getTenderNumber(),
            project.getId(),
            project.getProjectCode(),
            project.getProjectName(),
            b.getContractor().getId(),
            b.getContractor().getCompanyName(),
            b.getVendorAgreement() != null ? b.getVendorAgreement().getId() : null,
            b.getVendorAgreement() != null ? b.getVendorAgreement().getAgreementCode() : null,
            b.getApprovedAmount(),
            b.getVendorAgreement() != null ? b.getVendorAgreement().getContractValue() : b.getApprovedAmount(),
            b.getPromisedDurationDays(),
            elapsedDays,
            b.getPromisedWorkers(),
            actualAssignedWorkers,
            b.getPromisedEngineers(),
            b.getPromisedSupervisors(),
            b.getPromisedExcavators(),
            actualExcavators,
            b.getPromisedEquipmentTotal(),
            committedAssets.size(),
            b.getPromisedMilestones(),
            milestones.size(),
            completedMilestones,
            qaTotal,
            qaPassed,
            openCa,
            deviations,
            b.getApprovedAt()
        );
    }

    private ExecutionDeviationDto toDeviationDto(ExecutionCommitmentDeviation d) {
        return new ExecutionDeviationDto(
            d.getId(),
            d.getDeviationCode(),
            d.getProject().getId(),
            d.getBaseline().getId(),
            d.getDeviationType(),
            d.getPromisedValue(),
            d.getActualValue(),
            d.getVariancePct(),
            d.getSeverity(),
            d.getEvidenceReference(),
            d.getExplanation(),
            d.getReviewStatus(),
            d.getPmInvestigationNotes(),
            d.getReviewedBy() != null ? d.getReviewedBy().getFullName() : null,
            d.getRecordedAt()
        );
    }

    private void assertCanViewBaseline(BidExecutionBaseline baseline, User actor) {
        if (actor.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(actor.getId())
                .orElseThrow(() -> new ForbiddenException("No contractor linked to caller"));
            if (!callerVendor.getId().equals(baseline.getContractor().getId())) {
                throw new ForbiddenException("Contractors may only inspect their own awarded baselines");
            }
        } else if (actor.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            tenantAccessGuard.assertCanAccessProject(baseline.getProject(), actor, false, false);
        }
    }

    private WorkAssignment ensureExecutionZonesAndAssignments(
        Project project,
        Tender tender,
        Vendor contractor,
        LocalDate start,
        LocalDate end,
        User actor
    ) {
        if (workZoneRepository == null) {
            return workAssignmentRepository.findByProjectId(project.getId()).stream().findFirst().orElse(null);
        }

        WorkZone primaryZone = workZoneRepository.findByProjectId(project.getId()).stream().findFirst().orElse(null);
        if (primaryZone == null) {
            primaryZone = new WorkZone(
                UUID.randomUUID().toString(),
                "WZ-SB-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(),
                project,
                (tender.getWorkZoneSummary() != null && !tender.getWorkZoneSummary().isBlank())
                    ? tender.getWorkZoneSummary()
                    : project.getProjectName() + " Primary Corridor",
                tender.getScopeOfWork() != null ? tender.getScopeOfWork() : tender.getDescription(),
                tender.getPinCode() != null && !tender.getPinCode().isBlank() ? tender.getPinCode() : "560001",
                tender.getLocation() != null && !tender.getLocation().isBlank() ? tender.getLocation() : "Project Site",
                tender.getDistrict() != null && !tender.getDistrict().isBlank() ? tender.getDistrict() : "Metro District",
                tender.getState() != null && !tender.getState().isBlank() ? tender.getState() : "Karnataka",
                tender.getLatitude(),
                tender.getLongitude(),
                ZoneStatus.ACTIVE,
                actor
            );
            primaryZone = workZoneRepository.save(primaryZone);
        }

        List<WorkAssignment> existingAssignments = workAssignmentRepository.findByProjectId(project.getId());
        if (!existingAssignments.isEmpty()) {
            return existingAssignments.get(0);
        }

        User creator = actor != null ? actor : project.getCreatedBy();
        if (creator == null) {
            return null;
        }
        WorkType initialType = (tender.getCategory() == InfrastructureCategory.ROAD_CONSTRUCTION
            || tender.getCategory() == InfrastructureCategory.ROAD_RESURFACING)
            ? WorkType.ROAD_RESURFACING
            : WorkType.TRENCHING;

        WorkAssignment assignment = new WorkAssignment(
            UUID.randomUUID().toString(),
            "WA-SB-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(),
            project,
            primaryZone,
            contractor,
            initialType,
            tender.getTitle() + " — Initial Package",
            tender.getScopeOfWork() != null ? tender.getScopeOfWork() : "Awarded SmartBid execution package",
            start,
            end.isAfter(start) ? end : start.plusDays(30),
            AssignmentPriority.HIGH,
            com.infrapulse.modules.workassignment.enums.AssignmentStatus.ASSIGNED,
            "Auto-provisioned from SmartBid Award; submit pre-execution QA & safety evidence.",
            creator
        );
        return workAssignmentRepository.save(assignment);
    }

    private void ensureExecutionMilestones(
        Project project,
        Tender tender,
        VendorAgreement agreement,
        TenderAward award,
        BidExecutionBaseline baseline,
        WorkAssignment primaryAssignment,
        Vendor contractor,
        LocalDate start,
        LocalDate end,
        User actor
    ) {
        if (!milestoneRepository.findByAgreementIdOrderBySequenceNumberAsc(agreement.getId()).isEmpty()) {
            return;
        }

        int count = Math.max(1, Math.min(6, baseline.getPromisedMilestones()));
        BigDecimal totalAmount = award.getApprovedAmount() != null && award.getApprovedAmount().compareTo(BigDecimal.ZERO) > 0
            ? award.getApprovedAmount()
            : BigDecimal.ONE;
        BigDecimal evenValue = totalAmount.divide(BigDecimal.valueOf(count), 2, RoundingMode.DOWN);
        BigDecimal allocatedSoFar = BigDecimal.ZERO;
        long totalDays = Math.max(count, ChronoUnit.DAYS.between(start, end.isAfter(start) ? end : start.plusDays(count * 15L)));
        long stepDays = Math.max(1L, totalDays / count);

        for (int i = 1; i <= count; i++) {
            BigDecimal tranche = (i == count)
                ? totalAmount.subtract(allocatedSoFar)
                : evenValue;
            allocatedSoFar = allocatedSoFar.add(tranche);

            LocalDate mStart = start.plusDays((i - 1L) * stepDays);
            LocalDate mEnd = (i == count) ? start.plusDays(totalDays) : start.plusDays(i * stepDays);

            ProjectMilestone m = new ProjectMilestone();
            m.setMilestoneCode("MLS-SB-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
            m.setProject(project);
            m.setAgreement(agreement);
            m.setVendor(contractor);
            m.setName(String.format("Tranche %d — %s", i, i == 1 ? "Mobilization & Site Prep" : (i == count ? "Final Commissioning & Handover" : "Execution Phase " + i)));
            m.setDescription("Execution milestone anchored to SmartBid Award " + award.getAwardNumber());
            m.setSequenceNumber(i);
            m.setMilestoneType(i == count ? "FINAL_HANDOVER" : "EXECUTION_STAGE");
            m.setMilestoneValue(tranche);
            m.setCurrency(award.getCurrency() != null ? award.getCurrency() : "INR");
            if (totalAmount.compareTo(BigDecimal.ZERO) > 0) {
                m.setPercentageOfContract(tranche.multiply(BigDecimal.valueOf(100)).divide(totalAmount, 2, RoundingMode.HALF_UP));
            }
            m.setPlannedStartDate(mStart);
            m.setPlannedEndDate(mEnd);
            m.setStatus(i == 1 ? MilestoneStatus.IN_PROGRESS : MilestoneStatus.SCHEDULED);
            m.setPaymentPolicy(PaymentPolicy.SINGLE_PAYMENT);
            m.setCreatedBy(actor);
            ProjectMilestone savedMilestone = milestoneRepository.save(m);

            if (primaryAssignment != null && milestoneWorkAssignmentRepository != null && i == 1) {
                milestoneWorkAssignmentRepository.save(new MilestoneWorkAssignment(savedMilestone, primaryAssignment));
            }
        }
    }

    private Project createExecutionProjectFromTender(Tender tender, TenderAward award, User actor) {
        Project p = new Project();
        p.setProjectCode("PRJ-SB-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        p.setProjectName(tender.getProjectName());
        p.setDescription(tender.getDescription() != null ? tender.getDescription() : tender.getScopeOfWork());
        p.setProjectType(mapCategoryToProjectType(tender.getCategory()));
        p.setClientName(tender.getDepartmentName());
        p.setRegion(tender.getState());
        p.setState(tender.getState());
        p.setDistrict(tender.getDistrict());
        p.setPrimaryPincode(tender.getPinCode());
        LocalDate start = tender.getProjectStartDate() != null ? tender.getProjectStartDate() : LocalDate.now();
        p.setStartDate(start);
        p.setTargetEndDate(start.plusDays(tender.getExpectedDurationDays()));
        p.setBudget(tender.getEstimatedBudget());
        p.setStatus(ProjectStatus.ACTIVE);
        p.setCreatedBy(actor);
        p.setProjectManager(resolveExecutionProjectManager(tender, award));
        return projectRepository.save(p);
    }

    private User resolveExecutionProjectManager(Tender tender, TenderAward award) {
        if (tender.getAuthority() != null && tender.getAuthority().getRole() == UserRole.PROJECT_MANAGER) {
            return tender.getAuthority();
        }
        if (award != null && award.getApprovingAuthority() != null && award.getApprovingAuthority().getRole() == UserRole.PROJECT_MANAGER) {
            return award.getApprovingAuthority();
        }
        if (committeeRepository != null) {
            Optional<User> committeePm = committeeRepository.findByTenderIdOrderByAssignedAtAsc(tender.getId()).stream()
                .map(TenderEvaluationCommittee::getUser)
                .filter(u -> u != null && u.getRole() == UserRole.PROJECT_MANAGER)
                .findFirst();
            if (committeePm.isPresent()) {
                return committeePm.get();
            }
        }
        if (bidEvaluationRepository != null && award != null && award.getWinningBid() != null) {
            Optional<User> evalPm = bidEvaluationRepository.findByBidIdOrderByEvaluatedAtDesc(award.getWinningBid().getId()).stream()
                .map(BidEvaluation::getEvaluator)
                .filter(u -> u != null && u.getRole() == UserRole.PROJECT_MANAGER)
                .findFirst();
            if (evalPm.isPresent()) {
                return evalPm.get();
            }
        }
        return tender.getAuthority();
    }

    private VendorAgreement createAwardAgreement(Project project, Vendor vendor, TenderAward award, User actor) {
        VendorAgreement agr = new VendorAgreement();
        agr.setAgreementCode("AGR-SB-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        agr.setProject(project);
        agr.setVendor(vendor);
        agr.setContractReference(award.getAwardNumber());
        agr.setContractValue(award.getApprovedAmount());
        agr.setCurrency(award.getCurrency());
        agr.setPaymentTerms("Milestone-verified disbursement anchored to SmartBid Award " + award.getAwardNumber());
        agr.setStartDate(project.getStartDate() != null ? project.getStartDate() : LocalDate.now());
        agr.setEndDate(project.getTargetEndDate() != null ? project.getTargetEndDate() : LocalDate.now().plusDays(90));
        agr.setStatus(AgreementStatus.ACTIVE);
        agr.setCreatedBy(actor);
        return agreementRepository.save(agr);
    }

    private ProjectType mapCategoryToProjectType(InfrastructureCategory cat) {
        if (cat == null) return ProjectType.OTHER;
        return switch (cat) {
            case ROAD_CONSTRUCTION, ROAD_RESURFACING, BRIDGE_CONSTRUCTION -> ProjectType.ROAD_INFRASTRUCTURE;
            case ELECTRICAL_INFRASTRUCTURE -> ProjectType.ELECTRICAL;
            case TRENCHING, DRAINAGE_CONSTRUCTION, WATER_PIPELINE_INSTALLATION, UNDERGROUND_UTILITY_WORK -> ProjectType.UTILITY;
            default -> ProjectType.OTHER;
        };
    }

    private int sumResource(List<BidResourceCommitment> commitments, String category) {
        return commitments.stream()
            .filter(c -> category.equalsIgnoreCase(c.getResourceCategory()))
            .mapToInt(c -> c.getProposedQuantity().intValue())
            .sum();
    }

    private int countJsonMilestones(String json) {
        if (json == null || json.isBlank()) return 3;
        int count = json.split("\\{").length - 1;
        return Math.max(1, count);
    }

    private BigDecimal computeNumericVariance(String promised, String actual) {
        try {
            double p = Double.parseDouble(promised.replaceAll("[^0-9.]", ""));
            double a = Double.parseDouble(actual.replaceAll("[^0-9.]", ""));
            if (p == 0) return null;
            return BigDecimal.valueOf(((a - p) / p) * 100.0).setScale(2, RoundingMode.HALF_UP);
        } catch (Exception e) {
            return null;
        }
    }
}
