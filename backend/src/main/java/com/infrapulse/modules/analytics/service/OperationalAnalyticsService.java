package com.infrapulse.modules.analytics.service;

import com.infrapulse.modules.analytics.dto.OperationalDashboardDto;
import com.infrapulse.modules.finance.entity.PaymentAuthorization;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorPaymentRequest;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentAuthorizationStatus;
import com.infrapulse.modules.finance.enums.PaymentRequestStatus;
import com.infrapulse.modules.finance.repository.PaymentAuthorizationRepository;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.finance.repository.VendorPaymentRequestRepository;
import com.infrapulse.modules.humanreview.entity.CorrectiveAction;
import com.infrapulse.modules.humanreview.entity.HumanInspectionDecision;
import com.infrapulse.modules.humanreview.entity.HumanInspectionReview;
import com.infrapulse.modules.humanreview.model.CorrectiveActionStatus;
import com.infrapulse.modules.humanreview.model.ReviewStatus;
import com.infrapulse.modules.humanreview.repository.CorrectiveActionRepository;
import com.infrapulse.modules.humanreview.repository.HumanInspectionDecisionRepository;
import com.infrapulse.modules.humanreview.repository.HumanInspectionReviewRepository;
import com.infrapulse.modules.project.enums.ProjectStatus;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import com.infrapulse.modules.workassignment.repository.WorkAssignmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
public class OperationalAnalyticsService {

    private final ProjectRepository projectRepository;
    private final VendorRepository vendorRepository;
    private final WorkAssignmentRepository assignmentRepository;
    private final HumanInspectionReviewRepository reviewRepository;
    private final HumanInspectionDecisionRepository decisionRepository;
    private final CorrectiveActionRepository correctiveActionRepository;
    private final ProjectMilestoneRepository milestoneRepository;
    private final VendorPaymentRequestRepository paymentRequestRepository;
    private final PaymentAuthorizationRepository authorizationRepository;
    private final VendorAgreementRepository agreementRepository;

    public OperationalAnalyticsService(
            ProjectRepository projectRepository,
            VendorRepository vendorRepository,
            WorkAssignmentRepository assignmentRepository,
            HumanInspectionReviewRepository reviewRepository,
            HumanInspectionDecisionRepository decisionRepository,
            CorrectiveActionRepository correctiveActionRepository,
            ProjectMilestoneRepository milestoneRepository,
            VendorPaymentRequestRepository paymentRequestRepository,
            PaymentAuthorizationRepository authorizationRepository,
            VendorAgreementRepository agreementRepository
    ) {
        this.projectRepository = projectRepository;
        this.vendorRepository = vendorRepository;
        this.assignmentRepository = assignmentRepository;
        this.reviewRepository = reviewRepository;
        this.decisionRepository = decisionRepository;
        this.correctiveActionRepository = correctiveActionRepository;
        this.milestoneRepository = milestoneRepository;
        this.paymentRequestRepository = paymentRequestRepository;
        this.authorizationRepository = authorizationRepository;
        this.agreementRepository = agreementRepository;
    }

