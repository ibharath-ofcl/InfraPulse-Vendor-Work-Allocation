package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.smartbid.dto.SmartBidBidDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.enums.VendorStatus;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.service.WorkerNotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.Year;
import java.util.*;

@Service
public class SmartBidBidService {

    private final ContractorBidRepository bidRepository;
    private final BidTechnicalProposalRepository technicalProposalRepository;
    private final BidFinancialProposalRepository financialProposalRepository;
    private final BidBoqItemRepository bidBoqItemRepository;
    private final BidResourceCommitmentRepository resourceCommitmentRepository;
    private final BidDocumentRepository bidDocumentRepository;
    private final TenderRepository tenderRepository;
    private final TenderBoqItemRepository tenderBoqItemRepository;
    private final VendorRepository vendorRepository;
    private final VendorEquipmentAssetRepository equipmentAssetRepository;
    private final SmartBidDocumentStorageService documentStorageService;
    private final SmartBidAuditService auditService;
    private final SmartBidValidationService validationService;
    private final SmartBidPdfGenerator pdfGenerator;
    private final WorkerNotificationService notificationService;

    public SmartBidBidService(
        ContractorBidRepository bidRepository,
        BidTechnicalProposalRepository technicalProposalRepository,
        BidFinancialProposalRepository financialProposalRepository,
        BidBoqItemRepository bidBoqItemRepository,
        BidResourceCommitmentRepository resourceCommitmentRepository,
        BidDocumentRepository bidDocumentRepository,
        TenderRepository tenderRepository,
        TenderBoqItemRepository tenderBoqItemRepository,
        VendorRepository vendorRepository,
        VendorEquipmentAssetRepository equipmentAssetRepository,
        SmartBidDocumentStorageService documentStorageService,
        SmartBidAuditService auditService,
        SmartBidValidationService validationService,
        SmartBidPdfGenerator pdfGenerator,
        WorkerNotificationService notificationService
    ) {
        this.bidRepository = bidRepository;
        this.technicalProposalRepository = technicalProposalRepository;
        this.financialProposalRepository = financialProposalRepository;
        this.bidBoqItemRepository = bidBoqItemRepository;
        this.resourceCommitmentRepository = resourceCommitmentRepository;
        this.bidDocumentRepository = bidDocumentRepository;
        this.tenderRepository = tenderRepository;
        this.tenderBoqItemRepository = tenderBoqItemRepository;
        this.vendorRepository = vendorRepository;
        this.equipmentAssetRepository = equipmentAssetRepository;
        this.documentStorageService = documentStorageService;
        this.auditService = auditService;
        this.validationService = validationService;
        this.pdfGenerator = pdfGenerator;
        this.notificationService = notificationService;
    }

    @Transactional
    public ContractorBidDto saveOrCreateDraft(String tenderId, BidDraftRequest req, User actor) {
        Tender tender = tenderRepository.findById(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + tenderId));

        if (tender.getStatus() != TenderStatus.OPEN_FOR_BIDDING && tender.getStatus() != TenderStatus.PUBLISHED) {
            throw new BadRequestException("Tender is not currently accepting bid drafts (" + tender.getStatus() + ")");
        }
        if (tender.getSubmissionDeadline() != null && Instant.now().isAfter(tender.getSubmissionDeadline())) {
            throw new BadRequestException("Tender submission deadline has passed; drafts can no longer be modified.");
        }

        Vendor contractor = resolveAuthorizedContractor(actor, req.contractorId());
        if (contractor.getStatus() != VendorStatus.ACTIVE) {
            throw new ForbiddenException("Only ACTIVE contractors can prepare bids (current status: " + contractor.getStatus() + ")");
        }

        ContractorBid bid = bidRepository.findByTenderIdAndContractorId(tenderId, contractor.getId())
            .orElseGet(() -> createEmptyBid(tender, contractor, actor));

        if (bid.getStatus() != BidStatus.DRAFT && bid.getStatus() != BidStatus.CLARIFICATION_REQUIRED) {
            throw new BadRequestException("Submitted bid (" + bid.getBidNumber() + ") is locked and cannot be silently modified.");
        }

