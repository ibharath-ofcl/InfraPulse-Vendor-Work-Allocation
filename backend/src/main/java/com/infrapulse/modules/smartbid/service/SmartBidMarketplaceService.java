package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.smartbid.dto.SmartBidTenderDtos.*;
import com.infrapulse.modules.smartbid.entity.Tender;
import com.infrapulse.modules.smartbid.entity.TenderClarification;
import com.infrapulse.modules.smartbid.entity.TenderEligibilityCriterion;
import com.infrapulse.modules.smartbid.enums.ClarificationStatus;
import com.infrapulse.modules.smartbid.enums.InfrastructureCategory;
import com.infrapulse.modules.smartbid.enums.TenderStatus;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.modules.workertrust.service.WorkerNotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

@Service
public class SmartBidMarketplaceService {

    private static final EnumSet<TenderStatus> MARKETPLACE_VISIBLE_STATUSES = EnumSet.of(
        TenderStatus.PUBLISHED,
        TenderStatus.OPEN_FOR_BIDDING,
        TenderStatus.BID_CLOSED,
        TenderStatus.UNDER_EVALUATION,
        TenderStatus.AWARDED,
        TenderStatus.COMPLETED
    );

    private final TenderRepository tenderRepository;
    private final TenderBoqItemRepository boqItemRepository;
    private final TenderEligibilityCriterionRepository eligibilityCriterionRepository;
    private final TenderClarificationRepository clarificationRepository;
    private final ContractorBidRepository bidRepository;
    private final VendorRepository vendorRepository;
    private final WorkerVendorAssociationRepository workerVendorAssociationRepository;
    private final VendorEquipmentAssetRepository equipmentAssetRepository;
    private final SmartBidAuditService auditService;
    private final WorkerNotificationService notificationService;

