package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.common.tx.TransactionHelper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.smartbid.dto.SmartBidIntelligenceDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.security.TenantAccessGuard;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Year;
import java.util.*;

@Service
public class SmartBidIntelligenceService {

    private final TenderRepository tenderRepository;
    private final TenderEvaluationCriterionRepository evaluationCriterionRepository;
    private final ContractorBidRepository bidRepository;
    private final BidTechnicalProposalRepository technicalProposalRepository;
    private final BidFinancialProposalRepository financialProposalRepository;
    private final BidBoqItemRepository bidBoqItemRepository;
    private final BidValidationResultRepository validationResultRepository;
    private final BidResourceConflictRepository conflictRepository;
    private final BidAnomalyRepository anomalyRepository;
    private final BidEvaluationRepository evaluationRepository;
    private final BidCriterionScoreRepository criterionScoreRepository;
    private final SmartBidResourceRealityService resourceRealityService;
    private final SmartBidReputationService reputationService;
    private final SmartBidValidationService validationService;
    private final SmartBidAiClient aiClient;
    private final SmartBidAuditService auditService;
    private TenantAccessGuard tenantAccessGuard;
    private TransactionHelper transactionHelper;

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Autowired(required = false)
    public void setTransactionHelper(TransactionHelper transactionHelper) {
        this.transactionHelper = transactionHelper;
    }

    public SmartBidIntelligenceService(
        TenderRepository tenderRepository,
        TenderEvaluationCriterionRepository evaluationCriterionRepository,
        ContractorBidRepository bidRepository,
        BidTechnicalProposalRepository technicalProposalRepository,
        BidFinancialProposalRepository financialProposalRepository,
        BidBoqItemRepository bidBoqItemRepository,
        BidValidationResultRepository validationResultRepository,
        BidResourceConflictRepository conflictRepository,
        BidAnomalyRepository anomalyRepository,
        BidEvaluationRepository evaluationRepository,
        BidCriterionScoreRepository criterionScoreRepository,
        SmartBidResourceRealityService resourceRealityService,
        SmartBidReputationService reputationService,
        SmartBidValidationService validationService,
        SmartBidAiClient aiClient,
        SmartBidAuditService auditService
    ) {
        this.tenderRepository = tenderRepository;
        this.evaluationCriterionRepository = evaluationCriterionRepository;
        this.bidRepository = bidRepository;
        this.technicalProposalRepository = technicalProposalRepository;
        this.financialProposalRepository = financialProposalRepository;
        this.bidBoqItemRepository = bidBoqItemRepository;
        this.validationResultRepository = validationResultRepository;
        this.conflictRepository = conflictRepository;
        this.anomalyRepository = anomalyRepository;
        this.evaluationRepository = evaluationRepository;
        this.criterionScoreRepository = criterionScoreRepository;
        this.resourceRealityService = resourceRealityService;
        this.reputationService = reputationService;
        this.validationService = validationService;
        this.aiClient = aiClient;
        this.auditService = auditService;
    }

    private record PreparedIntelligenceEval(
        String tenderId,
        String tenderNumber,
        String tenderTitle,
        EvaluationPolicyType policyType,
        BigDecimal visibleBudget,
        boolean financialOpened,
        String methodologyNote,
        boolean callerAllowedFinancial,
        List<BidComparisonRowDto> rows,
        List<BidAnomalyDto> anomalies,
        List<Map<String, Object>> aiProfiles
    ) {}

