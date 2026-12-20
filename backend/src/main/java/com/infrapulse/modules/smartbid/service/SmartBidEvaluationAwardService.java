package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.notifications.service.PlatformNotificationService;
import com.infrapulse.modules.smartbid.dto.SmartBidExecutionDtos.*;
import com.infrapulse.modules.smartbid.dto.SmartBidIntelligenceDtos.ExplainableCriterionDto;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.workertrust.service.WorkerNotificationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.Year;
import java.util.*;

@Service
public class SmartBidEvaluationAwardService {

    private final TenderRepository tenderRepository;
    private final TenderEvaluationCommitteeRepository committeeRepository;
    private final TenderEvaluationCriterionRepository criterionRepository;
    private final ContractorBidRepository bidRepository;
    private final BidFinancialProposalRepository financialProposalRepository;
    private final BidEvaluationRepository evaluationRepository;
    private final BidCriterionScoreRepository criterionScoreRepository;
    private final TenderAwardRepository awardRepository;
    private final BidExecutionBaselineRepository baselineRepository;
    private final UserRepository userRepository;
    private final SmartBidIntelligenceService intelligenceService;
    private final SmartBidExecutionTrackerService executionTrackerService;
    private final SmartBidAuditService auditService;
    private final SmartBidPdfGenerator pdfGenerator;
    private final WorkerNotificationService notificationService;
    private PlatformNotificationService platformNotificationService;

    @Autowired(required = false)
    public void setPlatformNotificationService(PlatformNotificationService platformNotificationService) {
        this.platformNotificationService = platformNotificationService;
    }

    public SmartBidEvaluationAwardService(
        TenderRepository tenderRepository,
        TenderEvaluationCommitteeRepository committeeRepository,
        TenderEvaluationCriterionRepository criterionRepository,
        ContractorBidRepository bidRepository,
        BidFinancialProposalRepository financialProposalRepository,
        BidEvaluationRepository evaluationRepository,
        BidCriterionScoreRepository criterionScoreRepository,
        TenderAwardRepository awardRepository,
        BidExecutionBaselineRepository baselineRepository,
        UserRepository userRepository,
        SmartBidIntelligenceService intelligenceService,
        SmartBidExecutionTrackerService executionTrackerService,
        SmartBidAuditService auditService,
        SmartBidPdfGenerator pdfGenerator,
        WorkerNotificationService notificationService
    ) {
        this.tenderRepository = tenderRepository;
        this.committeeRepository = committeeRepository;
        this.criterionRepository = criterionRepository;
        this.bidRepository = bidRepository;
        this.financialProposalRepository = financialProposalRepository;
        this.evaluationRepository = evaluationRepository;
        this.criterionScoreRepository = criterionScoreRepository;
        this.awardRepository = awardRepository;
        this.baselineRepository = baselineRepository;
        this.userRepository = userRepository;
        this.intelligenceService = intelligenceService;
        this.executionTrackerService = executionTrackerService;
        this.auditService = auditService;
        this.pdfGenerator = pdfGenerator;
        this.notificationService = notificationService;
    }

    @Transactional
    public CommitteeMemberDto assignCommitteeMember(String tenderId, CommitteeAssignRequest req, User actor) {
        Tender tender = findTender(tenderId);
        User memberUser = userRepository.findById(req.userId())
            .orElseThrow(() -> new ResourceNotFoundException("User not found: " + req.userId()));

        TenderEvaluationCommittee member = committeeRepository.findByTenderIdAndUserId(tenderId, memberUser.getId())
            .orElseGet(() -> {
                TenderEvaluationCommittee m = new TenderEvaluationCommittee();
                m.setTender(tender);
                m.setUser(memberUser);
                return m;
            });
        member.setCommitteeRole(req.committeeRole());
        member.setPermissions(req.permissions());
        TenderEvaluationCommittee saved = committeeRepository.save(member);

        auditService.recordTenderEvent(tender, null, actor, "COMMITTEE_MEMBER_ASSIGNED", Map.of(
            "memberUserId", memberUser.getId(),
            "committeeRole", req.committeeRole().name()
        ), "Assigned " + memberUser.getFullName() + " to Evaluation Committee as " + req.committeeRole());

        return toMemberDto(saved);
    }