    public SmartBidMarketplaceService(
        TenderRepository tenderRepository,
        TenderBoqItemRepository boqItemRepository,
        TenderEligibilityCriterionRepository eligibilityCriterionRepository,
        TenderClarificationRepository clarificationRepository,
        ContractorBidRepository bidRepository,
        VendorRepository vendorRepository,
        WorkerVendorAssociationRepository workerVendorAssociationRepository,
        VendorEquipmentAssetRepository equipmentAssetRepository,
        SmartBidAuditService auditService,
        WorkerNotificationService notificationService
    ) {
        this.tenderRepository = tenderRepository;
        this.boqItemRepository = boqItemRepository;
        this.eligibilityCriterionRepository = eligibilityCriterionRepository;
        this.clarificationRepository = clarificationRepository;
        this.bidRepository = bidRepository;
        this.vendorRepository = vendorRepository;
        this.workerVendorAssociationRepository = workerVendorAssociationRepository;
        this.equipmentAssetRepository = equipmentAssetRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<TenderSummaryDto> browseMarketplace(
        User caller,
        InfrastructureCategory category,
        String locationOrPin,
        TenderStatus status,
        BigDecimal maxBudget,
        String eligibilityFilter,
        String sortBy,
        String search
    ) {
        Vendor callerVendor = vendorRepository.findByUserId(caller.getId()).orElse(null);
        List<Tender> candidates = tenderRepository.findByStatusInOrderByPublicationDateDesc(MARKETPLACE_VISIBLE_STATUSES);

        List<TenderSummaryDto> filtered = new ArrayList<>();
        for (Tender t : candidates) {
            if (category != null && t.getCategory() != category) continue;
            if (status != null && t.getStatus() != status) continue;
            if (maxBudget != null && t.isBudgetPublic() && t.getEstimatedBudget().compareTo(maxBudget) > 0) continue;
            if (locationOrPin != null && !locationOrPin.isBlank()) {
                String q = locationOrPin.trim().toLowerCase();
                boolean locMatch = (t.getLocation() != null && t.getLocation().toLowerCase().contains(q))
                    || (t.getDistrict() != null && t.getDistrict().toLowerCase().contains(q))
                    || (t.getState() != null && t.getState().toLowerCase().contains(q))
                    || (t.getPinCode() != null && t.getPinCode().contains(q));
                if (!locMatch) continue;
            }
            if (search != null && !search.isBlank()) {
                String q = search.trim().toLowerCase();
                boolean textMatch = t.getTenderNumber().toLowerCase().contains(q)
                    || t.getTitle().toLowerCase().contains(q)
                    || t.getProjectName().toLowerCase().contains(q);
                if (!textMatch) continue;
            }

            EligibilityPreviewDto preview = callerVendor != null ? computeEligibilityPreview(t, callerVendor) : null;
            if (eligibilityFilter != null && !eligibilityFilter.isBlank() && preview != null) {
                if (!preview.status().equalsIgnoreCase(eligibilityFilter.trim())) continue;
            }

            List<String> reasons = new ArrayList<>();
            if (preview != null) {
                reasons.addAll(preview.disqualifyingReasons());
                reasons.addAll(preview.missingItems());
            }

            boolean showBudget = callerVendor == null || t.isBudgetPublic();
            filtered.add(new TenderSummaryDto(
                t.getId(),
                t.getTenderNumber(),
                t.getTitle(),
                t.getProjectName(),
                t.getProject() != null ? t.getProject().getId() : null,
                t.getDepartmentName(),
                t.getCategory(),
                t.getLocation(),
                t.getState(),
                t.getDistrict(),
                t.getPinCode(),
                showBudget ? t.getEstimatedBudget() : null,
                t.isBudgetPublic(),
                t.getCurrency(),
                t.getExpectedDurationDays(),
                t.getPublicationDate(),
                t.getSubmissionDeadline(),
                t.getEvaluationPolicyType(),
                t.getStatus(),
                t.getPublishedVersion(),
                t.isFinancialEnvelopeOpened(),
                t.isDemo(),
                bidRepository.countByTenderIdAndStatusNot(t.getId(), com.infrapulse.modules.smartbid.enums.BidStatus.WITHDRAWN),
                boqItemRepository.findByTenderIdOrderBySortOrderAscItemNumberAsc(t.getId()).size(),
                preview != null ? preview.status() : "OPEN_VIEW",
                reasons,
                t.getCreatedAt()
            ));
        }

        if ("deadline_asc".equalsIgnoreCase(sortBy)) {
            filtered.sort(Comparator.comparing(TenderSummaryDto::submissionDeadline));
        } else if ("budget_desc".equalsIgnoreCase(sortBy)) {
            filtered.sort(Comparator.comparing((TenderSummaryDto s) -> s.estimatedBudget() != null ? s.estimatedBudget() : BigDecimal.ZERO).reversed());
        } else {
            filtered.sort(Comparator.comparing((TenderSummaryDto s) -> s.publicationDate() != null ? s.publicationDate() : s.createdAt()).reversed());
        }
        return filtered;
    }

    @Transactional(readOnly = true)
    public EligibilityPreviewDto computeEligibilityPreview(Tender tender, Vendor contractor) {
        List<String> passed = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        List<String> disqualifying = new ArrayList<>();

        if (contractor.getStatus() == VendorStatus.ACTIVE) {
            passed.add("Vendor registration active (" + contractor.getVendorCode() + ")");
        } else {
            disqualifying.add("Contractor status is " + contractor.getStatus() + "; ACTIVE status required.");
        }

        if (contractor.getRegistrationNumber() != null && !contractor.getRegistrationNumber().isBlank()) {
            passed.add("Corporate registration verified (" + contractor.getRegistrationNumber() + ")");
        } else {
            missing.add("Missing corporate registration number on vendor profile");
        }

        List<WorkerVendorAssociation> assocs = workerVendorAssociationRepository.findByVendorId(contractor.getId());
        long approvedWorkers = assocs.stream()
            .filter(a -> "ACTIVE".equalsIgnoreCase(a.getAssociationStatus()))
            .map(WorkerVendorAssociation::getWorker)
            .filter(w -> !w.isArchived() && EnumSet.of(WorkerStatus.APPROVED, WorkerStatus.ASSIGNED, WorkerStatus.ACTIVE_ON_SITE).contains(w.getCurrentStatus()))
            .count();

        if (approvedWorkers > 0) {
            passed.add("WorkerTrust verified workforce available: " + approvedWorkers + " approved workers");
        } else {
            missing.add("No approved WorkerTrust workforce currently linked to contractor");
        }

        long verifiedEquip = equipmentAssetRepository.findByVendorId(contractor.getId()).stream()
            .filter(eq -> eq.isOwnershipVerified())
            .count();
        if (verifiedEquip > 0) {
            passed.add("Verified machinery/equipment assets on record: " + verifiedEquip);
        } else {
            missing.add("No verified equipment assets registered yet; leasing proof or registration required with bid");
        }

        List<TenderEligibilityCriterion> criteria = eligibilityCriterionRepository.findByTenderId(tender.getId());
        for (TenderEligibilityCriterion c : criteria) {
            if ("MIN_APPROVED_WORKERS".equalsIgnoreCase(c.getValidationRule()) && c.getMinimumRequirement() != null) {
                try {
                    long minReq = Long.parseLong(c.getMinimumRequirement().replaceAll("[^0-9]", ""));
                    if (approvedWorkers < minReq) {
                        missing.add(c.getCriterionName() + ": requires at least " + minReq + " approved workers (currently " + approvedWorkers + ")");
                    } else {
                        passed.add(c.getCriterionName() + " satisfied");
                    }
                } catch (NumberFormatException ignored) {
                    passed.add(c.getCriterionName() + " noted for review");
                }
            }
        }

        String status;
        if (!disqualifying.isEmpty()) {
            status = "NOT_ELIGIBLE";
        } else if (!missing.isEmpty()) {
            status = "POTENTIALLY_ELIGIBLE";
        } else {
            status = "ELIGIBLE";
        }

        return new EligibilityPreviewDto(contractor.getId(), contractor.getCompanyName(), status, passed, missing, disqualifying);
    }

    @Transactional
    public TenderClarificationDto askClarification(String tenderId, ClarificationCreateRequest req, User actor) {
        Tender tender = tenderRepository.findById(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + tenderId));
        if (tender.getStatus() != TenderStatus.OPEN_FOR_BIDDING && tender.getStatus() != TenderStatus.PUBLISHED) {
            throw new BadRequestException("Clarifications can only be requested while tender is OPEN_FOR_BIDDING");
        }

        Vendor vendor = vendorRepository.findByUserId(actor.getId()).orElse(null);
        TenderClarification c = new TenderClarification();
        c.setTender(tender);
        c.setContractor(vendor);
        c.setAskedByUser(actor);
        c.setBoqItemRef(req.boqItemRef());
        c.setCategory(req.category().trim());
        c.setQuestion(req.question().trim());
        c.setStatus(ClarificationStatus.SUBMITTED);
        c.setVisibility("PRIVATE");

        TenderClarification saved = clarificationRepository.save(c);
        auditService.recordTenderEvent(tender, null, actor, "CLARIFICATION_SUBMITTED", Map.of(
            "clarificationId", saved.getId(),
            "category", saved.getCategory()
        ), "Clarification requested on " + tender.getTenderNumber());

        notificationService.notifyRoles(
            List.of(UserRole.PLATFORM_ADMIN, UserRole.PROJECT_MANAGER),
            "SMARTBID_CLARIFICATION_ASKED",
            "New tender clarification on " + tender.getTenderNumber() + ": " + saved.getCategory(),
            "TENDER",
            tender.getId()
        );

        return toClarificationDto(saved);
    }