    @Transactional(readOnly = true)
    public OperationalDashboardDto getOperationalDashboardSummary(String projectId) {
        OperationalDashboardDto dto = new OperationalDashboardDto();

        // 1. Projects & Vendors (DB count queries)
        dto.setActiveProjectsCount(projectRepository.countByStatus(ProjectStatus.ACTIVE));
        dto.setActiveVendorsCount(vendorRepository.countByStatus(VendorStatus.ACTIVE));

        // 2. Work Assignments
        String normalizedProjectId = (projectId != null && !projectId.isBlank()) ? projectId : null;
        List<WorkAssignment> assignments = normalizedProjectId != null
                ? assignmentRepository.findByProjectId(normalizedProjectId)
                : assignmentRepository.findAll();

        dto.setTotalWorkAssignmentsCount(assignments.size());

        long inProgress = 0;
        long overdue = 0;
        LocalDate today = LocalDate.now();
        Map<String, Long> statusDist = new HashMap<>();

        for (WorkAssignment a : assignments) {
            String s = a.getStatus() != null ? a.getStatus().name() : "ASSIGNED";
            statusDist.put(s, statusDist.getOrDefault(s, 0L) + 1);
            if (a.getStatus() == AssignmentStatus.IN_PROGRESS) {
                inProgress++;
            }
            if (a.getStatus() != AssignmentStatus.COMPLETED && a.getTargetEndDate() != null && a.getTargetEndDate().isBefore(today)) {
                overdue++;
            }
        }

        dto.setAssignmentsInProgressCount(inProgress);
        dto.setOverdueAssignmentsCount(overdue);
        dto.setWorkStatusDistribution(statusDist);

        // 3. Inspections & Quality (SQL aggregations)
        long pendingReviews = reviewRepository.countByReviewStatusIn(List.of(ReviewStatus.PENDING, ReviewStatus.IN_REVIEW));
        dto.setPendingHumanReviewsCount(pendingReviews);
        dto.setQualityOutcomeDistribution(getQualityOutcomeDistribution());

        // 4. Corrective Actions (SQL aggregations)
        Map<String, Long> caDist = getCorrectiveActionTrends();
        long openCas = caDist.getOrDefault(CorrectiveActionStatus.OPEN.name(), 0L)
                + caDist.getOrDefault(CorrectiveActionStatus.IN_PROGRESS.name(), 0L);
        dto.setOpenCorrectiveActionsCount(openCas);
        dto.setCorrectiveActionStatusDistribution(caDist);

        // 5. Milestones & Financials (SQL aggregations)
        dto.setMilestonesEligibleForPaymentCount(milestoneRepository.countByStatus(MilestoneStatus.ELIGIBLE_FOR_PAYMENT));

        Map<String, Long> prDist = new HashMap<>();
        for (Object[] row : paymentRequestRepository.countGroupedByStatus()) {
            Object st = row[0];
            String prStatus = st != null ? st.toString() : "SUBMITTED";
            prDist.put(prStatus, ((Number) row[1]).longValue());
        }
        long pendingPrs = prDist.getOrDefault(PaymentRequestStatus.SUBMITTED.name(), 0L)
                + prDist.getOrDefault(PaymentRequestStatus.UNDER_FINANCIAL_REVIEW.name(), 0L);
        dto.setPendingPaymentRequestsCount(pendingPrs);
        dto.setPaymentStatusDistribution(prDist);

        dto.setSimulatedAuthorizationsCount(authorizationRepository.count());
        dto.setTotalAuthorizedAmount(authorizationRepository.sumTotalAuthorizedAmount());
        dto.setTotalSimulatedSettledAmount(authorizationRepository.sumTotalSettledAmount());

        return dto;
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getWorkStatusDistribution(String projectId) {
        String normalizedProjectId = (projectId != null && !projectId.isBlank()) ? projectId : null;
        Map<String, Long> map = new HashMap<>();
        for (Object[] row : assignmentRepository.countGroupedByStatus(normalizedProjectId)) {
            Object st = row[0];
            String s = st != null ? st.toString() : "ASSIGNED";
            map.put(s, ((Number) row[1]).longValue());
        }
        return map;
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getQualityOutcomeDistribution() {
        Map<String, Long> map = new HashMap<>();
        for (Object[] row : decisionRepository.countGroupedByDecisionType()) {
            Object dt = row[0];
            String type = dt != null ? dt.toString() : "APPROVED";
            map.put(type, ((Number) row[1]).longValue());
        }
        return map;
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getCorrectiveActionTrends() {
        Map<String, Long> map = new HashMap<>();
        for (Object[] row : correctiveActionRepository.countGroupedByStatus()) {
            Object st = row[0];
            String s = st != null ? st.toString() : "OPEN";
            map.put(s, ((Number) row[1]).longValue());
        }
        return map;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getFinancialSummaryDistribution() {
        Map<String, Object> map = new HashMap<>();
        Map<String, Long> statusCounts = new HashMap<>();
        for (Object[] row : paymentRequestRepository.countGroupedByStatus()) {
            Object st = row[0];
            String s = st != null ? st.toString() : "SUBMITTED";
            statusCounts.put(s, ((Number) row[1]).longValue());
        }
        map.put("paymentRequestStatuses", statusCounts);
        map.put("authorizedTotal", authorizationRepository.sumTotalAuthorizedAmount());
        map.put("simulatedSettledTotal", authorizationRepository.sumTotalSettledAmount());
        map.put("simulationDisclaimer", "SIMULATED PAYMENT — NO REAL FUNDS TRANSFERRED");

        return map;
    }
}
