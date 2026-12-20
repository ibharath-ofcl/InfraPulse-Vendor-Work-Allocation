package com.infrapulse.modules.finance.service;

import com.infrapulse.modules.finance.dto.FinanceDashboardSummaryResponse;
import com.infrapulse.modules.finance.entity.ProjectMilestone;
import com.infrapulse.modules.finance.entity.VendorAgreement;
import com.infrapulse.modules.finance.entity.VendorPaymentRequest;
import com.infrapulse.modules.finance.enums.MilestoneStatus;
import com.infrapulse.modules.finance.enums.PaymentRequestStatus;
import com.infrapulse.modules.finance.repository.PaymentAuthorizationRepository;
import com.infrapulse.modules.finance.repository.ProjectMilestoneRepository;
import com.infrapulse.modules.finance.repository.VendorAgreementRepository;
import com.infrapulse.modules.finance.repository.VendorPaymentRequestRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
public class FinanceDashboardService {

    private final VendorAgreementRepository agreementRepository;
    private final ProjectMilestoneRepository milestoneRepository;
    private final VendorPaymentRequestRepository paymentRequestRepository;
    private final PaymentAuthorizationRepository authorizationRepository;
    private final ProjectRepository projectRepository;
    private final VendorRepository vendorRepository;

    public FinanceDashboardService(
            VendorAgreementRepository agreementRepository,
            ProjectMilestoneRepository milestoneRepository,
            VendorPaymentRequestRepository paymentRequestRepository,
            PaymentAuthorizationRepository authorizationRepository,
            ProjectRepository projectRepository,
            VendorRepository vendorRepository) {
        this.agreementRepository = agreementRepository;
        this.milestoneRepository = milestoneRepository;
        this.paymentRequestRepository = paymentRequestRepository;
        this.authorizationRepository = authorizationRepository;
        this.projectRepository = projectRepository;
        this.vendorRepository = vendorRepository;
    }

