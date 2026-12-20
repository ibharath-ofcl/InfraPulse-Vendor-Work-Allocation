package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.smartbid.dto.SmartBidBidDtos.BidValidationResultDto;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.security.TenantAccessGuard;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Year;
import java.util.*;

@Service
public class SmartBidValidationService {

    private final ContractorBidRepository bidRepository;
    private final BidTechnicalProposalRepository technicalProposalRepository;
    private final BidFinancialProposalRepository financialProposalRepository;
    private final BidBoqItemRepository bidBoqItemRepository;
    private final BidResourceCommitmentRepository resourceCommitmentRepository;
    private final BidDocumentRepository bidDocumentRepository;
    private final TenderBoqItemRepository tenderBoqItemRepository;
    private final TenderResourceRequirementRepository resourceRequirementRepository;
    private final TenderEligibilityCriterionRepository eligibilityCriterionRepository;
    private final BidValidationResultRepository validationResultRepository;
    private final WorkerVendorAssociationRepository workerVendorAssociationRepository;
    private final SmartBidAuditService auditService;
    private TenantAccessGuard tenantAccessGuard;

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    public SmartBidValidationService(
        ContractorBidRepository bidRepository,
        BidTechnicalProposalRepository technicalProposalRepository,
        BidFinancialProposalRepository financialProposalRepository,
        BidBoqItemRepository bidBoqItemRepository,
        BidResourceCommitmentRepository resourceCommitmentRepository,
        BidDocumentRepository bidDocumentRepository,
        TenderBoqItemRepository tenderBoqItemRepository,
        TenderResourceRequirementRepository resourceRequirementRepository,
        TenderEligibilityCriterionRepository eligibilityCriterionRepository,
        BidValidationResultRepository validationResultRepository,
        WorkerVendorAssociationRepository workerVendorAssociationRepository,
        SmartBidAuditService auditService
    ) {
        this.bidRepository = bidRepository;
        this.technicalProposalRepository = technicalProposalRepository;
        this.financialProposalRepository = financialProposalRepository;
        this.bidBoqItemRepository = bidBoqItemRepository;
        this.resourceCommitmentRepository = resourceCommitmentRepository;
        this.bidDocumentRepository = bidDocumentRepository;
        this.tenderBoqItemRepository = tenderBoqItemRepository;
        this.resourceRequirementRepository = resourceRequirementRepository;
        this.eligibilityCriterionRepository = eligibilityCriterionRepository;
        this.validationResultRepository = validationResultRepository;
        this.workerVendorAssociationRepository = workerVendorAssociationRepository;
        this.auditService = auditService;
    }

    @Transactional
    public List<BidValidationResultDto> validateBid(String bidId, User actor) {
        ContractorBid bid = bidRepository.findById(bidId)
            .orElseThrow(() -> new ResourceNotFoundException("Bid not found: " + bidId));
        List<BidValidationResult> results = validateBidInternal(bid);
        if (actor != null) {
            long failCount = results.stream().filter(r -> r.getStatus() == ValidationResultStatus.FAIL).count();
            long warnCount = results.stream().filter(r -> r.getStatus() == ValidationResultStatus.WARNING || r.getStatus() == ValidationResultStatus.REQUIRES_REVIEW).count();
            auditService.recordTenderEvent(bid.getTender(), bid.getId(), actor, "BID_VALIDATED", Map.of(
                "bidNumber", bid.getBidNumber(),
                "totalChecks", results.size(),
                "failCount", failCount,
                "warningCount", warnCount
            ), "Validated bid " + bid.getBidNumber() + " (" + failCount + " fails, " + warnCount + " warnings)");
        }
        return results.stream().map(this::toDto).toList();
    }