    public BidIntelligenceSummaryDto evaluateAndBuildIntelligence(String tenderId, User actor) {
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            throw new ForbiddenException("Comparative bid intelligence and evaluation workspace are restricted to authorized procurement evaluators.");
        }
        PreparedIntelligenceEval prepared = writeTx(() -> prepareIntelligenceSnapshot(tenderId, actor, true));
        AiInsightsReportDto aiReport = aiClient.analyzeBidsWithAiFallback(
            prepared.tenderNumber(),
            prepared.tenderTitle(),
            prepared.policyType().name(),
            prepared.callerAllowedFinancial(),
            prepared.aiProfiles()
        );
        return new BidIntelligenceSummaryDto(
            prepared.tenderId(),
            prepared.tenderNumber(),
            prepared.tenderTitle(),
            prepared.policyType(),
            prepared.visibleBudget(),
            prepared.financialOpened(),
            prepared.methodologyNote(),
            prepared.rows(),
            prepared.anomalies(),
            aiReport
        );
    }

    public BidIntelligenceSummaryDto getTenderIntelligenceReadOnly(String tenderId, User actor) {
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            throw new ForbiddenException("Comparative bid intelligence and evaluation workspace are restricted to authorized procurement evaluators.");
        }
        PreparedIntelligenceEval prepared = readTx(() -> prepareIntelligenceSnapshot(tenderId, actor, false));
        AiInsightsReportDto aiReport = aiClient.analyzeBidsWithAiFallback(
            prepared.tenderNumber(),
            prepared.tenderTitle(),
            prepared.policyType().name(),
            prepared.callerAllowedFinancial(),
            prepared.aiProfiles()
        );
        return new BidIntelligenceSummaryDto(
            prepared.tenderId(),
            prepared.tenderNumber(),
            prepared.tenderTitle(),
            prepared.policyType(),
            prepared.visibleBudget(),
            prepared.financialOpened(),
            prepared.methodologyNote(),
            prepared.rows(),
            prepared.anomalies(),
            aiReport
        );
    }

    private PreparedIntelligenceEval prepareIntelligenceSnapshot(String tenderId, User actor, boolean persistUpdates) {
        Tender tender = tenderRepository.findById(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + tenderId));

        boolean callerAllowedFinancial = tender.isFinancialEnvelopeOpened()
            && actor.getRole() != UserRole.FIELD_ENGINEER
            && actor.getRole() != UserRole.VENDOR;

        List<ContractorBid> bids = bidRepository.findByTenderIdOrderByCreatedAtDesc(tenderId).stream()
            .filter(b -> b.getStatus() != BidStatus.DRAFT && b.getStatus() != BidStatus.WITHDRAWN)
            .toList();

        List<TenderEvaluationCriterion> criteria = evaluationCriterionRepository.findByTenderId(tenderId);
        Map<String, ResourceRealityReportDto> realityReports = new LinkedHashMap<>();
        Map<String, ContractorReputationDto> reputations = new LinkedHashMap<>();

        for (ContractorBid bid : bids) {
            if (persistUpdates) {
                if (validationResultRepository.findByBidIdOrderByCreatedAtAsc(bid.getId()).isEmpty()) {
                    validationService.validateBidInternal(bid);
                }
                ResourceRealityReportDto rr = resourceRealityService.analyzeBidResources(bid.getId());
                realityReports.put(bid.getId(), rr);
                reputations.put(bid.getContractor().getId(), reputationService.getContractorReputation(bid.getContractor().getId()));
                detectAndPersistAnomalies(tender, bid, rr);
            } else {
                ResourceRealityReportDto rr = resourceRealityService.analyzeBidResourcesReadOnly(bid.getId());
                realityReports.put(bid.getId(), rr);
                reputations.put(bid.getContractor().getId(), reputationService.getContractorReputation(bid.getContractor().getId()));
            }
        }

        BigDecimal lowestQuotedAmount = null;
        if (callerAllowedFinancial) {
            lowestQuotedAmount = bids.stream()
                .map(b -> financialProposalRepository.findByBidId(b.getId()).map(BidFinancialProposal::getTotalAmount).orElse(null))
                .filter(Objects::nonNull)
                .filter(a -> a.compareTo(BigDecimal.ZERO) > 0)
                .min(BigDecimal::compareTo)
                .orElse(null);
        }

        List<BidComparisonRowDto> rows = new ArrayList<>();
        List<Map<String, Object>> aiProfiles = new ArrayList<>();
        List<BidAnomalyDto> allAnomalies = new ArrayList<>();

        for (ContractorBid bid : bids) {
            ResourceRealityReportDto rr = realityReports.get(bid.getId());
            ContractorReputationDto rep = reputations.get(bid.getContractor().getId());
            BidTechnicalProposal tech = technicalProposalRepository.findByBidId(bid.getId()).orElse(null);
            BidFinancialProposal fin = financialProposalRepository.findByBidId(bid.getId()).orElse(null);
            List<BidValidationResult> vals = validationResultRepository.findByBidIdOrderByCreatedAtAsc(bid.getId());
            List<BidAnomaly> anomalies = anomalyRepository.findByBidIdOrderByCreatedAtDesc(bid.getId());
            anomalies.forEach(a -> allAnomalies.add(toAnomalyDto(a)));

            List<ExplainableCriterionDto> breakdown = computeExplainableCriteria(
                tender, bid, tech, fin, rr, rep, criteria, lowestQuotedAmount, callerAllowedFinancial
            );

            Optional<BidEvaluation> latestTechEval = evaluationRepository.findByBidIdAndEvaluationStage(bid.getId(), EnvelopeType.TECHNICAL)
                .stream().findFirst();
            if (latestTechEval.isPresent()) {
                List<BidCriterionScore> overrides = criterionScoreRepository.findByEvaluationId(latestTechEval.get().getId());
                if (!overrides.isEmpty()) {
                    Map<String, BidCriterionScore> byCrit = new HashMap<>();
                    overrides.forEach(o -> byCrit.put(o.getCriterion().getId(), o));
                    breakdown = breakdown.stream().map(c -> {
                        BidCriterionScore ov = byCrit.get(c.criterionId());
                        if (ov != null) {
                            return new ExplainableCriterionDto(
                                c.criterionId(), c.criterionName(), c.criterionCategory(), c.weight(), c.scoringMethod(),
                                c.calculatedScore(), ov.getEvaluatorScore(), ov.getWeightedScore(),
                                c.explanation() + (ov.getExplanation() != null ? " | Evaluator note: " + ov.getExplanation() : ""),
                                ov.getEvidenceReference() != null ? ov.getEvidenceReference() : c.evidenceReference(),
                                ov.getMissingEvidence()
                            );
                        }
                        return c;
                    }).toList();
                }
            }

            BigDecimal techWeightedSum = BigDecimal.ZERO;
            BigDecimal techWeightDenom = BigDecimal.ZERO;
            BigDecimal finScoreVal = BigDecimal.ZERO;
            BigDecimal finWeight = BigDecimal.ZERO;
            BigDecimal overallWeighted = BigDecimal.ZERO;

            for (ExplainableCriterionDto item : breakdown) {
                overallWeighted = overallWeighted.add(item.weightedContribution());
                if ("FINANCIAL_COMPETITIVENESS".equalsIgnoreCase(item.criterionCategory())) {
                    finScoreVal = item.evaluatorScore();
                    finWeight = item.weight();
                } else {
                    techWeightDenom = techWeightDenom.add(item.weight());
                    techWeightedSum = techWeightedSum.add(item.weightedContribution());
                }
            }

            BigDecimal normalizedTechScore = techWeightDenom.compareTo(BigDecimal.ZERO) > 0
                ? techWeightedSum.multiply(new BigDecimal("100")).divide(techWeightDenom, 2, RoundingMode.HALF_UP)
                : computeFallbackTechnicalScore(tech, rr);

            if (!callerAllowedFinancial) {
                overallWeighted = normalizedTechScore;
            } else if (tender.getEvaluationPolicyType() == EvaluationPolicyType.L1_LOWEST_COST && lowestQuotedAmount != null && fin != null && fin.getTotalAmount().compareTo(BigDecimal.ZERO) > 0) {
                finScoreVal = lowestQuotedAmount.multiply(new BigDecimal("100")).divide(fin.getTotalAmount(), 2, RoundingMode.HALF_UP);
                overallWeighted = rr.satisfiesMinimumRequirements() ? finScoreVal : finScoreVal.multiply(new BigDecimal("0.40")).setScale(2, RoundingMode.HALF_UP);
            } else {
                overallWeighted = overallWeighted.setScale(2, RoundingMode.HALF_UP);
            }

            BigDecimal effectiveFinScore = callerAllowedFinancial
                ? (finWeight.compareTo(BigDecimal.ZERO) > 0 ? finScoreVal : computeFinancialCompetitiveness(fin, tender, lowestQuotedAmount))
                : bid.getFinancialScore();
            BigDecimal effectiveWeighted = callerAllowedFinancial ? overallWeighted : normalizedTechScore;

            if (persistUpdates) {
                bid.setTechnicalTotalScore(normalizedTechScore);
                if (callerAllowedFinancial) {
                    bid.setFinancialScore(effectiveFinScore);
                }
                bid.setWeightedTotalScore(effectiveWeighted);
                bidRepository.save(bid);
            }

            int failCount = (int) vals.stream().filter(v -> v.getStatus() == ValidationResultStatus.FAIL).count();
            int warnCount = (int) vals.stream().filter(v -> v.getStatus() == ValidationResultStatus.WARNING || v.getStatus() == ValidationResultStatus.REQUIRES_REVIEW).count();

            BigDecimal variancePct = null;
            BigDecimal quotedTotal = null;
            String redactionReason = null;
            if (callerAllowedFinancial && fin != null) {
                quotedTotal = fin.getTotalAmount();
                if (tender.getEstimatedBudget().compareTo(BigDecimal.ZERO) > 0) {
                    variancePct = quotedTotal.subtract(tender.getEstimatedBudget())
                        .multiply(new BigDecimal("100"))
                        .divide(tender.getEstimatedBudget(), 2, RoundingMode.HALF_UP);
                }
            } else {
                redactionReason = actor.getRole() == UserRole.FIELD_ENGINEER
                    ? "Restricted from Field Engineer"
                    : "Financial Envelope sealed until Financial Opening";
            }

            String rankBasis = callerAllowedFinancial
                ? "Policy " + tender.getEvaluationPolicyType() + ": weighted score " + effectiveWeighted + " (Technical " + normalizedTechScore + ", Financial " + effectiveFinScore + ")"
                : "Pre-opening ranking reflects ONLY Technical & Resource evaluation (" + normalizedTechScore + "/100); Financial envelope sealed.";

            rows.add(new BidComparisonRowDto(
                bid.getId(),
                bid.getBidNumber(),
                bid.getContractor().getId(),
                bid.getContractor().getCompanyName(),
                bid.getStatus(),
                quotedTotal,
                variancePct,
                callerAllowedFinancial,
                redactionReason,
                tech != null ? tech.getProposedDurationDays() : null,
                normalizedTechScore,
                callerAllowedFinancial ? effectiveFinScore : null,
                effectiveWeighted,
                rr.overallStatus(),
                failCount,
                warnCount,
                anomalies.size(),
                rr.conflicts().size(),
                tech != null ? tech.getRelevantExperienceYears() : 0,
                rep.totalAssociatedProjects(),
                rankBasis,
                breakdown
            ));

            Map<String, Object> profile = new LinkedHashMap<>();
            profile.put("bid_id", bid.getId());
            profile.put("bid_number", bid.getBidNumber());
            profile.put("contractor_name", bid.getContractor().getCompanyName());
            if (callerAllowedFinancial && fin != null) {
                profile.put("quoted_total", fin.getTotalAmount().doubleValue());
                profile.put("estimated_budget", tender.getEstimatedBudget().doubleValue());
            }
            profile.put("proposed_duration_days", tech != null ? tech.getProposedDurationDays() : null);
            profile.put("expected_duration_days", tender.getExpectedDurationDays());
            profile.put("relevant_experience_years", tech != null ? tech.getRelevantExperienceYears() : 0);
            profile.put("has_safety_plan", tech != null && tech.getSafetyPlan() != null && !tech.getSafetyPlan().isBlank());
            profile.put("has_quality_plan", tech != null && tech.getQualityPlan() != null && !tech.getQualityPlan().isBlank());
            profile.put("resource_shortages", rr.adequacyBreakdown().stream()
                .filter(a -> "NOT_SATISFIED".equals(a.adequacyStatus()))
                .map(ResourceAdequacyItemDto::explanation).toList());
            profile.put("resource_conflicts", rr.conflicts().stream().map(ResourceConflictDto::explanation).toList());
            profile.put("anomaly_flags", anomalies.stream().map(a -> a.getAnomalyType().name() + ": " + a.getExplanation()).toList());
            aiProfiles.add(profile);
        }

        rows.sort(Comparator.comparing((BidComparisonRowDto r) -> r.weightedTotalScore() != null ? r.weightedTotalScore() : BigDecimal.ZERO).reversed());

        String methodologyNote = "Scoring follows tender's pre-published " + tender.getEvaluationPolicyType()
            + " policy (v" + (tender.getPublishedVersion() != null ? tender.getPublishedVersion() : 1)
            + "). Lowest price alone never triggers automatic award without mandatory resource checks and human authority approval.";

        return new PreparedIntelligenceEval(
            tender.getId(),
            tender.getTenderNumber(),
            tender.getTitle(),
            tender.getEvaluationPolicyType(),
            (callerAllowedFinancial || actor.getRole() != UserRole.VENDOR || tender.isBudgetPublic()) ? tender.getEstimatedBudget() : null,
            tender.isFinancialEnvelopeOpened(),
            methodologyNote,
            callerAllowedFinancial,
            rows,
            allAnomalies,
            aiProfiles
        );
    }

    private <T> T writeTx(java.util.function.Supplier<T> supplier) {
        return transactionHelper != null ? transactionHelper.write(supplier) : supplier.get();
    }

    private <T> T readTx(java.util.function.Supplier<T> supplier) {
        return transactionHelper != null ? transactionHelper.readOnly(supplier) : supplier.get();
    }

    @Transactional
    public void detectAndPersistAnomalies(Tender tender, ContractorBid bid, ResourceRealityReportDto rr) {
        List<BidAnomaly> existing = anomalyRepository.findByBidIdOrderByCreatedAtDesc(bid.getId());
        if (!existing.isEmpty()) {
            // Preserve human review remarks if anomalies already detected for this submission version
            return;
        }
        BidFinancialProposal fin = financialProposalRepository.findByBidId(bid.getId()).orElse(null);
        BidTechnicalProposal tech = technicalProposalRepository.findByBidId(bid.getId()).orElse(null);

        if (fin != null && tender.getEstimatedBudget() != null && tender.getEstimatedBudget().compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal diffPct = fin.getTotalAmount().subtract(tender.getEstimatedBudget())
                .multiply(new BigDecimal("100"))
                .divide(tender.getEstimatedBudget(), 2, RoundingMode.HALF_UP);
            if (diffPct.compareTo(new BigDecimal("-30.00")) < 0) {
                saveAnomaly(bid, AnomalyType.LARGE_PRICE_DEVIATION, ValidationSeverity.HIGH,
                    fin.getTotalAmount().toPlainString(), tender.getEstimatedBudget().toPlainString(), diffPct,
                    "Quoted total (" + fin.getTotalAmount() + ") is " + diffPct.abs() + "% below estimated budget (" + tender.getEstimatedBudget() + "), warranting feasibility clarification.",
                    "Envelope 2 Total vs Estimate");
            }
            if (fin.getLabourCost().compareTo(BigDecimal.ZERO) == 0 && fin.getEquipmentCost().compareTo(BigDecimal.ZERO) == 0) {
                saveAnomaly(bid, AnomalyType.MISSING_COST_COMPONENT, ValidationSeverity.MEDIUM,
                    "0.00 labour/equipment", "Non-zero component allocation", null,
                    "Itemized labour and equipment cost fields are zero despite BOQ scope; clarify cost allocation.",
                    "Envelope 2 Cost Breakdown");
            }

            for (BidBoqItem item : bidBoqItemRepository.findByBidId(bid.getId())) {
                BigDecimal estUnit = item.getTenderBoqItem().getEstimatedUnitPrice();
                if (estUnit != null && estUnit.compareTo(BigDecimal.ZERO) > 0) {
                    BigDecimal itemDiff = item.getQuotedUnitPrice().subtract(estUnit)
                        .multiply(new BigDecimal("100"))
                        .divide(estUnit, 2, RoundingMode.HALF_UP);
                    if (itemDiff.compareTo(new BigDecimal("-45.00")) < 0) {
                        saveAnomaly(bid, AnomalyType.EXTREMELY_LOW_BOQ_ITEM, ValidationSeverity.MEDIUM,
                            item.getQuotedUnitPrice().toPlainString(), estUnit.toPlainString(), itemDiff,
                            "BOQ Item " + item.getTenderBoqItem().getItemNumber() + " (" + item.getTenderBoqItem().getDescription()
                                + ") is quoted " + itemDiff.abs() + "% below estimated unit price.",
                            "BOQ Item " + item.getTenderBoqItem().getItemNumber());
                    }
                }
            }
        }

        if (tech != null && tender.getExpectedDurationDays() != null && tender.getExpectedDurationDays() > 0) {
            double ratio = (double) tech.getProposedDurationDays() / tender.getExpectedDurationDays();
            if (ratio < 0.60) {
                BigDecimal durPct = BigDecimal.valueOf((ratio - 1.0) * 100.0).setScale(2, RoundingMode.HALF_UP);
                saveAnomaly(bid, AnomalyType.IMPLAUSIBLY_SHORT_TIMELINE, ValidationSeverity.HIGH,
                    tech.getProposedDurationDays() + " days", tender.getExpectedDurationDays() + " days", durPct,
                    "Proposed schedule (" + tech.getProposedDurationDays() + " days) is over 40% shorter than engineering estimate (" + tender.getExpectedDurationDays() + " days).",
                    "Envelope 1 Proposed Timeline");
            }
        }

        if (!rr.satisfiesMinimumRequirements()) {
            saveAnomaly(bid, AnomalyType.RESOURCE_PLAN_MISMATCH, ValidationSeverity.HIGH,
                rr.overallStatus(), "Minimum tender workforce & machinery satisfied", null,
                "Proposed workforce or machinery falls below mandatory tender resource requirements.",
                "Resource Reality Checker");
        }
        for (ResourceConflictDto c : rr.conflicts()) {
            saveAnomaly(bid, AnomalyType.OVERLAPPING_RESOURCE_CONFLICT, c.severity(),
                c.resourceReference(), c.conflictingReferenceLabel(), null,
                c.explanation(),
                "Resource Conflict Matrix");
        }
    }

    public BidIntelligenceSummaryDto getBidInsights(String bidId, User actor) {
        ContractorBid bid = readTx(() -> bidRepository.findById(bidId)
            .orElseThrow(() -> new ResourceNotFoundException("Bid not found: " + bidId)));
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            return readTx(() -> {
                ContractorBid scopedBid = bidRepository.findById(bidId)
                    .orElseThrow(() -> new ResourceNotFoundException("Bid not found: " + bidId));
                assertBidOwnedByVendor(scopedBid, actor);
                Tender tender = scopedBid.getTender();
                ResourceRealityReportDto rr = resourceRealityService.analyzeBidResourcesReadOnly(scopedBid.getId());
                ContractorReputationDto rep = reputationService.getContractorReputation(scopedBid.getContractor().getId());

                BidTechnicalProposal tech = technicalProposalRepository.findByBidId(scopedBid.getId()).orElse(null);
                BidFinancialProposal fin = financialProposalRepository.findByBidId(scopedBid.getId()).orElse(null);
                List<BidValidationResult> vals = validationResultRepository.findByBidIdOrderByCreatedAtAsc(scopedBid.getId());
                List<BidAnomalyDto> anomalies = anomalyRepository.findByBidIdOrderByCreatedAtDesc(scopedBid.getId()).stream()
                    .map(this::toAnomalyDto)
                    .toList();
                List<TenderEvaluationCriterion> criteria = evaluationCriterionRepository.findByTenderId(tender.getId());
                List<ExplainableCriterionDto> breakdown = computeExplainableCriteria(
                    tender, scopedBid, tech, fin, rr, rep, criteria, null, false
                );
                int failCount = (int) vals.stream().filter(v -> v.getStatus() == ValidationResultStatus.FAIL).count();
                int warnCount = (int) vals.stream().filter(v -> v.getStatus() == ValidationResultStatus.WARNING || v.getStatus() == ValidationResultStatus.REQUIRES_REVIEW).count();
                BidComparisonRowDto ownRow = new BidComparisonRowDto(
                    scopedBid.getId(),
                    scopedBid.getBidNumber(),
                    scopedBid.getContractor().getId(),
                    scopedBid.getContractor().getCompanyName(),
                    scopedBid.getStatus(),
                    fin != null ? fin.getTotalAmount() : null,
                    null,
                    false,
                    "Contractor view displays only your own bid readiness; competitor financial comparisons remain sealed.",
                    tech != null ? tech.getProposedDurationDays() : null,
                    scopedBid.getTechnicalTotalScore(),
                    null,
                    scopedBid.getWeightedTotalScore(),
                    rr.overallStatus(),
                    failCount,
                    warnCount,
                    anomalies.size(),
                    rr.conflicts().size(),
                    tech != null ? tech.getRelevantExperienceYears() : 0,
                    rep.totalAssociatedProjects(),
                    "Self-service contractor readiness view.",
                    breakdown
                );
                return new BidIntelligenceSummaryDto(
                    tender.getId(),
                    tender.getTenderNumber(),
                    tender.getTitle(),
                    tender.getEvaluationPolicyType(),
                    tender.isBudgetPublic() ? tender.getEstimatedBudget() : null,
                    tender.isFinancialEnvelopeOpened(),
                    "Contractor view shows only your own bid validation, resource readiness, and anomaly clarifications.",
                    List.of(ownRow),
                    anomalies,
                    new AiInsightsReportDto(
                        "CONTRACTOR_SCOPED_VIEW",
                        "Contractor Self-Readiness Summary (" + scopedBid.getBidNumber() + "): Own-bid checks completed (" + failCount + " validation failure(s), " + anomalies.size() + " anomaly notice(s)). Competitor scores and comparative rankings are omitted.",
                        failCount > 0 || !anomalies.isEmpty(),
                        List.of("Own-bid validation failures: " + failCount + ", open anomaly notices: " + anomalies.size()),
                        List.of()
                    )
                );
            });
        }
        return getTenderIntelligenceReadOnly(bid.getTender().getId(), actor);
    }

    @Transactional
    public BidAnomalyDto reviewAnomaly(String anomalyId, AnomalyReviewRequest req, User actor) {
        BidAnomaly a = anomalyRepository.findById(anomalyId)
            .orElseThrow(() -> new ResourceNotFoundException("Anomaly not found: " + anomalyId));
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            assertBidOwnedByVendor(a.getBid(), actor);
            if (req.reviewStatus() != null || (req.officerRemarks() != null && !req.officerRemarks().isBlank())) {
                throw new ForbiddenException("Contractors may only submit an explanation; evaluator review status and officer remarks are restricted.");
            }
            if (req.contractorExplanation() != null) {
                a.setContractorExplanation(req.contractorExplanation());
            }
        } else {
            if (req.reviewStatus() != null) a.setReviewStatus(req.reviewStatus());
            if (req.officerRemarks() != null) a.setOfficerRemarks(req.officerRemarks());
            if (req.contractorExplanation() != null) a.setContractorExplanation(req.contractorExplanation());
            a.setReviewedBy(actor);
        }
        BidAnomaly saved = anomalyRepository.save(a);

        auditService.recordTenderEvent(saved.getBid().getTender(), saved.getBid().getId(), actor, "ANOMALY_REVIEWED", Map.of(
            "anomalyCode", saved.getAnomalyCode(),
            "status", saved.getReviewStatus().name()
        ), "Anomaly " + saved.getAnomalyCode() + " updated to " + saved.getReviewStatus());

        return toAnomalyDto(saved);
    }

    private void assertBidOwnedByVendor(ContractorBid bid, User actor) {
        String contractorVendorId = bid.getContractor() != null ? bid.getContractor().getId() : null;
        if (tenantAccessGuard != null) {
            tenantAccessGuard.assertVendorOwnsVendorId(contractorVendorId, actor);
            return;
        }
        boolean owns = bid.getContractor() != null
            && bid.getContractor().getUser() != null
            && bid.getContractor().getUser().getId().equals(actor.getId());
        if (!owns) {
            throw new ForbiddenException("Vendors may only access insights or anomalies for their own bids.");
        }
    }

    private List<ExplainableCriterionDto> computeExplainableCriteria(
        Tender tender,
        ContractorBid bid,
        BidTechnicalProposal tech,
        BidFinancialProposal fin,
        ResourceRealityReportDto rr,
        ContractorReputationDto rep,
        List<TenderEvaluationCriterion> criteria,
        BigDecimal lowestQuotedAmount,
        boolean callerAllowedFinancial
    ) {
        List<ExplainableCriterionDto> out = new ArrayList<>();
        for (TenderEvaluationCriterion ec : criteria) {
            BigDecimal score;
            String explanation;
            String evidenceRef;
            String missing = null;

            switch (ec.getCriterionCategory().toUpperCase()) {
                case "FINANCIAL_COMPETITIVENESS" -> {
                    if (!callerAllowedFinancial || fin == null || lowestQuotedAmount == null) {
                        score = BigDecimal.ZERO;
                        explanation = "Financial Envelope not yet opened for evaluation.";
                        evidenceRef = "Envelope 2 (Sealed)";
                    } else {
                        score = computeFinancialCompetitiveness(fin, tender, lowestQuotedAmount);
                        explanation = "Lowest eligible quoted price benchmark " + lowestQuotedAmount + " vs bid " + fin.getTotalAmount() + " yields financial score " + score + "/100.";
                        evidenceRef = "Envelope 2 BOQ Total (" + fin.getTotalAmount() + ")";
                    }
                }
                case "RESOURCE_ADEQUACY" -> {
                    long totalReqs = Math.max(1, rr.adequacyBreakdown().size());
                    long metReqs = rr.adequacyBreakdown().stream().filter(a -> !"NOT_SATISFIED".equals(a.adequacyStatus())).count();
                    long conflictPenalty = Math.min(30L, rr.conflicts().size() * 15L);
                    score = BigDecimal.valueOf(Math.max(0, Math.round((metReqs * 100.0 / totalReqs) - conflictPenalty))).setScale(2, RoundingMode.HALF_UP);
                    explanation = metReqs + "/" + totalReqs + " resource categories satisfied; " + rr.conflicts().size() + " conflict(s); verified WorkerTrust pool=" + rr.availableVerifiedWorkersCount() + ".";
                    evidenceRef = "WorkerTrust + Equipment Roster";
                    if (metReqs < totalReqs) missing = "Resource shortfall below minimum tender requirement.";
                }
                case "TECHNICAL_COMPLIANCE" -> {
                    int parts = 0;
                    if (tech != null && hasText(tech.getMethodology())) parts += 30;
                    if (tech != null && hasText(tech.getExecutionPlan())) parts += 30;
                    if (tech != null && hasText(tech.getQualityPlan())) parts += 20;
                    if (tech != null && hasText(tech.getSafetyPlan())) parts += 20;
                    score = BigDecimal.valueOf(parts).setScale(2, RoundingMode.HALF_UP);
                    explanation = "Scored from presence and completeness of Methodology, Execution, Quality, and Safety plans.";
                    evidenceRef = "Envelope 1 Technical Proposal";
                    if (parts < 100) missing = "One or more technical plan narratives incomplete.";
                }
                case "DELIVERY_SCHEDULE" -> {
                    if (tech == null) {
                        score = BigDecimal.ZERO;
                        explanation = "Schedule missing.";
                        evidenceRef = "Envelope 1";
                        missing = "Proposed duration missing.";
                    } else {
                        int exp = tender.getExpectedDurationDays();
                        int prop = tech.getProposedDurationDays();
                        double ratio = (double) prop / Math.max(1, exp);
                        int pts = (ratio >= 0.70 && ratio <= 1.05) ? 92 : (ratio < 0.60 ? 60 : (ratio <= 1.20 ? 78 : 55));
                        score = BigDecimal.valueOf(pts).setScale(2, RoundingMode.HALF_UP);
                        explanation = "Proposed " + prop + " days vs target " + exp + " days (ratio " + String.format(Locale.US, "%.2f", ratio) + ").";
                        evidenceRef = "Envelope 1 Execution Timeline";
                    }
                }
                case "RELEVANT_EXPERIENCE", "HISTORICAL_PERFORMANCE" -> {
                    int yrs = tech != null && tech.getRelevantExperienceYears() != null ? tech.getRelevantExperienceYears() : 0;
                    int sim = tech != null && tech.getSimilarProjectsCount() != null ? tech.getSimilarProjectsCount() : 0;
                    int pts = Math.min(100, (yrs * 8) + (sim * 10) + (rep.averageQualityScorePct() != null ? rep.averageQualityScorePct().intValue() / 5 : 10));
                    score = BigDecimal.valueOf(pts).setScale(2, RoundingMode.HALF_UP);
                    explanation = yrs + " yrs experience, " + sim + " similar projects; InfraPulse history: " + rep.historyAvailabilityStatus() + ".";
                    evidenceRef = "Experience Record + InfraPulse History";
                }
                default -> {
                    score = tech != null && hasText(tech.getSafetyPlan()) ? new BigDecimal("85.00") : new BigDecimal("50.00");
                    explanation = "Verified safety & quality submissions.";
                    evidenceRef = "Envelope 1 Compliance";
                }
            }

            BigDecimal contribution = score.multiply(ec.getWeight()).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
            out.add(new ExplainableCriterionDto(
                ec.getId(),
                ec.getCriterionName(),
                ec.getCriterionCategory(),
                ec.getWeight(),
                ec.getScoringMethod(),
                score,
                score,
                contribution,
                explanation,
                evidenceRef,
                missing
            ));
        }
        return out;
    }

    private BigDecimal computeFinancialCompetitiveness(BidFinancialProposal fin, Tender tender, BigDecimal lowest) {
        if (fin == null || fin.getTotalAmount().compareTo(BigDecimal.ZERO) <= 0 || lowest == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal ratio = lowest.multiply(new BigDecimal("100")).divide(fin.getTotalAmount(), 2, RoundingMode.HALF_UP);
        return ratio.min(new BigDecimal("100.00"));
    }

    private BigDecimal computeFallbackTechnicalScore(BidTechnicalProposal tech, ResourceRealityReportDto rr) {
        int score = 40;
        if (tech != null && hasText(tech.getMethodology())) score += 20;
        if (tech != null && hasText(tech.getSafetyPlan())) score += 15;
        if (rr.satisfiesMinimumRequirements()) score += 25;
        return BigDecimal.valueOf(score).setScale(2, RoundingMode.HALF_UP);
    }

    private void saveAnomaly(
        ContractorBid bid,
        AnomalyType type,
        ValidationSeverity severity,
        String observed,
        String baseline,
        BigDecimal deviationPct,
        String explanation,
        String evidenceRef
    ) {
        long seq = anomalyRepository.getNextAnomalySequence();
        BidAnomaly a = new BidAnomaly();
        a.setAnomalyCode(String.format("ANM-%d-%06d", Year.now().getValue(), seq));
        a.setBid(bid);
        a.setAnomalyType(type);
        a.setSeverity(severity);
        a.setObservedValue(observed);
        a.setBaselineValue(baseline);
        a.setDeviationPercentage(deviationPct);
        a.setExplanation(explanation);
        a.setEvidenceReference(evidenceRef);
        a.setReviewStatus(AnomalyReviewStatus.DETECTED);
        anomalyRepository.save(a);
    }

    public BidAnomalyDto toAnomalyDto(BidAnomaly a) {
        return new BidAnomalyDto(
            a.getId(),
            a.getAnomalyCode(),
            a.getBid().getId(),
            a.getBid().getBidNumber(),
            a.getBid().getContractor().getCompanyName(),
            a.getAnomalyType(),
            a.getSeverity(),
            a.getObservedValue(),
            a.getBaselineValue(),
            a.getDeviationPercentage(),
            a.getExplanation(),
            a.getEvidenceReference(),
            a.getReviewStatus(),
            a.getOfficerRemarks(),
            a.getContractorExplanation(),
            a.getCreatedAt()
        );
    }

    private boolean hasText(String s) {
        return s != null && !s.isBlank();
    }
}
