package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.humanreview.entity.CorrectiveAction;
import com.infrapulse.modules.humanreview.model.CorrectiveActionStatus;
import com.infrapulse.modules.humanreview.repository.CorrectiveActionRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.entity.ProjectVendor;
import com.infrapulse.modules.project.repository.ProjectVendorRepository;
import com.infrapulse.modules.quality.entity.QualityAssessment;
import com.infrapulse.modules.quality.model.AssessmentStatus;
import com.infrapulse.modules.quality.repository.QualityAssessmentRepository;
import com.infrapulse.modules.smartbid.dto.SmartBidIntelligenceDtos.*;
import com.infrapulse.modules.smartbid.entity.VendorEquipmentAsset;
import com.infrapulse.modules.smartbid.repository.VendorEquipmentAssetRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerIncidentRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
public class SmartBidReputationService {

    private final VendorRepository vendorRepository;
    private final ProjectVendorRepository projectVendorRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final QualityAssessmentRepository qualityAssessmentRepository;
    private final CorrectiveActionRepository correctiveActionRepository;
    private final WorkerIncidentRepository workerIncidentRepository;
    private final WorkerVendorAssociationRepository workerVendorAssociationRepository;
    private final VendorEquipmentAssetRepository equipmentAssetRepository;
    private com.infrapulse.security.TenantAccessGuard tenantAccessGuard;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setTenantAccessGuard(com.infrapulse.security.TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    public SmartBidReputationService(
        VendorRepository vendorRepository,
        ProjectVendorRepository projectVendorRepository,
        WorkAssignmentRepository workAssignmentRepository,
        QualityAssessmentRepository qualityAssessmentRepository,
        CorrectiveActionRepository correctiveActionRepository,
        WorkerIncidentRepository workerIncidentRepository,
        WorkerVendorAssociationRepository workerVendorAssociationRepository,
        VendorEquipmentAssetRepository equipmentAssetRepository
    ) {
        this.vendorRepository = vendorRepository;
        this.projectVendorRepository = projectVendorRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.qualityAssessmentRepository = qualityAssessmentRepository;
        this.correctiveActionRepository = correctiveActionRepository;
        this.workerIncidentRepository = workerIncidentRepository;
        this.workerVendorAssociationRepository = workerVendorAssociationRepository;
        this.equipmentAssetRepository = equipmentAssetRepository;
    }

    @Transactional(readOnly = true)
    public ContractorReputationDto getContractorReputation(String vendorId, User actor) {
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            if (tenantAccessGuard != null) {
                tenantAccessGuard.assertVendorOwnsVendorId(vendorId, actor);
            } else {
                Vendor ownVendor = vendorRepository.findByUserId(actor.getId())
                    .orElseThrow(() -> new ForbiddenException("No vendor linked to caller"));
                if (!ownVendor.getId().equals(vendorId)) {
                    throw new ForbiddenException("Contractors may only view their own reputation profile");
                }
            }
        }
        return getContractorReputation(vendorId);
    }