    @Transactional
    public List<BidValidationResult> validateBidInternal(ContractorBid bid) {
        validationResultRepository.deleteByBidId(bid.getId());

        Tender tender = bid.getTender();
        List<BidValidationResult> created = new ArrayList<>();

        // 1. Document & Declaration Validation
        List<BidDocument> docs = bidDocumentRepository.findByBidIdOrderByCreatedAtDesc(bid.getId());
        if (!bid.isDeclarationAccepted()) {
            created.add(build(bid, ValidationCategory.DOCUMENT, ValidationSeverity.HIGH, ValidationResultStatus.FAIL,
                "Declaration & Integrity Consent",
                "Contractor declaration and tender terms acknowledgement was not confirmed.",
                "Bid Header Declaration",
                "Contractor must review and accept binding declaration before qualification."));
        } else {
            created.add(build(bid, ValidationCategory.DOCUMENT, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                "Declaration & Integrity Consent",
                "Contractor formally accepted tender conditions v" + (tender.getPublishedVersion() != null ? tender.getPublishedVersion() : 1) + ".",
                "Bid Header Declaration",
                "No action required."));
        }

        if (docs.isEmpty()) {
            created.add(build(bid, ValidationCategory.DOCUMENT, ValidationSeverity.MEDIUM, ValidationResultStatus.WARNING,
                "Supporting Proposal Attachments",
                "No binary PDF/image documents uploaded yet; digital technical & financial forms present.",
                "Bid Document Vault",
                "Request supporting license/methodology PDF if mandated by tender officer."));
        } else {
            created.add(build(bid, ValidationCategory.DOCUMENT, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                "Supporting Proposal Attachments",
                docs.size() + " SHA-256 verified document(s) attached across bid envelopes.",
                "Bid Document Vault (" + docs.size() + " files)",
                "Proceed to technical review."));
        }

        // 2. Technical Proposal Validation
        BidTechnicalProposal tech = technicalProposalRepository.findByBidId(bid.getId()).orElse(null);
        if (tech == null) {
            created.add(build(bid, ValidationCategory.TECHNICAL, ValidationSeverity.CRITICAL, ValidationResultStatus.FAIL,
                "Technical Envelope Completeness",
                "Technical proposal record is missing.",
                "Envelope 1",
                "Complete technical proposal before evaluation."));
        } else {
            boolean hasPlans = notBlank(tech.getMethodology()) && notBlank(tech.getExecutionPlan())
                && notBlank(tech.getQualityPlan()) && notBlank(tech.getSafetyPlan());
            if (hasPlans) {
                created.add(build(bid, ValidationCategory.TECHNICAL, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                    "Methodology, Quality & Safety Plans",
                    "All mandatory engineering methodology, QA, and site safety plans are documented.",
                    "Envelope 1 Sections 1-4",
                    "Technical evaluator verification."));
            } else {
                List<String> missingPlans = new ArrayList<>();
                if (!notBlank(tech.getMethodology())) missingPlans.add("Methodology");
                if (!notBlank(tech.getExecutionPlan())) missingPlans.add("Execution Plan");
                if (!notBlank(tech.getQualityPlan())) missingPlans.add("Quality Plan");
                if (!notBlank(tech.getSafetyPlan())) missingPlans.add("Safety Plan");
                created.add(build(bid, ValidationCategory.TECHNICAL, ValidationSeverity.HIGH, ValidationResultStatus.REQUIRES_REVIEW,
                    "Methodology, Quality & Safety Plans",
                    "Incomplete technical sections: " + String.join(", ", missingPlans) + ".",
                    "Envelope 1 Narrative",
                    "Request clarification or review omission before qualification."));
            }

            List<TenderEligibilityCriterion> eligCriteria = eligibilityCriterionRepository.findByTenderId(tender.getId());
            for (TenderEligibilityCriterion ec : eligCriteria) {
                if ("MIN_EXPERIENCE_YEARS".equalsIgnoreCase(ec.getValidationRule()) && ec.getMinimumRequirement() != null) {
                    int minYears = parseIntSafe(ec.getMinimumRequirement(), 0);
                    int actualYears = tech.getRelevantExperienceYears() != null ? tech.getRelevantExperienceYears() : 0;
                    if (actualYears < minYears) {
                        created.add(build(bid, ValidationCategory.TECHNICAL, ValidationSeverity.HIGH,
                            ec.isMandatory() ? ValidationResultStatus.FAIL : ValidationResultStatus.WARNING,
                            ec.getCriterionName(),
                            "Declared experience (" + actualYears + " yrs) is below required " + minYears + " yrs.",
                            "Technical Proposal Experience",
                            "Verify contractor experience certificates or reject under eligibility rule."));
                    } else {
                        created.add(build(bid, ValidationCategory.TECHNICAL, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                            ec.getCriterionName(),
                            "Declared experience (" + actualYears + " yrs) satisfies minimum " + minYears + " yrs.",
                            "Technical Proposal Experience",
                            "Criterion satisfied."));
                    }
                }
            }

            // 3. Timeline Validation
            int expectedDays = tender.getExpectedDurationDays() != null ? tender.getExpectedDurationDays() : 90;
            int proposedDays = tech.getProposedDurationDays() != null ? tech.getProposedDurationDays() : 0;
            if (proposedDays <= 0) {
                created.add(build(bid, ValidationCategory.TIMELINE, ValidationSeverity.CRITICAL, ValidationResultStatus.FAIL,
                    "Schedule Validity",
                    "Proposed project duration must be positive.",
                    "Bid Timeline",
                    "Correct duration."));
            } else if (tech.getProposedStartDate() != null && tech.getProposedEndDate() != null
                && tech.getProposedEndDate().isBefore(tech.getProposedStartDate())) {
                created.add(build(bid, ValidationCategory.TIMELINE, ValidationSeverity.HIGH, ValidationResultStatus.FAIL,
                    "Schedule Date Consistency",
                    "Proposed end date precedes start date.",
                    "Bid Timeline",
                    "Correct milestone dates."));
            } else if (proposedDays < Math.max(15, (int) Math.round(expectedDays * 0.55))) {
                created.add(build(bid, ValidationCategory.TIMELINE, ValidationSeverity.MEDIUM, ValidationResultStatus.WARNING,
                    "Compressed Schedule Risk",
                    "Proposed duration (" + proposedDays + " days) is over 45% shorter than authority estimate (" + expectedDays + " days).",
                    "Bid Timeline (" + proposedDays + "d vs " + expectedDays + "d)",
                    "Review crew double-shifting feasibility during technical evaluation."));
            } else if (proposedDays > (int) Math.round(expectedDays * 1.25)) {
                created.add(build(bid, ValidationCategory.TIMELINE, ValidationSeverity.MEDIUM, ValidationResultStatus.WARNING,
                    "Extended Schedule Variance",
                    "Proposed duration (" + proposedDays + " days) exceeds baseline schedule (" + expectedDays + " days) by >25%.",
                    "Bid Timeline (" + proposedDays + "d vs " + expectedDays + "d)",
                    "Assess public corridor impact."));
            } else {
                created.add(build(bid, ValidationCategory.TIMELINE, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                    "Schedule Realism & Alignment",
                    "Proposed " + proposedDays + " days aligns reasonably with authority target (" + expectedDays + " days).",
                    "Bid Timeline",
                    "Schedule passes baseline validation."));
            }
        }

        // 4. Financial Validation
        List<TenderBoqItem> tenderBoqs = tenderBoqItemRepository.findByTenderIdOrderBySortOrderAscItemNumberAsc(tender.getId());
        List<BidBoqItem> bidBoqs = bidBoqItemRepository.findByBidId(bid.getId());
        BidFinancialProposal fin = financialProposalRepository.findByBidId(bid.getId()).orElse(null);

        if (fin == null || fin.getTotalAmount().compareTo(BigDecimal.ZERO) <= 0) {
            created.add(build(bid, ValidationCategory.FINANCIAL, ValidationSeverity.CRITICAL, ValidationResultStatus.FAIL,
                "Financial Envelope Completeness",
                "Total quoted amount is missing or non-positive.",
                "Envelope 2 Summary",
                "Submit positive BOQ item rates."));
        } else {
            long missingMandatoryBoq = tenderBoqs.stream()
                .filter(TenderBoqItem::isMandatory)
                .filter(tb -> bidBoqs.stream().noneMatch(bb -> bb.getTenderBoqItem().getId().equals(tb.getId())))
                .count();
            if (missingMandatoryBoq > 0) {
                created.add(build(bid, ValidationCategory.FINANCIAL, ValidationSeverity.HIGH, ValidationResultStatus.FAIL,
                    "Mandatory BOQ Coverage",
                    missingMandatoryBoq + " mandatory tender BOQ item(s) have no quoted rate.",
                    "Envelope 2 BOQ Schedule",
                    "All mandatory BOQ lines must be priced."));
            } else {
                created.add(build(bid, ValidationCategory.FINANCIAL, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                    "Mandatory BOQ Coverage",
                    "All " + tenderBoqs.size() + " BOQ items are priced cleanly.",
                    "Envelope 2 BOQ Schedule",
                    "BOQ completeness verified."));
            }

            BigDecimal componentSum = fin.getLabourCost().add(fin.getMaterialCost()).add(fin.getEquipmentCost()).add(fin.getTransportationCost());
            if (componentSum.compareTo(BigDecimal.ZERO) == 0 && fin.getBoqSubtotal().compareTo(BigDecimal.ZERO) > 0) {
                created.add(build(bid, ValidationCategory.FINANCIAL, ValidationSeverity.MEDIUM, ValidationResultStatus.WARNING,
                    "Cost Component Breakdown",
                    "BOQ total quoted but itemized labour/material/equipment/transport breakdown fields are zero.",
                    "Envelope 2 Cost Breakdown",
                    "Request itemized cost breakup if needed for justification."));
            }

            if (tender.getEstimatedBudget() != null && tender.getEstimatedBudget().compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal ratio = fin.getTotalAmount().divide(tender.getEstimatedBudget(), 4, RoundingMode.HALF_UP);
                if (ratio.compareTo(new BigDecimal("0.65")) < 0) {
                    created.add(build(bid, ValidationCategory.FINANCIAL, ValidationSeverity.HIGH, ValidationResultStatus.REQUIRES_REVIEW,
                        "Low-Price Feasibility Check",
                        "Quoted total (" + fin.getTotalAmount() + ") is more than 35% below estimate (" + tender.getEstimatedBudget() + ").",
                        "Envelope 2 vs Authority Estimate",
                        "Review rate analysis and resource feasibility (warning is not auto-disqualification)."));
                } else if (ratio.compareTo(new BigDecimal("1.25")) > 0) {
                    created.add(build(bid, ValidationCategory.FINANCIAL, ValidationSeverity.MEDIUM, ValidationResultStatus.WARNING,
                        "Budget Overrun Alert",
                        "Quoted total (" + fin.getTotalAmount() + ") exceeds authority estimate (" + tender.getEstimatedBudget() + ") by >25%.",
                        "Envelope 2 vs Authority Estimate",
                        "Verify market escalation justification."));
                } else {
                    created.add(build(bid, ValidationCategory.FINANCIAL, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                        "Estimate Competitiveness Alignment",
                        "Quoted total (" + fin.getTotalAmount() + ") is within competitive range of estimate (" + tender.getEstimatedBudget() + ").",
                        "Envelope 2 vs Authority Estimate",
                        "Financially within expected corridor."));
                }
            }
        }

        // 5. Resource Validation against Tender Minimums & WorkerTrust
        List<TenderResourceRequirement> reqs = resourceRequirementRepository.findByTenderId(tender.getId());
        List<BidResourceCommitment> commitments = resourceCommitmentRepository.findByBidId(bid.getId());

        long approvedVendorWorkers = workerVendorAssociationRepository.findByVendorId(bid.getContractor().getId()).stream()
            .filter(a -> "ACTIVE".equalsIgnoreCase(a.getAssociationStatus()))
            .map(WorkerVendorAssociation::getWorker)
            .filter(w -> !w.isArchived() && EnumSet.of(WorkerStatus.APPROVED, WorkerStatus.ASSIGNED, WorkerStatus.ACTIVE_ON_SITE).contains(w.getCurrentStatus()))
            .count();

        for (TenderResourceRequirement req : reqs) {
            BigDecimal proposed = commitments.stream()
                .filter(c -> c.getResourceCategory().equalsIgnoreCase(req.getResourceCategory())
                    && (c.getResourceType().equalsIgnoreCase(req.getResourceType())
                    || c.getResourceType().toLowerCase().contains(req.getResourceType().toLowerCase())
                    || req.getResourceType().toLowerCase().contains(c.getResourceType().toLowerCase())))
                .map(BidResourceCommitment::getProposedQuantity)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

            if (proposed.compareTo(req.getMinimumQuantity()) < 0) {
                created.add(build(bid, ValidationCategory.RESOURCE,
                    req.isMandatory() ? ValidationSeverity.HIGH : ValidationSeverity.MEDIUM,
                    req.isMandatory() ? ValidationResultStatus.FAIL : ValidationResultStatus.WARNING,
                    "Resource Adequacy: " + req.getResourceType(),
                    req.getResourceType() + ": NOT SATISFIED — proposed " + proposed.stripTrailingZeros().toPlainString()
                        + " " + req.getUnit() + " vs required minimum " + req.getMinimumQuantity().stripTrailingZeros().toPlainString() + " " + req.getUnit() + ".",
                    "Resource Schedule (" + req.getResourceCategory() + ")",
                    "Verify subcontractor mobilization or flag technical non-compliance."));
            } else {
                String wtNote = "WORKFORCE".equalsIgnoreCase(req.getResourceCategory())
                    ? " (WorkerTrust verified active pool: " + approvedVendorWorkers + " workers)."
                    : ".";
                created.add(build(bid, ValidationCategory.RESOURCE, ValidationSeverity.INFO, ValidationResultStatus.PASS,
                    "Resource Adequacy: " + req.getResourceType(),
                    req.getResourceType() + ": SATISFIED — proposed " + proposed.stripTrailingZeros().toPlainString()
                        + " vs required " + req.getMinimumQuantity().stripTrailingZeros().toPlainString() + wtNote,
                    "Resource Schedule (" + req.getResourceCategory() + ")",
                    "Requirement satisfied."));
            }
        }

        return validationResultRepository.saveAll(created);
    }

