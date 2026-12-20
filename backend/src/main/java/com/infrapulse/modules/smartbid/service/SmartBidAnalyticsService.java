package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.smartbid.dto.SmartBidExecutionDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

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
    private VendorRepository vendorRepository;

    @Autowired(required = false)
    public void setVendorRepository(VendorRepository vendorRepository) {
        this.vendorRepository = vendorRepository;
    }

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

    private Vendor resolveVendorOptional(User actor) {
        if (actor == null || vendorRepository == null) {
            return null;
        }
        return vendorRepository.findByUserId(actor.getId()).orElse(null);
    }

    @Transactional(readOnly = true)
    public SmartBidDashboardOverviewDto getOverview(User actor) {
        List<Tender> allTenders = tenderRepository.findAllByOrderByCreatedAtDesc();
        boolean isVendor = actor != null && actor.getRole() == UserRole.VENDOR;
        Vendor callerVendor = isVendor ? resolveVendorOptional(actor) : null;
        String callerVendorId = callerVendor != null ? callerVendor.getId() : null;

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
            .filter(b -> !isVendor || (callerVendorId != null && b.getContractor() != null && callerVendorId.equals(b.getContractor().getId())))
            .toList();
        long totalSubmitted = submittedBids.size();
        BigDecimal avgBids = (!isVendor && totalTenders > 0)
            ? BigDecimal.valueOf(totalSubmitted).divide(BigDecimal.valueOf(totalTenders), 2, RoundingMode.HALF_UP)
            : BigDecimal.ZERO;

        List<TenderAward> approvedAwards = awardRepository.findByStatusOrderByAwardedAtDesc(AwardDecisionStatus.APPROVED).stream()
            .filter(a -> !isVendor || (callerVendorId != null && a.getContractor() != null && callerVendorId.equals(a.getContractor().getId())))
            .toList();
        BigDecimal totalAwardValue = approvedAwards.stream()
            .map(TenderAward::getApprovedAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        long pendingTech = submittedBids.stream()
            .filter(b -> b.getStatus() == BidStatus.SUBMITTED || b.getStatus() == BidStatus.UNDER_TECHNICAL_EVALUATION)
            .count();

        Set<String> ownBidIds = submittedBids.stream().map(ContractorBid::getId).collect(Collectors.toSet());
        long conflicts = isVendor
            ? conflictRepository.findAll().stream()
                .filter(c -> "OPEN".equals(c.getStatus()) && c.getBid() != null && ownBidIds.contains(c.getBid().getId()))
                .count()
            : conflictRepository.countByStatus("OPEN");
        long openClarifications = isVendor
            ? (callerVendorId == null ? 0L : clarificationRepository.findAll().stream()
                .filter(cl -> cl.getStatus() == ClarificationStatus.SUBMITTED
                    && ((cl.getContractor() != null && callerVendorId.equals(cl.getContractor().getId()))
                        || "PUBLIC".equalsIgnoreCase(cl.getVisibility())))
                .count())
            : clarificationRepository.countByStatus(ClarificationStatus.SUBMITTED);
        long openAnomalies = isVendor
            ? anomalyRepository.findAll().stream()
                .filter(a -> a.getReviewStatus() == AnomalyReviewStatus.DETECTED && a.getBid() != null && ownBidIds.contains(a.getBid().getId()))
                .count()
            : anomalyRepository.countByReviewStatus(AnomalyReviewStatus.DETECTED);
        long baselinesCount = isVendor
            ? (callerVendorId == null ? 0L : baselineRepository.findByContractorId(callerVendorId).size())
            : baselineRepository.count();
        long openDeviations = isVendor
            ? (callerVendorId == null ? 0L : deviationRepository.findAll().stream()
                .filter(d -> "OPEN".equals(d.getReviewStatus()) && d.getBaseline() != null && d.getBaseline().getContractor() != null
                    && callerVendorId.equals(d.getBaseline().getContractor().getId()))
                .count())
            : deviationRepository.countByReviewStatus("OPEN");

        List<Map<String, Object>> recent = auditEventRepository.findTop50ByOrderByCreatedAtDesc().stream()
            .filter(ev -> isAuditEventVisibleToUser(ev, isVendor, ownBidIds))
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
        } else if (isVendor) {
            insights.add("Contractor portal displays " + open + " open tender(s), " + totalSubmitted + " submitted bid(s), and " + baselinesCount + " active execution baseline(s).");
            if (openAnomalies > 0) {
                insights.add(openAnomalies + " anomaly flag(s) on your own bids await explanation or evaluator review.");
            }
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
        boolean isVendor = actor != null && actor.getRole() == UserRole.VENDOR;
        Vendor callerVendor = isVendor ? resolveVendorOptional(actor) : null;
        String callerVendorId = callerVendor != null ? callerVendor.getId() : null;

        List<Tender> tenders = isVendor
            ? tenderRepository.findAll().stream()
                .filter(t -> t.getStatus() != TenderStatus.DRAFT && t.getStatus() != TenderStatus.CANCELLED)
                .toList()
            : tenderRepository.findAll();
        List<ContractorBid> bids = bidRepository.findAll().stream()
            .filter(b -> b.getStatus() != BidStatus.DRAFT && b.getStatus() != BidStatus.WITHDRAWN)
            .filter(b -> !isVendor || (callerVendorId != null && b.getContractor() != null && callerVendorId.equals(b.getContractor().getId())))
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

        boolean hideConfidentialFinancials = actor.getRole() == UserRole.FIELD_ENGINEER || isVendor;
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
        List<VendorEquipmentAsset> equipmentList = isVendor
            ? (callerVendorId == null ? List.of() : equipmentAssetRepository.findByVendorId(callerVendorId))
            : equipmentAssetRepository.findAll();
        equipmentList.forEach(eq -> equipCounts.merge(eq.getAvailabilityStatus(), 1L, Long::sum));
        List<ChartPointDto> resourceAvailability = equipCounts.entrySet().stream()
            .map(e -> new ChartPointDto(e.getKey().name(), BigDecimal.valueOf(e.getValue()), "equipment")).toList();

        Map<String, BigDecimal> awardByCat = new LinkedHashMap<>();
        awardRepository.findByStatusOrderByAwardedAtDesc(AwardDecisionStatus.APPROVED).stream()
            .filter(a -> !isVendor || (callerVendorId != null && a.getContractor() != null && callerVendorId.equals(a.getContractor().getId())))
            .forEach(a -> awardByCat.merge(a.getTender().getCategory().name(), a.getApprovedAmount(), BigDecimal::add));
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
        return listTenderAuditEvents(tenderId, null);
    }

    @Transactional(readOnly = true)
    public List<TenderAuditEventDto> listTenderAuditEvents(String tenderId, User actor) {
        boolean isVendor = actor != null && actor.getRole() == UserRole.VENDOR;
        if (isVendor && tenderId != null && !tenderId.isBlank()) {
            Tender tender = tenderRepository.findById(tenderId).orElse(null);
            if (tender != null && tender.getStatus() == TenderStatus.DRAFT) {
                throw new ForbiddenException("Draft tender audit logs are restricted.");
            }
        }
        Vendor callerVendor = isVendor ? resolveVendorOptional(actor) : null;
        Set<String> ownBidIds = (isVendor && callerVendor != null)
            ? bidRepository.findByContractorIdOrderByUpdatedAtDesc(callerVendor.getId()).stream()
                .map(ContractorBid::getId)
                .collect(Collectors.toSet())
            : Set.of();

        List<TenderAuditEvent> events = tenderId != null && !tenderId.isBlank()
            ? auditEventRepository.findByTenderIdOrderBySequenceNumberAsc(tenderId)
            : auditEventRepository.findTop50ByOrderByCreatedAtDesc();
        return events.stream()
            .filter(e -> isAuditEventVisibleToUser(e, isVendor, ownBidIds))
            .map(e -> new TenderAuditEventDto(
                e.getId(), e.getTender().getId(), e.getBidId(), e.getActorName(),
                e.getActorRole(), e.getAction(), e.getEventData(), e.getPreviousHash(),
                e.getCurrentHash(), e.getSequenceNumber(), e.getCreatedAt()
            )).toList();
    }

    private boolean isAuditEventVisibleToUser(TenderAuditEvent ev, boolean isVendor, Set<String> ownBidIds) {
        if (!isVendor) {
            return true;
        }
        if (ev.getTender() != null && ev.getTender().getStatus() == TenderStatus.DRAFT) {
            return false;
        }
        if (ev.getBidId() != null && !ev.getBidId().isBlank()) {
            return ownBidIds.contains(ev.getBidId());
        }
        String action = ev.getAction() != null ? ev.getAction().toUpperCase() : "";
        return !action.contains("COMMITTEE") && !action.contains("AWARD_RECOMMENDED");
    }
}