        if (req.declarationAccepted() != null) {
            bid.setDeclarationAccepted(req.declarationAccepted());
        }
        bid.setSubmittedByUser(actor);
        ContractorBid savedBid = bidRepository.save(bid);

        saveTechnicalProposal(savedBid, req.technicalProposal());
        saveResourceCommitments(savedBid, req.resourceCommitments(), contractor);
        saveFinancialProposal(savedBid, tender, req.financialProposal());

        auditService.recordTenderEvent(tender, savedBid.getId(), actor, "BID_DRAFT_SAVED", Map.of(
            "bidNumber", savedBid.getBidNumber(),
            "contractorCode", contractor.getVendorCode()
        ), "Saved draft bid " + savedBid.getBidNumber() + " for " + contractor.getCompanyName());

        return getBidDetail(savedBid.getId(), actor);
    }

    @Transactional
    public ContractorBidDto updateDraft(String bidId, BidDraftRequest req, User actor) {
        ContractorBid bid = findBid(bidId);
        return saveOrCreateDraft(bid.getTender().getId(), req, actor);
    }

    @Transactional
    public ContractorBidDto submitBid(String bidId, SubmitBidRequest req, User actor) {
        ContractorBid bid = findBid(bidId);
        Tender tender = tenderRepository.findByIdWithLock(bid.getTender().getId())
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + bid.getTender().getId()));
        assertCanModifyBid(bid, actor);
        if (bid.getStatus() != BidStatus.DRAFT && bid.getStatus() != BidStatus.CLARIFICATION_REQUIRED) {
            throw new BadRequestException("Bid " + bid.getBidNumber() + " has already been submitted (" + bid.getStatus() + ") and is immutable.");
        }

        if (tender.getStatus() != TenderStatus.OPEN_FOR_BIDDING && tender.getStatus() != TenderStatus.PUBLISHED) {
            throw new BadRequestException("Tender is closed for submissions (" + tender.getStatus() + ")");
        }
        if (tender.getSubmissionDeadline() != null && Instant.now().isAfter(tender.getSubmissionDeadline())) {
            throw new BadRequestException("Submission deadline (" + tender.getSubmissionDeadline() + ") has passed.");
        }
        if (!req.declarationAccepted()) {
            throw new BadRequestException("Mandatory integrity and accuracy declaration must be accepted before final submission.");
        }

        BidFinancialProposal fin = financialProposalRepository.findByBidId(bid.getId())
            .orElseThrow(() -> new BadRequestException("Financial proposal must be completed before submission."));
        if (fin.getTotalAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Financial proposal total amount must be greater than zero.");
        }

        List<TenderBoqItem> mandatoryBoqs = tenderBoqItemRepository.findByTenderIdOrderBySortOrderAscItemNumberAsc(tender.getId())
            .stream().filter(TenderBoqItem::isMandatory).toList();
        List<BidBoqItem> bidBoqs = bidBoqItemRepository.findByBidId(bid.getId());
        for (TenderBoqItem reqItem : mandatoryBoqs) {
            boolean covered = bidBoqs.stream().anyMatch(bb -> bb.getTenderBoqItem().getId().equals(reqItem.getId()));
            if (!covered) {
                throw new BadRequestException("Mandatory BOQ item " + reqItem.getItemNumber() + " (" + reqItem.getDescription() + ") must be quoted before submission.");
            }
        }

        bid.setDeclarationAccepted(true);
        bid.setTenderVersionAcknowledged(req.acknowledgedTenderVersion() != null ? req.acknowledgedTenderVersion() : tender.getPublishedVersion());
        bid.setSubmittedAt(Instant.now());
        bid.setStatus(BidStatus.SUBMITTED);

        BidTechnicalProposal tech = technicalProposalRepository.findByBidId(bid.getId()).orElse(null);
        List<BidResourceCommitment> commitments = resourceCommitmentRepository.findByBidId(bid.getId());

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("bidNumber", bid.getBidNumber());
        snapshot.put("tenderNumber", tender.getTenderNumber());
        snapshot.put("tenderVersion", tender.getPublishedVersion());
        snapshot.put("contractorId", bid.getContractor().getId());
        snapshot.put("submissionVersion", bid.getSubmissionVersion());
        snapshot.put("submittedAt", bid.getSubmittedAt());
        snapshot.put("proposedDurationDays", tech != null ? tech.getProposedDurationDays() : null);
        snapshot.put("resourceCount", commitments.size());
        snapshot.put("financialSnapshotHash", fin.getFinancialSnapshotHash());
        snapshot.put("boqLineCount", bidBoqs.size());
        snapshot.put("totalAmount", fin.getTotalAmount().toPlainString());

        String snapshotJson = auditService.serializeCanonical(snapshot);
        String snapshotHash = auditService.sha256Hex(snapshotJson);
        bid.setSnapshotJson(snapshotJson);
        bid.setSnapshotHash(snapshotHash);
        bid.setSnapshotReference(bid.getBidNumber() + "-V" + bid.getSubmissionVersion());

        ContractorBid saved = bidRepository.save(bid);
        validationService.validateBidInternal(saved);

        auditService.recordTenderEvent(tender, saved.getId(), actor, "BID_SUBMITTED", Map.of(
            "bidNumber", saved.getBidNumber(),
            "snapshotHash", snapshotHash,
            "version", saved.getSubmissionVersion()
        ), "Bid " + saved.getBidNumber() + " submitted with immutable hash " + snapshotHash.substring(0, 12));

        notificationService.notifyRoles(
            List.of(UserRole.PLATFORM_ADMIN, UserRole.PROJECT_MANAGER),
            "SMARTBID_BID_SUBMITTED",
            "Bid " + saved.getBidNumber() + " submitted on " + tender.getTenderNumber() + " by " + saved.getContractor().getCompanyName(),
            "BID",
            saved.getId()
        );

        return getBidDetail(saved.getId(), actor);
    }

    @Transactional
    public ContractorBidDto withdrawBid(String bidId, WithdrawBidRequest req, User actor) {
        ContractorBid bid = findBid(bidId);
        assertCanModifyBid(bid, actor);
        Tender tender = bid.getTender();

        if (tender.getSubmissionDeadline() != null && Instant.now().isAfter(tender.getSubmissionDeadline())) {
            throw new BadRequestException("Cannot withdraw bid after submission deadline");
        }
        if (bid.getStatus() == BidStatus.AWARDED || bid.getStatus() == BidStatus.WITHDRAWN) {
            throw new BadRequestException("Bid cannot be withdrawn in state " + bid.getStatus());
        }

        bid.setStatus(BidStatus.WITHDRAWN);
        bid.setWithdrawnReason(req.reason().trim());
        bid.setWithdrawnAt(Instant.now());
        ContractorBid saved = bidRepository.save(bid);

        auditService.recordTenderEvent(tender, saved.getId(), actor, "BID_WITHDRAWN", Map.of(
            "bidNumber", saved.getBidNumber(),
            "reason", req.reason()
        ), "Withdrew bid " + saved.getBidNumber());

        return getBidDetail(saved.getId(), actor);
    }

    @Transactional
    public BidDocumentDto uploadBidDocument(String bidId, EnvelopeType envelopeType, String documentType, MultipartFile file, User actor) {
        ContractorBid bid = findBid(bidId);
        assertCanModifyBid(bid, actor);
        if (bid.getStatus() != BidStatus.DRAFT && bid.getStatus() != BidStatus.CLARIFICATION_REQUIRED) {
            throw new BadRequestException("Cannot upload additional documents to a locked submitted bid");
        }
        SmartBidDocumentStorageService.StoredDocResult stored = documentStorageService.storeDocument(file, "bid-" + bid.getId());
        BidDocument doc = new BidDocument();
        doc.setBid(bid);
        doc.setEnvelopeType(envelopeType != null ? envelopeType : EnvelopeType.TECHNICAL);
        doc.setDocumentType(documentType != null && !documentType.isBlank() ? documentType : "PROPOSAL_ATTACHMENT");
        doc.setFileName(stored.fileName());
        doc.setContentType(stored.contentType());
        doc.setFileSizeBytes(stored.sizeBytes());
        doc.setFileReference(stored.storageKey());
        doc.setFileHash(stored.sha256Hash());
        doc.setUploadedBy(actor);

        BidDocument saved = bidDocumentRepository.save(doc);
        auditService.recordTenderEvent(bid.getTender(), bid.getId(), actor, "BID_DOCUMENT_UPLOADED", Map.of(
            "bidNumber", bid.getBidNumber(),
            "envelope", saved.getEnvelopeType().name(),
            "fileHash", saved.getFileHash()
        ), "Uploaded " + saved.getEnvelopeType() + " document " + saved.getFileName());

        return toDocDto(saved);
    }

    @Transactional(readOnly = true)
    public SmartBidTenderService.DocumentDownload loadBidDocument(String bidId, String docId, User actor) {
        ContractorBid bid = findBid(bidId);
        assertCanReadBid(bid, actor);
        BidDocument doc = bidDocumentRepository.findById(docId)
            .orElseThrow(() -> new ResourceNotFoundException("Bid document not found"));
        if (!doc.getBid().getId().equals(bidId)) {
            throw new ForbiddenException("Document does not belong to requested bid");
        }
        if (doc.getEnvelopeType() == EnvelopeType.FINANCIAL && !canAccessFinancialEnvelope(bid, actor)) {
            throw new ForbiddenException("Financial envelope is sealed until authorized Financial Opening");
        }
        return new SmartBidTenderService.DocumentDownload(doc.getFileName(), doc.getContentType(), documentStorageService.loadAsResource(doc.getFileReference()));
    }

    @Transactional(readOnly = true)
    public ContractorBidDto getBidDetail(String bidId, User actor) {
        ContractorBid bid = findBid(bidId);
        assertCanReadBid(bid, actor);
        return toBidDto(bid, actor);
    }

    @Transactional(readOnly = true)
    public List<ContractorBidDto> listBidsForTender(String tenderId, User actor) {
        Tender tender = tenderRepository.findById(tenderId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + tenderId));
        if (actor.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(actor.getId()).orElse(null);
            if (callerVendor == null) return List.of();
            return bidRepository.findByTenderIdAndContractorId(tenderId, callerVendor.getId())
                .map(b -> List.of(toBidDto(b, actor)))
                .orElse(List.of());
        }
        List<ContractorBid> bids = bidRepository.findByTenderIdOrderByCreatedAtDesc(tender.getId());
        return bids.stream()
            .filter(b -> b.getStatus() != BidStatus.DRAFT)
            .map(b -> toBidDto(b, actor))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<ContractorBidDto> listMyBids(User actor) {
        Vendor callerVendor = vendorRepository.findByUserId(actor.getId()).orElse(null);
        if (callerVendor == null) {
            if (actor.getRole() == UserRole.PLATFORM_ADMIN) {
                return bidRepository.findAll().stream().map(b -> toBidDto(b, actor)).toList();
            }
            return List.of();
        }
        return bidRepository.findByContractorIdOrderByUpdatedAtDesc(callerVendor.getId()).stream()
            .map(b -> toBidDto(b, actor))
            .toList();
    }

    @Transactional(readOnly = true)
    public byte[] generateAcknowledgementPdf(String bidId, User actor) {
        ContractorBid bid = findBid(bidId);
        assertCanReadBid(bid, actor);
        Tender t = bid.getTender();
        List<String> lines = new ArrayList<>();
        lines.add("InfraPulse SmartBid — Official Bid Submission Acknowledgement");
        lines.add("Bid Number: " + bid.getBidNumber() + " (Version " + bid.getSubmissionVersion() + ")");
        lines.add("Tender Number: " + t.getTenderNumber() + " — " + t.getTitle());
        lines.add("Contractor: " + bid.getContractor().getCompanyName() + " (" + bid.getContractor().getVendorCode() + ")");
        lines.add("Status: " + bid.getStatus().name());
        lines.add("Submitted At (UTC): " + (bid.getSubmittedAt() != null ? bid.getSubmittedAt().toString() : "DRAFT"));
        lines.add("Immutable Snapshot Ref: " + (bid.getSnapshotReference() != null ? bid.getSnapshotReference() : "Pending submission"));
        lines.add("Snapshot SHA-256 Hash: " + (bid.getSnapshotHash() != null ? bid.getSnapshotHash() : "Pending submission"));
        if (canAccessFinancialEnvelope(bid, actor)) {
            financialProposalRepository.findByBidId(bid.getId()).ifPresent(fin -> {
                lines.add("Quoted Total Amount: " + fin.getCurrency() + " " + fin.getTotalAmount().toPlainString());
                lines.add("Financial Snapshot Hash: " + fin.getFinancialSnapshotHash());
            });
        } else {
            lines.add("Financial Proposal: Sealed under Two-Envelope Procurement Confidentiality");
        }
        lines.add("Notice: Generated from verified database submission record.");
        return pdfGenerator.generateSummaryPdf("SmartBid Submission Acknowledgement", lines);
    }

    public boolean canAccessFinancialEnvelope(ContractorBid bid, User actor) {
        if (actor == null || actor.getRole() == null) return false;
        if (actor.getRole() == UserRole.FIELD_ENGINEER) {
            return false;
        }
        if (actor.getRole() == UserRole.VENDOR) {
            return isBidOwner(bid, actor);
        }
        if (!bid.getTender().isFinancialEnvelopeOpened()) {
            return false;
        }
        return EnumSet.of(UserRole.PLATFORM_ADMIN, UserRole.FINANCE_OFFICER, UserRole.PROJECT_MANAGER).contains(actor.getRole());
    }

    public void assertCanReadBid(ContractorBid bid, User actor) {
        if (actor.getRole() == UserRole.VENDOR && !isBidOwner(bid, actor)) {
            throw new ForbiddenException("Contractors may only access their own bid submissions.");
        }
    }

    public void assertCanModifyBid(ContractorBid bid, User actor) {
        if (actor.getRole() == UserRole.PLATFORM_ADMIN) return;
        if (actor.getRole() != UserRole.VENDOR || !isBidOwner(bid, actor)) {
            throw new ForbiddenException("Only the owning contractor may modify or withdraw this bid.");
        }
    }

    private boolean isBidOwner(ContractorBid bid, User actor) {
        return vendorRepository.findByUserId(actor.getId())
            .map(v -> v.getId().equals(bid.getContractor().getId()))
            .orElse(false);
    }

    private Vendor resolveAuthorizedContractor(User actor, String requestedContractorId) {
        if (actor.getRole() == UserRole.VENDOR) {
            return vendorRepository.findByUserId(actor.getId())
                .orElseThrow(() -> new ForbiddenException("No registered Vendor profile is linked to your account."));
        }
        if (actor.getRole() == UserRole.PLATFORM_ADMIN && requestedContractorId != null && !requestedContractorId.isBlank()) {
            return vendorRepository.findById(requestedContractorId)
                .orElseThrow(() -> new ResourceNotFoundException("Contractor not found: " + requestedContractorId));
        }
        throw new ForbiddenException("Only registered Vendors (or Platform Admin with explicit contractorId) can create bid drafts.");
    }

    private ContractorBid createEmptyBid(Tender tender, Vendor contractor, User actor) {
        long seq = bidRepository.getNextBidSequence();
        ContractorBid b = new ContractorBid();
        b.setBidNumber(String.format("BID-%d-%06d", Year.now().getValue(), seq));
        b.setTender(tender);
        b.setContractor(contractor);
        b.setSubmittedByUser(actor);
        b.setStatus(BidStatus.DRAFT);
        b.setDemo(tender.isDemo());
        return b;
    }

    private void saveTechnicalProposal(ContractorBid bid, TechnicalProposalRequest req) {
        if (req == null) return;
        BidTechnicalProposal tech = technicalProposalRepository.findByBidId(bid.getId()).orElseGet(() -> {
            BidTechnicalProposal t = new BidTechnicalProposal();
            t.setBid(bid);
            return t;
        });
        tech.setRepresentativeName(req.representativeName());
        tech.setRepresentativeContact(req.representativeContact());
        tech.setMethodology(req.methodology());
        tech.setWorkBreakdown(req.workBreakdown());
        tech.setExecutionPlan(req.executionPlan());
        tech.setQualityPlan(req.qualityPlan());
        tech.setSafetyPlan(req.safetyPlan());
        tech.setEnvironmentalPlan(req.environmentalPlan());
        tech.setRelevantExperienceYears(req.relevantExperienceYears() != null ? req.relevantExperienceYears() : 0);
        tech.setSimilarProjectsCount(req.similarProjectsCount() != null ? req.similarProjectsCount() : 0);
        tech.setSimilarProjectsSummary(req.similarProjectsSummary());
        tech.setCertificationsSummary(req.certificationsSummary());
        tech.setProposedDurationDays(req.proposedDurationDays());
        tech.setProposedStartDate(req.proposedStartDate());
        tech.setProposedEndDate(req.proposedEndDate());
        tech.setMilestonesJson(req.milestonesJson());
        tech.setPhasesJson(req.phasesJson());
        technicalProposalRepository.save(tech);
    }

    private void saveResourceCommitments(ContractorBid bid, List<ResourceCommitmentRequest> requests, Vendor contractor) {
        if (requests == null) return;
        resourceCommitmentRepository.deleteByBidId(bid.getId());
        for (ResourceCommitmentRequest r : requests) {
            BidResourceCommitment c = new BidResourceCommitment();
            c.setBid(bid);
            c.setResourceCategory(r.resourceCategory().trim().toUpperCase());
            c.setResourceType(r.resourceType().trim());
            c.setResourceReference(r.resourceReference());
            if (r.equipmentAssetId() != null && !r.equipmentAssetId().isBlank()) {
                VendorEquipmentAsset eq = equipmentAssetRepository.findById(r.equipmentAssetId())
                    .orElseThrow(() -> new ResourceNotFoundException("Equipment asset not found: " + r.equipmentAssetId()));
                if (!eq.getVendor().getId().equals(contractor.getId())) {
                    throw new ForbiddenException("Cannot pledge equipment asset belonging to another contractor");
                }
                c.setEquipmentAsset(eq);
                c.setVerificationStatus(eq.isOwnershipVerified() ? "VERIFIED" : "UNVERIFIED");
                if (c.getResourceReference() == null || c.getResourceReference().isBlank()) {
                    c.setResourceReference(eq.getEquipmentCode());
                }
            }
            c.setProposedQuantity(r.proposedQuantity().setScale(3, RoundingMode.HALF_UP));
            c.setUnit(r.unit());
            c.setDeploymentStart(r.deploymentStart());
            c.setDeploymentEnd(r.deploymentEnd());
            c.setOwnershipOrAvailabilityNote(r.ownershipOrAvailabilityNote());
            resourceCommitmentRepository.save(c);
        }
    }

    private void saveFinancialProposal(ContractorBid bid, Tender tender, FinancialProposalRequest req) {
        if (req == null) return;
        bidBoqItemRepository.deleteByBidId(bid.getId());

        BigDecimal boqSubtotal = BigDecimal.ZERO;
        if (req.boqItems() != null) {
            for (BidBoqItemRequest itemReq : req.boqItems()) {
                TenderBoqItem tenderBoq = tenderBoqItemRepository.findById(itemReq.tenderBoqItemId())
                    .orElseThrow(() -> new ResourceNotFoundException("Tender BOQ item not found: " + itemReq.tenderBoqItemId()));
                if (!tenderBoq.getTender().getId().equals(tender.getId())) {
                    throw new BadRequestException("BOQ item does not belong to tender " + tender.getTenderNumber());
                }
                BigDecimal unitPrice = itemReq.quotedUnitPrice().setScale(2, RoundingMode.HALF_UP);
                BigDecimal qty = (itemReq.quotedQuantity() != null ? itemReq.quotedQuantity() : tenderBoq.getRequiredQuantity())
                    .setScale(3, RoundingMode.HALF_UP);
                BigDecimal lineTotal = unitPrice.multiply(qty).setScale(2, RoundingMode.HALF_UP);
                boqSubtotal = boqSubtotal.add(lineTotal);

                BidBoqItem bbi = new BidBoqItem();
                bbi.setBid(bid);
                bbi.setTenderBoqItem(tenderBoq);
                bbi.setQuotedUnitPrice(unitPrice);
                bbi.setQuotedQuantity(qty);
                bbi.setQuotedTotal(lineTotal);
                bbi.setNotes(itemReq.notes());
                bidBoqItemRepository.save(bbi);
            }
        }

        BigDecimal labour = safeMoney(req.labourCost());
        BigDecimal material = safeMoney(req.materialCost());
        BigDecimal equipment = safeMoney(req.equipmentCost());
        BigDecimal transport = safeMoney(req.transportationCost());
        BigDecimal other = safeMoney(req.otherPermittedCosts());
        BigDecimal contingency = safeMoney(req.contingencyAmount());
        BigDecimal taxPct = req.taxPercentage() != null ? req.taxPercentage().setScale(2, RoundingMode.HALF_UP) : new BigDecimal("18.00");

        BigDecimal base = boqSubtotal.compareTo(BigDecimal.ZERO) > 0
            ? boqSubtotal
            : labour.add(material).add(equipment).add(transport);
        BigDecimal taxableBase = base.add(other).add(contingency).setScale(2, RoundingMode.HALF_UP);
        BigDecimal taxAmount = taxableBase.multiply(taxPct).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal totalAmount = taxableBase.add(taxAmount).setScale(2, RoundingMode.HALF_UP);

        BidFinancialProposal fin = financialProposalRepository.findByBidId(bid.getId()).orElseGet(() -> {
            BidFinancialProposal f = new BidFinancialProposal();
            f.setBid(bid);
            return f;
        });
        fin.setBoqSubtotal(boqSubtotal.setScale(2, RoundingMode.HALF_UP));
        fin.setLabourCost(labour);
        fin.setMaterialCost(material);
        fin.setEquipmentCost(equipment);
        fin.setTransportationCost(transport);
        fin.setOtherPermittedCosts(other);
        fin.setContingencyAmount(contingency);
        fin.setTaxPercentage(taxPct);
        fin.setTaxAmount(taxAmount);
        fin.setTotalAmount(totalAmount);
        fin.setCurrency(req.currency() != null && !req.currency().isBlank() ? req.currency() : tender.getCurrency());
        fin.setFinancialDeclarations(req.financialDeclarations());
        fin.setFinancialSnapshotHash(auditService.sha256Hex(
            bid.getId() + "|" + fin.getBoqSubtotal().toPlainString() + "|" + fin.getTaxAmount().toPlainString() + "|" + fin.getTotalAmount().toPlainString()
        ));
        financialProposalRepository.save(fin);
    }

    public ContractorBidDto toBidDto(ContractorBid bid, User actor) {
        boolean financialVisible = canAccessFinancialEnvelope(bid, actor);
        String restrictionReason = null;
        if (!financialVisible) {
            if (actor != null && actor.getRole() == UserRole.FIELD_ENGINEER) {
                restrictionReason = "Confidential Financial Envelope restricted from Field Engineer role.";
            } else {
                restrictionReason = "Financial Envelope is sealed under two-envelope procurement rules until authorized Financial Opening.";
            }
        }

        TechnicalProposalDto techDto = technicalProposalRepository.findByBidId(bid.getId())
            .map(t -> new TechnicalProposalDto(
                t.getRepresentativeName(), t.getRepresentativeContact(), t.getMethodology(), t.getWorkBreakdown(),
                t.getExecutionPlan(), t.getQualityPlan(), t.getSafetyPlan(), t.getEnvironmentalPlan(),
                t.getRelevantExperienceYears(), t.getSimilarProjectsCount(), t.getSimilarProjectsSummary(),
                t.getCertificationsSummary(), t.getProposedDurationDays(), t.getProposedStartDate(),
                t.getProposedEndDate(), t.getMilestonesJson(), t.getPhasesJson()
            )).orElse(null);

        FinancialProposalDto finDto = null;
        if (financialVisible) {
            finDto = financialProposalRepository.findByBidId(bid.getId()).map(f -> {
                List<BidBoqItemDto> itemDtos = bidBoqItemRepository.findByBidId(bid.getId()).stream().map(bi -> {
                    TenderBoqItem tbi = bi.getTenderBoqItem();
                    BigDecimal variance = null;
                    if (tbi.getEstimatedUnitPrice() != null && tbi.getEstimatedUnitPrice().compareTo(BigDecimal.ZERO) > 0) {
                        variance = bi.getQuotedUnitPrice().subtract(tbi.getEstimatedUnitPrice())
                            .multiply(new BigDecimal("100"))
                            .divide(tbi.getEstimatedUnitPrice(), 2, RoundingMode.HALF_UP);
                    }
                    return new BidBoqItemDto(
                        bi.getId(), tbi.getId(), tbi.getItemNumber(), tbi.getDescription(), tbi.getUnit(),
                        tbi.getRequiredQuantity(), tbi.getEstimatedUnitPrice(), bi.getQuotedUnitPrice(),
                        bi.getQuotedQuantity(), bi.getQuotedTotal(), variance, bi.getNotes()
                    );
                }).toList();
                return new FinancialProposalDto(
                    f.getBoqSubtotal(), f.getLabourCost(), f.getMaterialCost(), f.getEquipmentCost(),
                    f.getTransportationCost(), f.getOtherPermittedCosts(), f.getContingencyAmount(),
                    f.getTaxPercentage(), f.getTaxAmount(), f.getTotalAmount(), f.getCurrency(),
                    f.getFinancialDeclarations(), f.getFinancialSnapshotHash(), itemDtos
                );
            }).orElse(null);
        }

        List<ResourceCommitmentDto> resDtos = resourceCommitmentRepository.findByBidId(bid.getId()).stream().map(r ->
            new ResourceCommitmentDto(
                r.getId(), r.getResourceCategory(), r.getResourceType(), r.getResourceReference(),
                r.getEquipmentAsset() != null ? r.getEquipmentAsset().getId() : null,
                r.getEquipmentAsset() != null ? r.getEquipmentAsset().getEquipmentCode() : null,
                r.getProposedQuantity(), r.getUnit(), r.getDeploymentStart(), r.getDeploymentEnd(),
                r.getVerificationStatus(), r.getOwnershipOrAvailabilityNote()
            )
        ).toList();

        List<BidDocumentDto> docDtos = bidDocumentRepository.findByBidIdOrderByCreatedAtDesc(bid.getId()).stream()
            .filter(d -> d.getEnvelopeType() != EnvelopeType.FINANCIAL || financialVisible)
            .map(this::toDocDto)
            .toList();

        List<BidValidationResultDto> validations = validationService.getValidationResults(bid.getId());

        return new ContractorBidDto(
            bid.getId(),
            bid.getBidNumber(),
            bid.getTender().getId(),
            bid.getTender().getTenderNumber(),
            bid.getTender().getTitle(),
            bid.getContractor().getId(),
            bid.getContractor().getCompanyName(),
            bid.getContractor().getVendorCode(),
            bid.getStatus(),
            bid.getSubmissionVersion(),
            bid.getTenderVersionAcknowledged(),
            bid.isDeclarationAccepted(),
            financialVisible,
            restrictionReason,
            bid.getSubmittedAt(),
            bid.getWithdrawnReason(),
            bid.getWithdrawnAt(),
            bid.getSnapshotReference(),
            bid.getSnapshotHash(),
            bid.getWeightedTotalScore(),
            bid.getTechnicalTotalScore(),
            financialVisible ? bid.getFinancialScore() : null,
            bid.isDemo(),
            techDto,
            finDto,
            resDtos,
            docDtos,
            validations
        );
    }

    public ContractorBid findBid(String bidId) {
        return bidRepository.findById(bidId)
            .orElseThrow(() -> new ResourceNotFoundException("Bid not found: " + bidId));
    }

    private BidDocumentDto toDocDto(BidDocument d) {
        return new BidDocumentDto(
            d.getId(), d.getEnvelopeType(), d.getDocumentType(), d.getFileName(),
            d.getContentType(), d.getFileSizeBytes(), d.getFileHash(), d.getCreatedAt()
        );
    }

    private BigDecimal safeMoney(BigDecimal val) {
        return val != null ? val.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
    }
}