    @Transactional(readOnly = true)
    public FinanceDashboardSummaryResponse getDashboardSummary() {
        FinanceDashboardSummaryResponse response = new FinanceDashboardSummaryResponse();

        List<VendorAgreement> agreements = agreementRepository.findAll();
        List<ProjectMilestone> milestones = milestoneRepository.findAll();
        List<VendorPaymentRequest> paymentRequests = paymentRequestRepository.findAll();

        Map<String, BigDecimal> authorizedByMilestone = new HashMap<>();
        for (Object[] row : authorizationRepository.sumAuthorizedGroupedByMilestone()) {
            authorizedByMilestone.put((String) row[0], (BigDecimal) row[1]);
        }
        Map<String, BigDecimal> settledByMilestone = new HashMap<>();
        for (Object[] row : authorizationRepository.sumSettledGroupedByMilestone()) {
            settledByMilestone.put((String) row[0], (BigDecimal) row[1]);
        }

        BigDecimal totalContractValue = BigDecimal.ZERO;
        Map<String, BigDecimal> contractByProject = new HashMap<>();
        for (VendorAgreement a : agreements) {
            if (a.getContractValue() != null) {
                totalContractValue = totalContractValue.add(a.getContractValue());
                if (a.getProject() != null) {
                    contractByProject.merge(a.getProject().getId(), a.getContractValue(), BigDecimal::add);
                }
            }
        }
        response.setTotalContractualValue(totalContractValue);

        BigDecimal totalMilestoneVal = BigDecimal.ZERO;
        BigDecimal eligibleMilestoneVal = BigDecimal.ZERO;
        Map<String, BigDecimal> authByProject = new HashMap<>();
        Map<String, BigDecimal> settledByProject = new HashMap<>();
        Map<String, BigDecimal> milestoneValByVendor = new HashMap<>();
        Map<String, BigDecimal> authByVendor = new HashMap<>();
        Map<String, BigDecimal> settledByVendor = new HashMap<>();

        for (ProjectMilestone m : milestones) {
            BigDecimal mAuth = authorizedByMilestone.getOrDefault(m.getId(), BigDecimal.ZERO);
            BigDecimal mSettle = settledByMilestone.getOrDefault(m.getId(), BigDecimal.ZERO);

            if (m.getMilestoneValue() != null) {
                totalMilestoneVal = totalMilestoneVal.add(m.getMilestoneValue());
                if (m.getStatus() == MilestoneStatus.ELIGIBLE_FOR_PAYMENT
                        || m.getStatus() == MilestoneStatus.PARTIALLY_PAID) {
                    BigDecimal remaining = m.getMilestoneValue().subtract(mAuth).max(BigDecimal.ZERO);
                    eligibleMilestoneVal = eligibleMilestoneVal.add(remaining);
                }
                if (m.getVendor() != null) {
                    milestoneValByVendor.merge(m.getVendor().getId(), m.getMilestoneValue(), BigDecimal::add);
                }
            }
            if (m.getProject() != null) {
                authByProject.merge(m.getProject().getId(), mAuth, BigDecimal::add);
                settledByProject.merge(m.getProject().getId(), mSettle, BigDecimal::add);
            }
            if (m.getVendor() != null) {
                authByVendor.merge(m.getVendor().getId(), mAuth, BigDecimal::add);
                settledByVendor.merge(m.getVendor().getId(), mSettle, BigDecimal::add);
            }
        }
        response.setTotalMilestoneValue(totalMilestoneVal);
        response.setEligibleMilestoneValue(eligibleMilestoneVal);

        long pending = 0;
        long underReview = 0;
        long rejected = 0;
        long onHold = 0;
        Map<String, Long> statusCounts = new HashMap<>();
        Map<String, BigDecimal> requestedByVendor = new HashMap<>();

        for (VendorPaymentRequest pr : paymentRequests) {
            String s = pr.getStatus().name();
            statusCounts.put(s, statusCounts.getOrDefault(s, 0L) + 1);

            if (pr.getStatus() == PaymentRequestStatus.SUBMITTED) pending++;
            else if (pr.getStatus() == PaymentRequestStatus.UNDER_FINANCIAL_REVIEW) underReview++;
            else if (pr.getStatus() == PaymentRequestStatus.REJECTED) rejected++;
            else if (pr.getStatus() == PaymentRequestStatus.CLARIFICATION_REQUIRED) onHold++;

            if (pr.getRequestedAmount() != null && pr.getVendor() != null) {
                requestedByVendor.merge(pr.getVendor().getId(), pr.getRequestedAmount(), BigDecimal::add);
            }
        }

        response.setPendingPaymentRequests(pending);
        response.setRequestsUnderReview(underReview);
        response.setRejectedRequests(rejected);
        response.setOnHoldRequests(onHold);
        response.setStatusBreakdown(statusCounts);

        BigDecimal totalAuthorized = authorizationRepository.sumTotalAuthorizedAmount();
        BigDecimal totalSettled = authorizationRepository.sumTotalSettledAmount();
        BigDecimal outstanding = totalMilestoneVal.subtract(totalAuthorized).max(BigDecimal.ZERO);

        response.setApprovedPaymentAmount(totalAuthorized);
        response.setSimulatedSettledAmount(totalSettled);
        response.setOutstandingMilestoneBalance(outstanding);

        List<Project> projects = projectRepository.findAll();
        List<FinanceDashboardSummaryResponse.ProjectFinancialBreakdownDto> prjBreakdowns = new ArrayList<>(projects.size());
        for (Project p : projects) {
            FinanceDashboardSummaryResponse.ProjectFinancialBreakdownDto pDto = new FinanceDashboardSummaryResponse.ProjectFinancialBreakdownDto();
            pDto.setProjectId(p.getId());
            pDto.setProjectName(p.getProjectName());
            pDto.setProjectCode(p.getProjectCode());

            BigDecimal pContract = contractByProject.getOrDefault(p.getId(), BigDecimal.ZERO);
            BigDecimal pAuth = authByProject.getOrDefault(p.getId(), BigDecimal.ZERO);
            BigDecimal pSettle = settledByProject.getOrDefault(p.getId(), BigDecimal.ZERO);
            pDto.setTotalContractValue(pContract);
            pDto.setAuthorizedAmount(pAuth);
            pDto.setSettledAmount(pSettle);
            pDto.setOutstandingBalance(pContract.subtract(pAuth).max(BigDecimal.ZERO));
            prjBreakdowns.add(pDto);
        }
        response.setProjectBreakdown(prjBreakdowns);

        List<Vendor> vendors = vendorRepository.findAll();
        List<FinanceDashboardSummaryResponse.VendorFinancialBreakdownDto> vBreakdowns = new ArrayList<>(vendors.size());
        for (Vendor v : vendors) {
            FinanceDashboardSummaryResponse.VendorFinancialBreakdownDto vDto = new FinanceDashboardSummaryResponse.VendorFinancialBreakdownDto();
            vDto.setVendorId(v.getId());
            vDto.setVendorName(v.getCompanyName());
            vDto.setVendorCode(v.getVendorCode());

            BigDecimal vReq = requestedByVendor.getOrDefault(v.getId(), BigDecimal.ZERO);
            BigDecimal vAuth = authByVendor.getOrDefault(v.getId(), BigDecimal.ZERO);
            BigDecimal vSettle = settledByVendor.getOrDefault(v.getId(), BigDecimal.ZERO);
            BigDecimal vMilestoneTotal = milestoneValByVendor.getOrDefault(v.getId(), BigDecimal.ZERO);
            vDto.setRequestedAmount(vReq);
            vDto.setApprovedAmount(vAuth);
            vDto.setSettledAmount(vSettle);
            vDto.setOutstandingBalance(vMilestoneTotal.subtract(vAuth).max(BigDecimal.ZERO));
            vBreakdowns.add(vDto);
        }
        response.setVendorBreakdown(vBreakdowns);

        return response;
    }
}