    @Transactional(readOnly = true)
    public List<BidValidationResultDto> getValidationResults(String bidId) {
        return getValidationResults(bidId, null);
    }

    @Transactional(readOnly = true)
    public List<BidValidationResultDto> getValidationResults(String bidId, User actor) {
        ContractorBid bid = bidRepository.findById(bidId)
            .orElseThrow(() -> new ResourceNotFoundException("Bid not found: " + bidId));
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            if (tenantAccessGuard != null) {
                tenantAccessGuard.assertVendorOwnsVendorId(bid.getContractor().getId(), actor);
            } else {
                boolean owns = bid.getContractor() != null
                    && bid.getContractor().getUser() != null
                    && bid.getContractor().getUser().getId().equals(actor.getId());
                if (!owns) {
                    throw new ForbiddenException("Vendors may only view validation results for their own bids.");
                }
            }
        }
        return validationResultRepository.findByBidIdOrderByCreatedAtAsc(bidId).stream().map(this::toDto).toList();
    }

    public BidValidationResultDto toDto(BidValidationResult r) {
        return new BidValidationResultDto(
            r.getId(),
            r.getValidationCode(),
            r.getCategory(),
            r.getSeverity(),
            r.getStatus(),
            r.getRuleName(),
            r.getExplanation(),
            r.getEvidenceReference(),
            r.getRecommendedAction(),
            r.getCreatedAt()
        );
    }

    private BidValidationResult build(
        ContractorBid bid,
        ValidationCategory category,
        ValidationSeverity severity,
        ValidationResultStatus status,
        String ruleName,
        String explanation,
        String evidenceRef,
        String recommendedAction
    ) {
        long seq = validationResultRepository.getNextValidationSequence();
        BidValidationResult r = new BidValidationResult();
        r.setValidationCode(String.format("VAL-%d-%06d", Year.now().getValue(), seq));
        r.setBid(bid);
        r.setCategory(category);
        r.setSeverity(severity);
        r.setStatus(status);
        r.setRuleName(ruleName);
        r.setExplanation(explanation);
        r.setEvidenceReference(evidenceRef);
        r.setRecommendedAction(recommendedAction);
        return r;
    }

    private boolean notBlank(String s) {
        return s != null && !s.trim().isEmpty();
    }

    private int parseIntSafe(String raw, int fallback) {
        try {
            return Integer.parseInt(raw.replaceAll("[^0-9]", ""));
        } catch (Exception e) {
            return fallback;
        }
    }
}