    @Transactional
    public TenderClarificationDto respondToClarification(String clarificationId, ClarificationRespondRequest req, User actor) {
        TenderClarification c = clarificationRepository.findById(clarificationId)
            .orElseThrow(() -> new ResourceNotFoundException("Clarification not found: " + clarificationId));

        if (req.reject()) {
            if (req.rejectionReason() == null || req.rejectionReason().isBlank()) {
                throw new BadRequestException("Mandatory rejection reason required when rejecting a clarification");
            }
            c.setStatus(ClarificationStatus.REJECTED);
            c.setRejectionReason(req.rejectionReason().trim());
            c.setVisibility("PRIVATE");
        } else {
            if (req.response() == null || req.response().isBlank()) {
                throw new BadRequestException("Clarification response cannot be blank");
            }
            boolean makePublic = "PUBLIC".equalsIgnoreCase(req.visibility());
            c.setResponse(req.response().trim());
            c.setVisibility(makePublic ? "PUBLIC" : "PRIVATE");
            c.setStatus(makePublic ? ClarificationStatus.ANSWERED_PUBLIC : ClarificationStatus.ANSWERED_PRIVATE);
        }
        c.setRespondedBy(actor);
        c.setRespondedAt(Instant.now());
        TenderClarification saved = clarificationRepository.save(c);

        auditService.recordTenderEvent(saved.getTender(), null, actor, "CLARIFICATION_RESPONDED", Map.of(
            "clarificationId", saved.getId(),
            "status", saved.getStatus().name(),
            "visibility", saved.getVisibility()
        ), "Clarification " + saved.getId() + " -> " + saved.getStatus());

        if (saved.getAskedByUser() != null) {
            notificationService.notifyUser(
                saved.getAskedByUser(),
                "SMARTBID_CLARIFICATION_ANSWERED",
                "Clarification update on " + saved.getTender().getTenderNumber() + ": " + saved.getStatus(),
                "TENDER",
                saved.getTender().getId()
            );
        }

        return toClarificationDto(saved);
    }

    @Transactional(readOnly = true)
    public List<TenderClarificationDto> listClarificationsForTender(String tenderId, User actor) {
        List<TenderClarification> all = clarificationRepository.findByTenderIdOrderByCreatedAtDesc(tenderId);
        if (actor.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(actor.getId()).orElse(null);
            return all.stream()
                .filter(c -> "PUBLIC".equalsIgnoreCase(c.getVisibility())
                    || (callerVendor != null && c.getContractor() != null && callerVendor.getId().equals(c.getContractor().getId()))
                    || (c.getAskedByUser() != null && actor.getId().equals(c.getAskedByUser().getId())))
                .map(this::toClarificationDto)
                .toList();
        }
        return all.stream().map(this::toClarificationDto).toList();
    }

    private TenderClarificationDto toClarificationDto(TenderClarification c) {
        return new TenderClarificationDto(
            c.getId(),
            c.getTender().getId(),
            c.getContractor() != null ? c.getContractor().getId() : null,
            c.getContractor() != null ? c.getContractor().getCompanyName() : "Registered Contractor",
            c.getBoqItemRef(),
            c.getCategory(),
            c.getQuestion(),
            c.getResponse(),
            c.getVisibility(),
            c.getStatus(),
            c.getRejectionReason(),
            c.getRespondedBy() != null ? c.getRespondedBy().getFullName() : null,
            c.getCreatedAt(),
            c.getRespondedAt()
        );
    }
}