    @Transactional(readOnly = true)
    public ContractorReputationDto getContractorReputation(String vendorId) {
        Vendor vendor = vendorRepository.findById(vendorId)
            .orElseThrow(() -> new ResourceNotFoundException("Contractor not found: " + vendorId));

        List<ProjectVendor> projectAssocs = projectVendorRepository.findByVendorId(vendorId);
        List<WorkAssignment> assignments = workAssignmentRepository.findByVendorId(vendorId);
        List<CorrectiveAction> actions = correctiveActionRepository.findByVendorIdOrderByCreatedAtDesc(vendorId);

        int totalAssignments = assignments.size();
        int completedAssignments = 0;
        int onTimeAssignments = 0;
        int qualityAssessmentsTotal = 0;
        int qualityPassed = 0;
        BigDecimal qualityScoreSum = BigDecimal.ZERO;

        Map<String, List<WorkAssignment>> byProject = new LinkedHashMap<>();
        for (WorkAssignment wa : assignments) {
            byProject.computeIfAbsent(wa.getProject().getId(), k -> new ArrayList<>()).add(wa);
            if (wa.getStatus() == AssignmentStatus.COMPLETED) {
                completedAssignments++;
                if (wa.getActualEndDate() != null && wa.getTargetEndDate() != null && !wa.getActualEndDate().isAfter(wa.getTargetEndDate())) {
                    onTimeAssignments++;
                } else if (wa.getActualEndDate() == null) {
                    onTimeAssignments++;
                }
            }
            List<QualityAssessment> qaList = qualityAssessmentRepository.findByAssignmentIdOrderByCreatedAtDesc(wa.getId());
            if (!qaList.isEmpty()) {
                QualityAssessment latest = qaList.get(0);
                qualityAssessmentsTotal++;
                BigDecimal qaScore = latest.getEvidenceCompletenessScore() != null
                    ? BigDecimal.valueOf(latest.getEvidenceCompletenessScore()).setScale(2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
                qualityScoreSum = qualityScoreSum.add(qaScore);
                if (latest.getStatus() == AssessmentStatus.PASS) {
                    qualityPassed++;
                }
            }
        }

        BigDecimal onTimeRate = completedAssignments > 0
            ? BigDecimal.valueOf(onTimeAssignments).multiply(new BigDecimal("100")).divide(BigDecimal.valueOf(completedAssignments), 2, RoundingMode.HALF_UP)
            : null;
        BigDecimal avgQuality = qualityAssessmentsTotal > 0
            ? qualityScoreSum.divide(BigDecimal.valueOf(qualityAssessmentsTotal), 2, RoundingMode.HALF_UP)
            : null;

        long openActions = actions.stream()
            .filter(ca -> ca.getStatus() != CorrectiveActionStatus.VERIFIED && ca.getStatus() != CorrectiveActionStatus.CLOSED)
            .count();

        Set<String> vendorWorkerIds = new HashSet<>();
        int verifiedWorkers = 0;
        for (WorkerVendorAssociation assoc : workerVendorAssociationRepository.findByVendorId(vendorId)) {
            vendorWorkerIds.add(assoc.getWorker().getId());
            if ("ACTIVE".equalsIgnoreCase(assoc.getAssociationStatus())
                && !assoc.getWorker().isArchived()
                && EnumSet.of(WorkerStatus.APPROVED, WorkerStatus.ASSIGNED, WorkerStatus.ACTIVE_ON_SITE).contains(assoc.getWorker().getCurrentStatus())) {
                verifiedWorkers++;
            }
        }
        int incidentsCount = (int) vendorWorkerIds.stream()
            .mapToLong(wid -> workerIncidentRepository.findByWorkerId(wid).size())
            .sum();

        int verifiedEquipment = (int) equipmentAssetRepository.findByVendorId(vendorId).stream()
            .filter(VendorEquipmentAsset::isOwnershipVerified)
            .count();

        List<HistoricalProjectRecordDto> projectRecords = new ArrayList<>();
        for (ProjectVendor pv : projectAssocs) {
            Project p = pv.getProject();
            List<WorkAssignment> pAssignments = byProject.getOrDefault(p.getId(), List.of());
            long doneCount = pAssignments.stream().filter(a -> a.getStatus() == AssignmentStatus.COMPLETED).count();
            long reworkCount = actions.stream()
                .filter(ca -> ca.getAssignment() != null && ca.getAssignment().getProject().getId().equals(p.getId()))
                .count();
            BigDecimal latestScore = pAssignments.stream()
                .flatMap(a -> qualityAssessmentRepository.findByAssignmentIdOrderByCreatedAtDesc(a.getId()).stream())
                .map(QualityAssessment::getEvidenceCompletenessScore)
                .filter(Objects::nonNull)
                .map(val -> BigDecimal.valueOf(val).setScale(2, RoundingMode.HALF_UP))
                .findFirst()
                .orElse(null);

            projectRecords.add(new HistoricalProjectRecordDto(
                p.getId(),
                p.getProjectCode(),
                p.getProjectName(),
                p.getStatus().name(),
                pAssignments.size(),
                doneCount,
                reworkCount,
                latestScore
            ));
        }

        String historyStatus = (projectAssocs.isEmpty() && totalAssignments == 0)
            ? "NO_PRIOR_HISTORY"
            : "VERIFIED_RECORDS_AVAILABLE";

        String summary = historyStatus.equals("NO_PRIOR_HISTORY")
            ? "No prior InfraPulse project execution history recorded for " + vendor.getCompanyName()
                + ". Absence of history is distinguished from negative performance; evaluate submitted experience documents separately."
            : vendor.getCompanyName() + " has " + projectAssocs.size() + " recorded InfraPulse project association(s), "
                + completedAssignments + "/" + totalAssignments + " completed work packages, "
                + (avgQuality != null ? avgQuality + "% avg QA score, " : "no QA scores yet, ")
                + openActions + " open corrective action(s), and " + verifiedWorkers + " verified WorkerTrust personnel.";

        return new ContractorReputationDto(
            vendor.getId(),
            vendor.getVendorCode(),
            vendor.getCompanyName(),
            vendor.getStatus().name(),
            historyStatus,
            projectAssocs.size(),
            totalAssignments,
            completedAssignments,
            onTimeRate,
            qualityAssessmentsTotal,
            qualityPassed,
            avgQuality,
            actions.size(),
            (int) openActions,
            incidentsCount,
            verifiedWorkers,
            verifiedEquipment,
            projectRecords,
            summary
        );
    }

    @Transactional(readOnly = true)
    public List<ContractorReputationDto> listAllContractorReputations() {
        return vendorRepository.findAll().stream()
            .map(v -> getContractorReputation(v.getId()))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<ContractorReputationDto> listAllContractorReputations(User actor) {
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            return vendorRepository.findByUserId(actor.getId())
                .map(v -> List.of(getContractorReputation(v.getId())))
                .orElse(List.of());
        }
        return listAllContractorReputations();
    }
}