    @Transactional
    public CommitteeMemberDto declareConflictOfInterest(String tenderId, CommitteeCoiRequest req, User actor) {
        Tender tender = findTender(tenderId);
        TenderEvaluationCommittee member = committeeRepository.findByTenderIdAndUserId(tenderId, actor.getId())
            .orElseGet(() -> {
                TenderEvaluationCommittee m = new TenderEvaluationCommittee();
                m.setTender(tender);
                m.setUser(actor);
                m.setCommitteeRole(actor.getRole() == UserRole.FINANCE_OFFICER ? CommitteeRole.FINANCIAL_EVALUATOR : CommitteeRole.TECHNICAL_EVALUATOR);
                return m;
            });
        member.setConflictOfInterestDeclared(req.conflictOfInterestDeclared());
        member.setCoiDeclarationNotes(req.coiDeclarationNotes());
        member.setCoiDeclaredAt(Instant.now());
        TenderEvaluationCommittee saved = committeeRepository.save(member);

        auditService.recordTenderEvent(tender, null, actor, "COMMITTEE_COI_DECLARED", Map.of(
            "declaredConflict", req.conflictOfInterestDeclared(),
            "userId", actor.getId()
        ), actor.getFullName() + " filed Conflict-of-Interest declaration (conflict=" + req.conflictOfInterestDeclared() + ")");

        return toMemberDto(saved);
    }

    @Transactional(readOnly = true)
    public List<CommitteeMemberDto> listCommittee(String tenderId) {
        return listCommittee(tenderId, null);
    }

