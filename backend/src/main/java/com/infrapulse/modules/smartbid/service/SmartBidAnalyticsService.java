package com.infrapulse.modules.smartbid.service;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.smartbid.dto.SmartBidExecutionDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class SmartBidAnalyticsService {

    private final TenderRepository tenderRepository;
    private final ContractorBidRepository bidRepository;
    private final BidFinancialProposalRepository financialProposalRepository;
    private final TenderAwardRepository awardRepository;
    private final BidResourceConflictRepository conflictRepository;
    private final TenderClarificationRepository clarificationRepository;
    private final BidAnomalyRepository anomalyRepository;
    private final BidExecutionBaselineRepository baselineRepository;
    private final ExecutionCommitmentDeviationRepository deviationRepository;
    private final VendorEquipmentAssetRepository equipmentAssetRepository;
    private final TenderAuditEventRepository auditEventRepository;
    private final SmartBidExecutionTrackerService executionTrackerService;

    public SmartBidAnalyticsService(
        TenderRepository tenderRepository,
        ContractorBidRepository bidRepository,
        BidFinancialProposalRepository financialProposalRepository,
        TenderAwardRepository awardRepository,
        BidResourceConflictRepository conflictRepository,
        TenderClarificationRepository clarificationRepository,
        BidAnomalyRepository anomalyRepository,
        BidExecutionBaselineRepository baselineRepository,
        ExecutionCommitmentDeviationRepository deviationRepository,
        VendorEquipmentAssetRepository equipmentAssetRepository,
        TenderAuditEventRepository auditEventRepository,
        SmartBidExecutionTrackerService executionTrackerService
    ) {
        this.tenderRepository = tenderRepository;
        this.bidRepository = bidRepository;
        this.financialProposalRepository = financialProposalRepository;
        this.awardRepository = awardRepository;
        this.conflictRepository = conflictRepository;
        this.clarificationRepository = clarificationRepository;
        this.anomalyRepository = anomalyRepository;
        this.baselineRepository = baselineRepository;
        this.deviationRepository = deviationRepository;
        this.equipmentAssetRepository = equipmentAssetRepository;
        this.auditEventRepository = auditEventRepository;
        this.executionTrackerService = executionTrackerService;
    }

    @Transactional(readOnly = true)
    public SmartBidDashboardOverviewDto getOverview(User actor) {
        List<Tender> allTenders = tenderRepository.findAllByOrderByCreatedAtDesc();
        boolean isVendor = actor.getRole() == UserRole.VENDOR;

        List<Tender> visibleTenders = isVendor
            ? allTenders.stream().filter(t -> t.getStatus() != TenderStatus.DRAFT && t.getStatus() != TenderStatus.CANCELLED).toList()
            : allTenders;

        long totalTenders = visibleTenders.size();
        long draft = visibleTenders.stream().filter(t -> t.getStatus() == TenderStatus.DRAFT).count();
        long open = visibleTenders.stream().filter(t -> t.getStatus() == TenderStatus.OPEN_FOR_BIDDING || t.getStatus() == TenderStatus.PUBLISHED).count();
        long closed = visibleTenders.stream().filter(t -> t.getStatus() == TenderStatus.BID_CLOSED).count();
        long underEval = visibleTenders.stream().filter(t -> t.getStatus() == TenderStatus.UNDER_EVALUATION).count();
        long awarded = visibleTenders.stream().filter(t -> t.getStatus() == TenderStatus.AWARDED || t.getStatus() == TenderStatus.COMPLETED).count();

        List<ContractorBid> submittedBids = bidRepository.findAll().stream()
            .filter(b -> b.getStatus() != BidStatus.DRAFT && b.getStatus() != BidStatus.WITHDRAWN)
            .toList();
        long totalSubmitted = submittedBids.size();
        BigDecimal avgBids = totalTenders > 0
            ? BigDecimal.valueOf(totalSubmitted).divide(BigDecimal.valueOf(totalTenders), 2, RoundingMode.HALF_UP)
            : BigDecimal.ZERO;

        List<TenderAward> approvedAwards = awardRepository.findByStatusOrderByAwardedAtDesc(AwardDecisionStatus.APPROVED);
        BigDecimal totalAwardValue = approvedAwards.stream()
            .map(TenderAward::getApprovedAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        long pendingTech = submittedBids.stream()
            .filter(b -> b.getStatus() == BidStatus.SUBMITTED || b.getStatus() == BidStatus.UNDER_TECHNICAL_EVALUATION)
            .count();
        long conflicts = conflictRepository.countByStatus("OPEN");
        long openClarifications = clarificationRepository.countByStatus(ClarificationStatus.SUBMITTED);
        long openAnomalies = anomalyRepository.countByReviewStatus(AnomalyReviewStatus.DETECTED);
        long baselinesCount = baselineRepository.count();
        long openDeviations = deviationRepository.countByReviewStatus("OPEN");

        List<Map<String, Object>> recent = auditEventRepository.findTop50ByOrderByCreatedAtDesc().stream()
            .limit(12)
            .map(ev -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", ev.getId());
                m.put("tenderNumber", ev.getTender().getTenderNumber());
                m.put("tenderTitle", ev.getTender().getTitle());
                m.put("action", ev.getAction());
                m.put("actorName", ev.getActorName());
                m.put("actorRole", ev.getActorRole());
                m.put("createdAt", ev.getCreatedAt());
                return m;
            }).toList();

        List<String> insights = new ArrayList<>();
        if (totalTenders == 0) {
            insights.add("No procurement tenders recorded yet. Create and publish an infrastructure tender to begin.");
        } else {
            visibleTenders.stream()
                .filter(t -> t.getStatus() == TenderStatus.OPEN_FOR_BIDDING)
                .forEach(t -> {
                    long count = bidRepository.countByTenderIdAndStatusNot(t.getId(), BidStatus.WITHDRAWN);
                    if (count < 2) {
                        insights.add(t.getTenderNumber() + " (" + t.getTitle() + ") currently has low contractor participation (" + count + " bid(s)).");
                    }
                });
            if (conflicts > 0) {
                insights.add(conflicts + " active machinery/workforce conflict(s) flagged in Resource Reality Checker.");
            }
            if (openAnomalies > 0) {
                insights.add(openAnomalies + " pricing or schedule anomaly flag(s) pending evaluator review.");
            }
            if (openDeviations > 0) {
                insights.add(openDeviations + " Bid-to-Execution promise deviation(s) require Project Manager review.");
            }
            if (insights.isEmpty()) {
                insights.add("All active tenders, resource validations, and execution baselines are tracking cleanly.");
            }
        }

        return new SmartBidDashboardOverviewDto(
            totalTenders, draft, open, closed, underEval, awarded,
            totalSubmitted, avgBids, totalAwardValue, pendingTech,
            conflicts, openClarifications, openAnomalies, baselinesCount, openDeviations,
            recent, insights
        );
    }

    @Transactional(readOnly = true)
    public SmartBidAnalyticsDto getAnalytics(User actor) {
        List<Tender> tenders = tenderRepository.findAll();
        List<ContractorBid> bids = bidRepository.findAll().stream()
            .filter(b -> b.getStatus() != BidStatus.DRAFT && b.getStatus() != BidStatus.WITHDRAWN)
            .toList();

        Map<TenderStatus, Long> statusCounts = new LinkedHashMap<>();
        tenders.forEach(t -> statusCounts.merge(t.getStatus(), 1L, Long::sum));
        List<ChartPointDto> tenderStatusDist = statusCounts.entrySet().stream()
            .map(e -> new ChartPointDto(e.getKey().name(), BigDecimal.valueOf(e.getValue()), "status")).toList();

        Map<String, Long> byDate = new TreeMap<>();
        DateTimeFormatter fmt = DateTimeFormatter.ISO_LOCAL_DATE;
        bids.forEach(b -> {
            if (b.getSubmittedAt() != null) {
                String d = fmt.format(b.getSubmittedAt().atZone(java.time.ZoneOffset.UTC).toLocalDate());
                byDate.merge(d, 1L, Long::sum);
            }
        });
        List<ChartPointDto> bidsOverTime = byDate.entrySet().stream()
            .map(e -> new ChartPointDto(e.getKey(), BigDecimal.valueOf(e.getValue()), "submissions")).toList();

        Map<String, Long> byContractor = new LinkedHashMap<>();
        bids.forEach(b -> byContractor.merge(b.getContractor().getCompanyName(), 1L, Long::sum));
        List<ChartPointDto> contractorParticipation = byContractor.entrySet().stream()
            .map(e -> new ChartPointDto(e.getKey(), BigDecimal.valueOf(e.getValue()), "contractor")).toList();

        boolean hideConfidentialFinancials = actor.getRole() == UserRole.FIELD_ENGINEER || actor.getRole() == UserRole.VENDOR;
        List<Map<String, Object>> priceComparison = new ArrayList<>();
        for (ContractorBid b : bids) {
            if (!b.getTender().isFinancialEnvelopeOpened() || hideConfidentialFinancials) continue;
            financialProposalRepository.findByBidId(b.getId()).ifPresent(fin -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("bidNumber", b.getBidNumber());
                m.put("contractor", b.getContractor().getCompanyName());
                m.put("quotedAmount", fin.getTotalAmount());
                m.put("estimatedBudget", b.getTender().getEstimatedBudget());
                priceComparison.add(m);
            });
        }

        Map<BidStatus, Long> techDist = new LinkedHashMap<>();
        bids.forEach(b -> techDist.merge(b.getStatus(), 1L, Long::sum));
        List<ChartPointDto> technicalQualDist = techDist.entrySet().stream()
            .map(e -> new ChartPointDto(e.getKey().name(), BigDecimal.valueOf(e.getValue()), "technical")).toList();

        Map<EquipmentAvailabilityStatus, Long> equipCounts = new LinkedHashMap<>();
        equipmentAssetRepository.findAll().forEach(eq -> equipCounts.merge(eq.getAvailabilityStatus(), 1L, Long::sum));
        List<ChartPointDto> resourceAvailability = equipCounts.entrySet().stream()
            .map(e -> new ChartPointDto(e.getKey().name(), BigDecimal.valueOf(e.getValue()), "equipment")).toList();

        Map<String, BigDecimal> awardByCat = new LinkedHashMap<>();
        awardRepository.findByStatusOrderByAwardedAtDesc(AwardDecisionStatus.APPROVED).forEach(a ->
            awardByCat.merge(a.getTender().getCategory().name(), a.getApprovedAmount(), BigDecimal::add));
        List<ChartPointDto> awardDist = awardByCat.entrySet().stream()
            .map(e -> new ChartPointDto(e.getKey(), e.getValue(), "awardValue")).toList();

        List<Map<String, Object>> plannedVsActual = new ArrayList<>();
        for (ExecutionPromiseTrackerDto t : executionTrackerService.listAllTrackers(actor)) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("projectCode", t.projectCode());
            item.put("projectName", t.projectName());
            item.put("promisedWorkers", t.promisedWorkers());
            item.put("actualWorkers", t.actualVerifiedAssignedWorkers());
            item.put("promisedExcavators", t.promisedExcavators());
            item.put("actualExcavators", t.actualCommittedExcavators());
            item.put("promisedMilestones", t.promisedMilestones());
            item.put("completedMilestones", t.completedProjectMilestones());
            plannedVsActual.add(item);
        }

        return new SmartBidAnalyticsDto(
            tenderStatusDist, bidsOverTime, contractorParticipation, priceComparison,
            technicalQualDist, resourceAvailability, awardDist, plannedVsActual
        );
    }

    @Transactional(readOnly = true)
    public List<TenderAuditEventDto> listTenderAuditEvents(String tenderId) {
        List<TenderAuditEvent> events = tenderId != null && !tenderId.isBlank()
            ? auditEventRepository.findByTenderIdOrderBySequenceNumberAsc(tenderId)
            : auditEventRepository.findTop50ByOrderByCreatedAtDesc();
        return events.stream().map(e -> new TenderAuditEventDto(
            e.getId(), e.getTender().getId(), e.getBidId(), e.getActorName(),
            e.getActorRole(), e.getAction(), e.getEventData(), e.getPreviousHash(),
            e.getCurrentHash(), e.getSequenceNumber(), e.getCreatedAt()
        )).toList();
    }
}