    @Transactional(readOnly = true)
    public List<CommitteeMemberDto> listCommittee(String tenderId, User actor) {
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            throw new ForbiddenException("Evaluation committee roster and conflict-of-interest declarations are restricted to authority reviewers.");
        }
        return committeeRepository.findByTenderIdOrderByAssignedAtAsc(tenderId).stream()
            .map(this::toMemberDto).toList();
    }

    @Transactional
    public BidEvaluationDto recordTechnicalEvaluation(String bidId, TechnicalEvaluationRequest req, User actor) {
        ContractorBid bid = findBid(bidId);
        Tender tender = bid.getTender();
        if (bid.getStatus() == BidStatus.DRAFT || bid.getStatus() == BidStatus.WITHDRAWN) {
            throw new BadRequestException("Cannot evaluate a draft or withdrawn bid");
        }
        if (req.overrideApplied() && (req.overrideReason() == null || req.overrideReason().isBlank())) {
            throw new BadRequestException("Written justification is mandatory whenever overriding calculated evaluation scores.");
        }

        // Compute deterministic baseline scores first
        var intelligence = intelligenceService.evaluateAndBuildIntelligence(tender.getId(), actor);
        var bidRow = intelligence.bidComparisons().stream()
            .filter(r -> r.bidId().equals(bidId))
            .findFirst()
            .orElse(null);

        BidEvaluation eval = new BidEvaluation();
        eval.setBid(bid);
        eval.setEvaluationStage(EnvelopeType.TECHNICAL);
        eval.setEvaluator(actor);
        eval.setDecision(req.decision());
        eval.setRemarks(req.remarks());
        eval.setOverrideApplied(req.overrideApplied());
        eval.setOverrideReason(req.overrideReason());

        List<TenderEvaluationCriterion> techCriteria = criterionRepository.findByTenderId(tender.getId()).stream()
            .filter(c -> !"FINANCIAL_COMPETITIVENESS".equalsIgnoreCase(c.getCriterionCategory()))
            .toList();

        Map<String, CriterionOverrideRequest> overrideMap = new HashMap<>();
        if (req.criterionOverrides() != null) {
            req.criterionOverrides().forEach(o -> overrideMap.put(o.criterionId(), o));
        }

        BidEvaluation savedEval = evaluationRepository.save(eval);
        BigDecimal weightDenom = BigDecimal.ZERO;
        BigDecimal weightedTotal = BigDecimal.ZERO;
        List<ExplainableCriterionDto> savedBreakdown = new ArrayList<>();

        for (TenderEvaluationCriterion ec : techCriteria) {
            BigDecimal calcScore = bidRow != null
                ? bidRow.criteriaBreakdown().stream().filter(cb -> cb.criterionId().equals(ec.getId()))
                    .map(ExplainableCriterionDto::calculatedScore).findFirst().orElse(new BigDecimal("70.00"))
                : new BigDecimal("70.00");

            CriterionOverrideRequest ov = overrideMap.get(ec.getId());
            BigDecimal finalScore = ov != null ? ov.evaluatorScore().setScale(2, RoundingMode.HALF_UP) : calcScore;
            BigDecimal weightedContribution = finalScore.multiply(ec.getWeight()).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);

            weightDenom = weightDenom.add(ec.getWeight());
            weightedTotal = weightedTotal.add(weightedContribution);

            BidCriterionScore bcs = new BidCriterionScore();
            bcs.setEvaluation(savedEval);
            bcs.setCriterion(ec);
            bcs.setCalculatedScore(calcScore);
            bcs.setEvaluatorScore(finalScore);
            bcs.setWeightedScore(weightedContribution);
            bcs.setExplanation(ov != null && ov.remarks() != null ? ov.remarks() : "Applied tender scoring criterion.");
            bcs.setEvidenceReference(ov != null ? ov.evidenceReference() : "Envelope 1");
            criterionScoreRepository.save(bcs);

            savedBreakdown.add(new ExplainableCriterionDto(
                ec.getId(), ec.getCriterionName(), ec.getCriterionCategory(), ec.getWeight(),
                ec.getScoringMethod(), calcScore, finalScore, weightedContribution, bcs.getExplanation(), bcs.getEvidenceReference(), null
            ));
        }

        BigDecimal normalizedTech = weightDenom.compareTo(BigDecimal.ZERO) > 0
            ? weightedTotal.multiply(new BigDecimal("100")).divide(weightDenom, 2, RoundingMode.HALF_UP)
            : (bidRow != null ? bidRow.technicalScore() : new BigDecimal("75.00"));

        savedEval.setTotalScore(normalizedTech);
        evaluationRepository.save(savedEval);

        bid.setTechnicalTotalScore(normalizedTech);
        bid.setStatus(switch (req.decision()) {
            case QUALIFIED, SHORTLISTED, RECOMMENDED -> BidStatus.TECHNICALLY_QUALIFIED;
            case NOT_QUALIFIED -> BidStatus.TECHNICALLY_NON_QUALIFIED;
            case CLARIFICATION_REQUIRED -> BidStatus.CLARIFICATION_REQUIRED;
            case UNDER_REVIEW -> BidStatus.UNDER_TECHNICAL_EVALUATION;
        });
        bidRepository.save(bid);

        if (tender.getStatus() == TenderStatus.OPEN_FOR_BIDDING || tender.getStatus() == TenderStatus.BID_CLOSED || tender.getStatus() == TenderStatus.PUBLISHED) {
            tender.setStatus(TenderStatus.UNDER_EVALUATION);
            tenderRepository.save(tender);
        }

        auditService.recordTenderEvent(tender, bid.getId(), actor, "TECHNICAL_EVALUATION_RECORDED", Map.of(
            "bidNumber", bid.getBidNumber(),
            "decision", req.decision().name(),
            "technicalScore", normalizedTech.toPlainString(),
            "overrideApplied", req.overrideApplied()
        ), "Technical evaluation for " + bid.getBidNumber() + " -> " + req.decision() + " (" + normalizedTech + ")");

        return toEvalDto(savedEval, savedBreakdown);
    }

    @Transactional
    public Map<String, Object> openFinancialEnvelope(String tenderId, FinancialOpeningRequest req, User actor) {
        if (actor.getRole() != UserRole.PLATFORM_ADMIN && actor.getRole() != UserRole.FINANCE_OFFICER) {
            throw new ForbiddenException("Only authorized Procurement Admin or Finance Officers can unlock Financial Envelopes.");
        }
        Tender tender = findTender(tenderId);
        List<ContractorBid> bids = bidRepository.findByTenderIdOrderByCreatedAtDesc(tenderId).stream()
            .filter(b -> b.getStatus() != BidStatus.DRAFT && b.getStatus() != BidStatus.WITHDRAWN)
            .toList();
        if (bids.isEmpty()) {
            throw new BadRequestException("Cannot open financial envelopes without at least one submitted bid.");
        }

        tender.setFinancialEnvelopeOpened(true);
        tender.setFinancialOpenedBy(actor);
        tender.setFinancialOpenedAt(Instant.now());
        if (tender.getStatus() == TenderStatus.OPEN_FOR_BIDDING || tender.getStatus() == TenderStatus.BID_CLOSED || tender.getStatus() == TenderStatus.PUBLISHED) {
            tender.setStatus(TenderStatus.UNDER_EVALUATION);
        }
        tenderRepository.save(tender);

        for (ContractorBid b : bids) {
            if (b.getStatus() == BidStatus.TECHNICALLY_QUALIFIED) {
                b.setStatus(BidStatus.FINANCIAL_EVALUATION);
                bidRepository.save(b);
            }
        }

        auditService.recordTenderEvent(tender, null, actor, "FINANCIAL_ENVELOPE_OPENED", Map.of(
            "openedBy", actor.getFullName(),
            "remarks", req.remarks(),
            "submittedBidCount", bids.size()
        ), "Financial Envelope opened for " + tender.getTenderNumber() + " by " + actor.getFullName());

        notificationService.notifyRoles(
            List.of(UserRole.FINANCE_OFFICER, UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
            "SMARTBID_FINANCIAL_OPENED",
            "Financial envelopes unlocked for tender " + tender.getTenderNumber() + ".",
            "TENDER",
            tender.getId()
        );

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("tenderId", tender.getId());
        result.put("financialEnvelopeOpened", true);
        result.put("openedBy", actor.getFullName());
        result.put("openedAt", tender.getFinancialOpenedAt());
        return result;
    }

    @Transactional
    public BidEvaluationDto recordFinancialEvaluation(String bidId, FinancialEvaluationRequest req, User actor) {
        if (actor.getRole() != UserRole.PLATFORM_ADMIN && actor.getRole() != UserRole.FINANCE_OFFICER) {
            throw new ForbiddenException("Only authorized Finance Officers or Platform Admins may record financial evaluations.");
        }
        ContractorBid bid = findBid(bidId);
        Tender tender = bid.getTender();
        if (!tender.isFinancialEnvelopeOpened()) {
            throw new BadRequestException("Financial envelope must be officially opened before financial evaluation.");
        }
        if (bid.getStatus() == BidStatus.TECHNICALLY_NON_QUALIFIED && (req.overrideReason() == null || req.overrideReason().isBlank())) {
            throw new BadRequestException("Technically non-qualified bid cannot be financially shortlisted without documented override justification.");
        }

        var summary = intelligenceService.evaluateAndBuildIntelligence(tender.getId(), actor);
        var bidRow = summary.bidComparisons().stream().filter(r -> r.bidId().equals(bidId)).findFirst().orElse(null);

        BigDecimal score = req.overrideFinancialScore() != null
            ? req.overrideFinancialScore().setScale(2, RoundingMode.HALF_UP)
            : (bidRow != null && bidRow.financialScore() != null ? bidRow.financialScore() : new BigDecimal("75.00"));

        BidEvaluation eval = new BidEvaluation();
        eval.setBid(bid);
        eval.setEvaluationStage(EnvelopeType.FINANCIAL);
        eval.setEvaluator(actor);
        eval.setTotalScore(score);
        eval.setDecision(req.decision());
        eval.setRemarks(req.remarks());
        eval.setOverrideApplied(req.overrideFinancialScore() != null);
        eval.setOverrideReason(req.overrideReason());
        BidEvaluation saved = evaluationRepository.save(eval);

        bid.setFinancialScore(score);
        if (req.decision() == EvaluationDecision.SHORTLISTED || req.decision() == EvaluationDecision.RECOMMENDED || req.decision() == EvaluationDecision.QUALIFIED) {
            bid.setStatus(BidStatus.SHORTLISTED);
        } else if (req.decision() == EvaluationDecision.NOT_QUALIFIED) {
            bid.setStatus(BidStatus.REJECTED_WITH_REASON);
        }
        bidRepository.save(bid);

        auditService.recordTenderEvent(tender, bid.getId(), actor, "FINANCIAL_EVALUATION_RECORDED", Map.of(
            "bidNumber", bid.getBidNumber(),
            "decision", req.decision().name(),
            "financialScore", score.toPlainString()
        ), "Financial evaluation recorded for " + bid.getBidNumber() + " -> " + req.decision());

        return toEvalDto(saved, List.of());
    }

    @Transactional(readOnly = true)
    public List<BidEvaluationDto> getBidEvaluations(String bidId, User actor) {
        ContractorBid bid = findBid(bidId);
        return evaluationRepository.findByBidIdOrderByEvaluatedAtDesc(bidId).stream()
            .filter(e -> e.getEvaluationStage() != EnvelopeType.FINANCIAL
                || (bid.getTender().isFinancialEnvelopeOpened() && actor.getRole() != UserRole.FIELD_ENGINEER && actor.getRole() != UserRole.VENDOR))
            .map(e -> toEvalDto(e, List.of()))
            .toList();
    }

    @Transactional
    public TenderAwardDto recommendAward(String tenderId, AwardRecommendationRequest req, User actor) {
        Tender tender = tenderRepository.findByIdWithLock(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + tenderId));
        if (!tender.isFinancialEnvelopeOpened()) {
            throw new BadRequestException("Complete Financial Opening and evaluation before recommending contract award.");
        }
        ContractorBid recommendedBid = findBid(req.recommendedBidId());
        if (!recommendedBid.getTender().getId().equals(tenderId)) {
            throw new BadRequestException("Recommended bid does not belong to tender " + tender.getTenderNumber());
        }
        BidFinancialProposal fin = financialProposalRepository.findByBidId(recommendedBid.getId())
            .orElseThrow(() -> new BadRequestException("Financial proposal missing on recommended bid"));

        TenderAward award = awardRepository.findByTenderIdWithLock(tenderId).orElseGet(() -> {
            TenderAward a = new TenderAward();
            long seq = awardRepository.getNextAwardSequence();
            a.setAwardNumber(String.format("AWD-%d-%06d", Year.now().getValue(), seq));
            a.setTender(tender);
            return a;
        });
        if (award.getStatus() == AwardDecisionStatus.APPROVED) {
            throw new com.infrapulse.common.exception.ApiException(
                org.springframework.http.HttpStatus.CONFLICT,
                "Award has already been approved and finalized for tender " + tender.getTenderNumber()
            );
        }

        award.setRecommendedBid(recommendedBid);
        award.setWinningBid(recommendedBid);
        award.setContractor(recommendedBid.getContractor());
        award.setApprovedAmount(fin.getTotalAmount());
        award.setCurrency(fin.getCurrency());
        award.setJustification(req.justification().trim());
        award.setStatus(AwardDecisionStatus.RECOMMENDED);
        award.setDiffersFromRecommendation(false);
        TenderAward saved = awardRepository.save(award);

        auditService.recordTenderEvent(tender, recommendedBid.getId(), actor, "AWARD_RECOMMENDED", Map.of(
            "awardNumber", saved.getAwardNumber(),
            "recommendedBid", recommendedBid.getBidNumber(),
            "amount", fin.getTotalAmount().toPlainString()
        ), "Recommended " + recommendedBid.getContractor().getCompanyName() + " for award " + saved.getAwardNumber());

        return toAwardDto(saved);
    }

    @Transactional
    public TenderAwardDto finalizeAwardDecision(String tenderId, FinalAwardDecisionRequest req, User actor) {
        if (actor.getRole() != UserRole.PLATFORM_ADMIN) {
            throw new ForbiddenException("Only authorized Approving Authority (Platform Admin) may finalize government tender awards.");
        }
        Tender tender = tenderRepository.findByIdWithLock(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + tenderId));
        if (!tender.isFinancialEnvelopeOpened()) {
            throw new BadRequestException("Cannot approve contract award before Financial Opening.");
        }
        ContractorBid selectedBid = findBid(req.selectedBidId());
        if (!selectedBid.getTender().getId().equals(tenderId)) {
            throw new BadRequestException("Selected bid does not belong to tender " + tender.getTenderNumber());
        }
        BidFinancialProposal fin = financialProposalRepository.findByBidId(selectedBid.getId())
            .orElseThrow(() -> new BadRequestException("Financial proposal missing on selected bid"));

        TenderAward award = awardRepository.findByTenderIdWithLock(tenderId).orElseGet(() -> {
            TenderAward a = new TenderAward();
            long seq = awardRepository.getNextAwardSequence();
            a.setAwardNumber(String.format("AWD-%d-%06d", Year.now().getValue(), seq));
            a.setTender(tender);
            return a;
        });
        if (award.getStatus() == AwardDecisionStatus.APPROVED) {
            throw new com.infrapulse.common.exception.ApiException(
                org.springframework.http.HttpStatus.CONFLICT,
                "Award decision has already been approved and locked for tender " + tender.getTenderNumber()
            );
        }

        boolean differs = award.getRecommendedBid() != null && !award.getRecommendedBid().getId().equals(selectedBid.getId());
        if (differs && req.justification().trim().length() < 10) {
            throw new BadRequestException("A detailed written justification is mandatory when selecting a bidder other than the committee recommendation.");
        }

        award.setWinningBid(selectedBid);
        award.setContractor(selectedBid.getContractor());
        award.setApprovedAmount(fin.getTotalAmount());
        award.setCurrency(fin.getCurrency());
        award.setApprovingAuthority(actor);
        award.setDiffersFromRecommendation(differs);
        award.setJustification(req.justification().trim());
        award.setStatus(req.decision());

        if (req.decision() == AwardDecisionStatus.APPROVED) {
            award.setAwardedAt(Instant.now());
            tender.setStatus(TenderStatus.AWARDED);
            tenderRepository.save(tender);

            List<ContractorBid> allBids = bidRepository.findByTenderIdOrderByCreatedAtDesc(tenderId);
            for (ContractorBid b : allBids) {
                if (b.getId().equals(selectedBid.getId())) {
                    b.setStatus(BidStatus.AWARDED);
                } else if (b.getStatus() != BidStatus.DRAFT && b.getStatus() != BidStatus.WITHDRAWN) {
                    b.setStatus(BidStatus.NOT_AWARDED);
                }
                bidRepository.save(b);
            }

            TenderAward savedAward = awardRepository.save(award);
            executionTrackerService.createOrLinkExecutionBaseline(savedAward, req.linkExistingProjectId(), actor);

            auditService.recordTenderEvent(tender, selectedBid.getId(), actor, "TENDER_AWARDED", Map.of(
                "awardNumber", savedAward.getAwardNumber(),
                "winningBid", selectedBid.getBidNumber(),
                "contractor", selectedBid.getContractor().getCompanyName(),
                "approvedAmount", savedAward.getApprovedAmount().toPlainString(),
                "differsFromRecommendation", differs
            ), "Approved award " + savedAward.getAwardNumber() + " to " + selectedBid.getContractor().getCompanyName());

            notificationService.notifyRoles(
                List.of(UserRole.VENDOR, UserRole.PROJECT_MANAGER, UserRole.FINANCE_OFFICER, UserRole.FIELD_ENGINEER),
                "SMARTBID_TENDER_AWARDED",
                "Tender " + tender.getTenderNumber() + " awarded to " + selectedBid.getContractor().getCompanyName()
                    + " (" + savedAward.getAwardNumber() + "). Execution baseline initialized.",
                "TENDER",
                tender.getId()
            );
            if (platformNotificationService != null) {
                platformNotificationService.publishSafeToRoles(
                    List.of(UserRole.VENDOR, UserRole.PROJECT_MANAGER, UserRole.FINANCE_OFFICER, UserRole.FIELD_ENGINEER),
                    "SMARTBID",
                    "SUCCESS",
                    "SMARTBID_TENDER_AWARDED",
                    "Contract Awarded: " + savedAward.getAwardNumber(),
                    "Tender " + tender.getTenderNumber() + " awarded to " + selectedBid.getContractor().getCompanyName() + ". Execution baseline initialized.",
                    "TENDER",
                    tender.getId(),
                    "/smartbid/tenders/" + tender.getId(),
                    "tender-award:" + savedAward.getId()
                );
            }
            return toAwardDto(savedAward);
        }

        if (req.decision() == AwardDecisionStatus.CANCELLED) {
            tender.setStatus(TenderStatus.CANCELLED);
            tender.setStatusReason(req.justification().trim());
            tenderRepository.save(tender);
        }
        TenderAward saved = awardRepository.save(award);

        auditService.recordTenderEvent(tender, selectedBid.getId(), actor, "AWARD_DECISION_" + req.decision().name(), Map.of(
            "awardNumber", saved.getAwardNumber(),
            "decision", req.decision().name(),
            "justification", req.justification()
        ), "Recorded award decision " + req.decision() + " on " + tender.getTenderNumber());

        return toAwardDto(saved);
    }

    @Transactional(readOnly = true)
    public TenderAwardDto getAward(String tenderId) {
        return getAward(tenderId, null);
    }

    @Transactional(readOnly = true)
    public TenderAwardDto getAward(String tenderId, User actor) {
        TenderAward award = awardRepository.findByTenderId(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("No award decision recorded yet for tender: " + tenderId));
        if (actor != null && actor.getRole() == UserRole.VENDOR
            && (award.getTender().getStatus() == TenderStatus.DRAFT || award.getStatus() != AwardDecisionStatus.APPROVED)) {
            throw new ForbiddenException("Preliminary award recommendation is confidential until official approval.");
        }
        return toAwardDto(award);
    }

    @Transactional(readOnly = true)
    public byte[] generateAwardSummaryPdf(String tenderId) {
        return generateAwardSummaryPdf(tenderId, null);
    }

    @Transactional(readOnly = true)
    public byte[] generateAwardSummaryPdf(String tenderId, User actor) {
        TenderAward award = awardRepository.findByTenderId(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("No award record found for tender: " + tenderId));
        if (actor != null && actor.getRole() == UserRole.VENDOR
            && (award.getTender().getStatus() == TenderStatus.DRAFT || award.getStatus() != AwardDecisionStatus.APPROVED)) {
            throw new ForbiddenException("Official award summary is only available after final award approval.");
        }
        Tender t = award.getTender();
        List<String> lines = new ArrayList<>();
        lines.add("InfraPulse SmartBid — Official Contract Award Summary");
        lines.add("Award Reference: " + award.getAwardNumber());
        lines.add("Tender: " + t.getTenderNumber() + " — " + t.getTitle());
        lines.add("Location: " + t.getLocation() + ", " + t.getDistrict() + ", " + t.getState() + " (" + t.getPinCode() + ")");
        lines.add("Evaluation Policy: " + t.getEvaluationPolicyType().name());
        lines.add("Selected Contractor: " + award.getContractor().getCompanyName() + " (" + award.getContractor().getVendorCode() + ")");
        lines.add("Winning Bid Number: " + award.getWinningBid().getBidNumber());
        lines.add("Approved Contract Value: " + award.getCurrency() + " " + award.getApprovedAmount().toPlainString());
        lines.add("Decision Status: " + award.getStatus().name());
        lines.add("Approving Authority: " + (award.getApprovingAuthority() != null ? award.getApprovingAuthority().getFullName() : "Pending Approval"));
        lines.add("Awarded At (UTC): " + (award.getAwardedAt() != null ? award.getAwardedAt().toString() : "Pending"));
        lines.add("Differs from Committee Recommendation: " + award.isDiffersFromRecommendation());
        lines.add("Justification: " + award.getJustification());
        baselineRepository.findByAwardId(award.getId()).ifPresent(b -> {
            lines.add("Execution Baseline Project: " + b.getProject().getProjectCode() + " (" + b.getProject().getProjectName() + ")");
            lines.add("Promised Commitments: " + b.getPromisedDurationDays() + " days, "
                + b.getPromisedWorkers() + " workers, " + b.getPromisedExcavators() + " excavators.");
        });
        return pdfGenerator.generateSummaryPdf("InfraPulse SmartBid Contract Award Summary", lines);
    }

    private Tender findTender(String tenderId) {
        return tenderRepository.findById(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + tenderId));
    }

    private ContractorBid findBid(String bidId) {
        return bidRepository.findById(bidId)
            .orElseThrow(() -> new ResourceNotFoundException("Bid not found: " + bidId));
    }

    private CommitteeMemberDto toMemberDto(TenderEvaluationCommittee m) {
        return new CommitteeMemberDto(
            m.getId(),
            m.getUser().getId(),
            m.getUser().getFullName(),
            m.getUser().getEmail(),
            m.getUser().getRole().name(),
            m.getCommitteeRole(),
            m.isConflictOfInterestDeclared(),
            m.getCoiDeclarationNotes(),
            m.getCoiDeclaredAt(),
            m.getAssignedAt()
        );
    }

    private BidEvaluationDto toEvalDto(BidEvaluation e, List<ExplainableCriterionDto> breakdown) {
        return new BidEvaluationDto(
            e.getId(),
            e.getBid().getId(),
            e.getEvaluationStage(),
            e.getEvaluator().getId(),
            e.getEvaluator().getFullName(),
            e.getEvaluator().getRole().name(),
            e.getTotalScore(),
            e.getDecision(),
            e.getRemarks(),
            e.isOverrideApplied(),
            e.getOverrideReason(),
            e.getEvaluatedAt(),
            breakdown
        );
    }

    private TenderAwardDto toAwardDto(TenderAward a) {
        Optional<BidExecutionBaseline> baseline = baselineRepository.findByAwardId(a.getId());
        return new TenderAwardDto(
            a.getId(),
            a.getAwardNumber(),
            a.getTender().getId(),
            a.getTender().getTenderNumber(),
            a.getTender().getTitle(),
            a.getWinningBid().getId(),
            a.getWinningBid().getBidNumber(),
            a.getRecommendedBid() != null ? a.getRecommendedBid().getId() : null,
            a.getContractor().getId(),
            a.getContractor().getCompanyName(),
            a.getApprovedAmount(),
            a.getCurrency(),
            a.getApprovingAuthority() != null ? a.getApprovingAuthority().getId() : null,
            a.getApprovingAuthority() != null ? a.getApprovingAuthority().getFullName() : null,
            a.isDiffersFromRecommendation(),
            a.getJustification(),
            a.getStatus(),
            a.getRecommendedAt(),
            a.getAwardedAt(),
            baseline.map(BidExecutionBaseline::getId).orElse(null),
            baseline.map(b -> b.getProject().getId()).orElse(null),
            baseline.map(b -> b.getVendorAgreement() != null ? b.getVendorAgreement().getId() : null).orElse(null)
        );
    }
}
