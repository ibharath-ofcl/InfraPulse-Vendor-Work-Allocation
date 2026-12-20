package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.smartbid.dto.SmartBidIntelligenceDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.AssignmentStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerProjectAssignmentRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
public class SmartBidResourceRealityService {

    private static final EnumSet<BidStatus> ACTIVE_COMPETING_BID_STATUSES = EnumSet.of(
        BidStatus.SUBMITTED,
        BidStatus.UNDER_TECHNICAL_EVALUATION,
        BidStatus.TECHNICALLY_QUALIFIED,
        BidStatus.FINANCIAL_EVALUATION,
        BidStatus.SHORTLISTED,
        BidStatus.AWARDED
    );

    private final ContractorBidRepository bidRepository;
    private final BidTechnicalProposalRepository technicalProposalRepository;
    private final BidResourceCommitmentRepository commitmentRepository;
    private final BidResourceConflictRepository conflictRepository;
    private final TenderResourceRequirementRepository requirementRepository;
    private final VendorEquipmentAssetRepository equipmentAssetRepository;
    private final VendorRepository vendorRepository;
    private final WorkerVendorAssociationRepository workerVendorAssociationRepository;
    private final WorkerProjectAssignmentRepository workerProjectAssignmentRepository;

    public SmartBidResourceRealityService(
        ContractorBidRepository bidRepository,
        BidTechnicalProposalRepository technicalProposalRepository,
        BidResourceCommitmentRepository commitmentRepository,
        BidResourceConflictRepository conflictRepository,
        TenderResourceRequirementRepository requirementRepository,
        VendorEquipmentAssetRepository equipmentAssetRepository,
        VendorRepository vendorRepository,
        WorkerVendorAssociationRepository workerVendorAssociationRepository,
        WorkerProjectAssignmentRepository workerProjectAssignmentRepository
    ) {
        this.bidRepository = bidRepository;
        this.technicalProposalRepository = technicalProposalRepository;
        this.commitmentRepository = commitmentRepository;
        this.conflictRepository = conflictRepository;
        this.requirementRepository = requirementRepository;
        this.equipmentAssetRepository = equipmentAssetRepository;
        this.vendorRepository = vendorRepository;
        this.workerVendorAssociationRepository = workerVendorAssociationRepository;
        this.workerProjectAssignmentRepository = workerProjectAssignmentRepository;
    }

    @Transactional
    public ResourceRealityReportDto analyzeBidResources(String bidId) {
        return analyzeBidResources(bidId, null);
    }

    @Transactional
    public ResourceRealityReportDto analyzeBidResources(String bidId, User actor) {
        return analyzeBidResourcesInternal(bidId, actor, true);
    }

    @Transactional(readOnly = true)
    public ResourceRealityReportDto analyzeBidResourcesReadOnly(String bidId) {
        return analyzeBidResourcesInternal(bidId, null, false);
    }

    private ResourceRealityReportDto analyzeBidResourcesInternal(String bidId, User actor, boolean persist) {
        ContractorBid bid = bidRepository.findById(bidId)
            .orElseThrow(() -> new ResourceNotFoundException("Bid not found: " + bidId));
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(actor.getId())
                .orElseThrow(() -> new ForbiddenException("No vendor linked to caller"));
            if (!bid.getContractor().getId().equals(callerVendor.getId())) {
                throw new ForbiddenException("Contractors may only run resource analysis on their own bids");
            }
        }

        Tender tender = bid.getTender();
        Vendor contractor = bid.getContractor();
        BidTechnicalProposal tech = technicalProposalRepository.findByBidId(bid.getId()).orElse(null);

        LocalDate windowStart = (tech != null && tech.getProposedStartDate() != null)
            ? tech.getProposedStartDate()
            : (tender.getProjectStartDate() != null ? tender.getProjectStartDate() : LocalDate.now());
        LocalDate windowEnd = (tech != null && tech.getProposedEndDate() != null)
            ? tech.getProposedEndDate()
            : windowStart.plusDays(tech != null ? tech.getProposedDurationDays() : tender.getExpectedDurationDays());

        if (persist) {
            conflictRepository.deleteByBidId(bid.getId());
        }
        List<BidResourceConflict> detectedConflicts = new ArrayList<>();

        // 1. Live WorkerTrust aggregate pool verification (ZERO PII/biometric exposure)
        List<Worker> approvedWorkers = workerVendorAssociationRepository.findByVendorId(contractor.getId()).stream()
            .filter(a -> "ACTIVE".equalsIgnoreCase(a.getAssociationStatus()))
            .map(WorkerVendorAssociation::getWorker)
            .filter(w -> !w.isArchived() && EnumSet.of(WorkerStatus.APPROVED, WorkerStatus.ASSIGNED, WorkerStatus.ACTIVE_ON_SITE).contains(w.getCurrentStatus()))
            .toList();

        List<WorkerProjectAssignment> activeWorkerAssignments = workerProjectAssignmentRepository.findByVendorId(contractor.getId()).stream()
            .filter(wpa -> wpa.getAssignmentStatus() == AssignmentStatus.ACTIVE)
            .filter(wpa -> datesOverlap(windowStart, windowEnd, wpa.getStartDate(), wpa.getEndDate()))
            .toList();

        Set<String> overlappingWorkerIds = new HashSet<>();
        for (WorkerProjectAssignment wpa : activeWorkerAssignments) {
            if (tender.getProject() == null || !wpa.getProject().getId().equals(tender.getProject().getId())) {
                overlappingWorkerIds.add(wpa.getWorker().getId());
            }
        }
        int verifiedCount = approvedWorkers.size();
        int overlapWorkerCount = overlappingWorkerIds.size();
        int availableWorkerCount = Math.max(0, verifiedCount - overlapWorkerCount);

        // 2. Equipment asset availability & overlap across projects + competing active bids
        List<VendorEquipmentAsset> assets = equipmentAssetRepository.findByVendorId(contractor.getId());
        List<BidResourceCommitment> commitments = commitmentRepository.findByBidId(bid.getId());
        List<ContractorBid> otherActiveBids = bidRepository.findOtherActiveBidsByContractor(
            contractor.getId(), bid.getId(), ACTIVE_COMPETING_BID_STATUSES
        );

        int verifiedEquipmentCount = (int) assets.stream().filter(VendorEquipmentAsset::isOwnershipVerified).count();

        for (BidResourceCommitment commitment : commitments) {
            LocalDate cStart = commitment.getDeploymentStart() != null ? commitment.getDeploymentStart() : windowStart;
            LocalDate cEnd = commitment.getDeploymentEnd() != null ? commitment.getDeploymentEnd() : windowEnd;

            VendorEquipmentAsset matchedAsset = commitment.getEquipmentAsset();
            if (matchedAsset == null && commitment.getResourceReference() != null) {
                matchedAsset = equipmentAssetRepository.findByEquipmentCode(commitment.getResourceReference()).orElse(null);
            }

            if (matchedAsset != null) {
                if (persist) {
                    if (!matchedAsset.isOwnershipVerified()) {
                        commitment.setVerificationStatus("UNVERIFIED");
                    } else {
                        commitment.setVerificationStatus("VERIFIED");
                    }
                    commitmentRepository.save(commitment);
                }

                // Overlap with ongoing project commitment
                if (matchedAsset.getCurrentProject() != null
                    && matchedAsset.getAvailabilityStatus() == EquipmentAvailabilityStatus.COMMITTED
                    && datesOverlap(cStart, cEnd, matchedAsset.getCommittedFrom(), matchedAsset.getCommittedUntil())) {
                    BidResourceConflict conflict = new BidResourceConflict();
                    conflict.setBid(bid);
                    conflict.setResourceReference(matchedAsset.getEquipmentCode() + " (" + matchedAsset.getEquipmentName() + ")");
                    conflict.setResourceCategory("EQUIPMENT");
                    conflict.setConflictingProject(matchedAsset.getCurrentProject());
                    conflict.setConflictingReferenceLabel("Active Project: " + matchedAsset.getCurrentProject().getProjectCode());
                    conflict.setConflictStart(matchedAsset.getCommittedFrom() != null ? matchedAsset.getCommittedFrom() : cStart);
                    conflict.setConflictEnd(matchedAsset.getCommittedUntil() != null ? matchedAsset.getCommittedUntil() : cEnd);
                    conflict.setSeverity(ValidationSeverity.HIGH);
                    conflict.setStatus("OPEN");
                    conflict.setExplanation("Equipment " + matchedAsset.getEquipmentCode() + " is currently committed to project "
                        + matchedAsset.getCurrentProject().getProjectName() + " during proposed deployment window.");
                    detectedConflicts.add(persist ? conflictRepository.save(conflict) : conflict);
                }

                // Overlap with other active bids by the same contractor
                for (ContractorBid otherBid : otherActiveBids) {
                    List<BidResourceCommitment> otherCommitments = commitmentRepository.findByBidId(otherBid.getId());
                    for (BidResourceCommitment oc : otherCommitments) {
                        boolean sameAsset = (oc.getEquipmentAsset() != null && oc.getEquipmentAsset().getId().equals(matchedAsset.getId()))
                            || (oc.getResourceReference() != null && oc.getResourceReference().equalsIgnoreCase(matchedAsset.getEquipmentCode()));
                        if (sameAsset) {
                            LocalDate oStart = oc.getDeploymentStart() != null ? oc.getDeploymentStart() : windowStart;
                            LocalDate oEnd = oc.getDeploymentEnd() != null ? oc.getDeploymentEnd() : windowEnd;
                            if (datesOverlap(cStart, cEnd, oStart, oEnd)) {
                                BidResourceConflict conflict = new BidResourceConflict();
                                conflict.setBid(bid);
                                conflict.setResourceReference(matchedAsset.getEquipmentCode());
                                conflict.setResourceCategory("EQUIPMENT");
                                conflict.setConflictingBid(otherBid);
                                conflict.setConflictingReferenceLabel("Competing Bid: " + otherBid.getBidNumber() + " (" + otherBid.getTender().getTenderNumber() + ")");
                                conflict.setConflictStart(oStart);
                                conflict.setConflictEnd(oEnd);
                                conflict.setSeverity(ValidationSeverity.HIGH);
                                conflict.setStatus("OPEN");
                                conflict.setExplanation("Equipment " + matchedAsset.getEquipmentCode() + " is simultaneously pledged on "
                                    + otherBid.getBidNumber() + " (" + otherBid.getTender().getTitle() + ") for overlapping dates.");
                                detectedConflicts.add(persist ? conflictRepository.save(conflict) : conflict);
                            }
                        }
                    }
                }
            } else if ("EQUIPMENT".equalsIgnoreCase(commitment.getResourceCategory()) && persist) {
                commitment.setVerificationStatus("UNVERIFIED");
                commitmentRepository.save(commitment);
            }
        }

        // Check if proposed workforce exceeds available unallocated verified WorkerTrust workers
        BigDecimal proposedWorkers = commitments.stream()
            .filter(c -> "WORKFORCE".equalsIgnoreCase(c.getResourceCategory()))
            .map(BidResourceCommitment::getProposedQuantity)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (proposedWorkers.intValue() > availableWorkerCount && verifiedCount > 0 && overlapWorkerCount > 0) {
            BidResourceConflict wfConflict = new BidResourceConflict();
            wfConflict.setBid(bid);
            wfConflict.setResourceReference("WORKFORCE-POOL (" + contractor.getVendorCode() + ")");
            wfConflict.setResourceCategory("WORKFORCE");
            wfConflict.setConflictingReferenceLabel(overlapWorkerCount + " approved workers active on concurrent project(s)");
            wfConflict.setConflictStart(windowStart);
            wfConflict.setConflictEnd(windowEnd);
            wfConflict.setSeverity(ValidationSeverity.MEDIUM);
            wfConflict.setStatus("OPEN");
            wfConflict.setExplanation("Proposed " + proposedWorkers.intValue() + " workers, while only " + availableWorkerCount
                + " of " + verifiedCount + " verified WorkerTrust workers are unallocated during " + windowStart + " to " + windowEnd + ".");
            detectedConflicts.add(persist ? conflictRepository.save(wfConflict) : wfConflict);
        }

        // 3. Compare proposed resources against Tender minimums
        List<TenderResourceRequirement> reqs = requirementRepository.findByTenderId(tender.getId());
        List<ResourceAdequacyItemDto> breakdown = new ArrayList<>();
        boolean allMandatorySatisfied = true;

        for (TenderResourceRequirement req : reqs) {
            BigDecimal proposed = commitments.stream()
                .filter(c -> c.getResourceCategory().equalsIgnoreCase(req.getResourceCategory())
                    && matchesResourceType(c.getResourceType(), req.getResourceType()))
                .map(BidResourceCommitment::getProposedQuantity)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal verifiedAvailable;
            if ("WORKFORCE".equalsIgnoreCase(req.getResourceCategory())) {
                verifiedAvailable = BigDecimal.valueOf(availableWorkerCount);
            } else if ("EQUIPMENT".equalsIgnoreCase(req.getResourceCategory())) {
                long freeAssets = assets.stream()
                    .filter(a -> a.isOwnershipVerified()
                        && a.getAvailabilityStatus() == EquipmentAvailabilityStatus.AVAILABLE
                        && matchesResourceType(a.getEquipmentCategory(), req.getResourceType()))
                    .count();
                verifiedAvailable = BigDecimal.valueOf(freeAssets);
            } else {
                verifiedAvailable = commitments.stream()
                    .filter(c -> c.getResourceCategory().equalsIgnoreCase(req.getResourceCategory())
                        && matchesResourceType(c.getResourceType(), req.getResourceType())
                        && "VERIFIED".equalsIgnoreCase(c.getVerificationStatus()))
                    .map(BidResourceCommitment::getProposedQuantity)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            }

            boolean satisfied = proposed.compareTo(req.getMinimumQuantity()) >= 0;
            if (!satisfied && req.isMandatory()) {
                allMandatorySatisfied = false;
            }

            String itemStatus;
            if (!satisfied) {
                itemStatus = "NOT_SATISFIED";
            } else if (("WORKFORCE".equalsIgnoreCase(req.getResourceCategory()) || "EQUIPMENT".equalsIgnoreCase(req.getResourceCategory()))
                && verifiedAvailable.compareTo(req.getMinimumQuantity()) < 0) {
                itemStatus = "SATISFIED_REQUIRES_MOBILIZATION_PROOF";
            } else {
                itemStatus = "SATISFIED";
            }

            breakdown.add(new ResourceAdequacyItemDto(
                req.getResourceCategory(),
                req.getResourceType(),
                req.getMinimumQuantity(),
                proposed,
                verifiedAvailable,
                req.getUnit(),
                itemStatus,
                satisfied
                    ? req.getResourceType() + " meets bid quantity (" + proposed + " vs min " + req.getMinimumQuantity() + "); verified free pool: " + verifiedAvailable + "."
                    : req.getResourceType() + ": NOT SATISFIED — proposed " + proposed + " vs required minimum " + req.getMinimumQuantity() + "."
            ));
        }

        String overallStatus;
        if (!allMandatorySatisfied) {
            overallStatus = "SHORTAGE_DETECTED";
        } else if (!detectedConflicts.isEmpty()) {
            overallStatus = "CONFLICT_DETECTED";
        } else {
            overallStatus = "ADEQUATE_AND_VERIFIED";
        }

        return new ResourceRealityReportDto(
            bid.getId(),
            bid.getBidNumber(),
            contractor.getId(),
            contractor.getCompanyName(),
            overallStatus,
            allMandatorySatisfied,
            verifiedCount,
            overlapWorkerCount,
            availableWorkerCount,
            verifiedEquipmentCount,
            breakdown,
            detectedConflicts.stream().map(this::toConflictDto).toList(),
            assets.stream().map(this::toAssetDto).toList(),
            "Privacy protected: Only aggregate WorkerTrust verification & availability counts are shown; personal/biometric worker records are restricted."
        );
    }

    @Transactional(readOnly = true)
    public List<ResourceConflictDto> listTenderResourceConflicts(String tenderId) {
        return listTenderResourceConflicts(tenderId, null);
    }

    @Transactional(readOnly = true)
    public List<ResourceConflictDto> listTenderResourceConflicts(String tenderId, User actor) {
        if (actor != null && actor.getRole() == UserRole.VENDOR) {
            Optional<Vendor> callerVendor = vendorRepository.findByUserId(actor.getId());
            if (callerVendor.isEmpty()) {
                return List.of();
            }
            String vendorId = callerVendor.get().getId();
            return conflictRepository.findByBidTenderId(tenderId).stream()
                .filter(c -> c.getBid() != null && c.getBid().getContractor() != null
                    && vendorId.equals(c.getBid().getContractor().getId()))
                .map(this::toConflictDto)
                .toList();
        }
        return conflictRepository.findByBidTenderId(tenderId).stream().map(this::toConflictDto).toList();
    }

    @Transactional
    public VendorEquipmentAssetDto registerEquipmentAsset(CreateEquipmentAssetRequest req, User actor) {
        Vendor vendor;
        if (actor.getRole() == UserRole.VENDOR) {
            vendor = vendorRepository.findByUserId(actor.getId())
                .orElseThrow(() -> new ForbiddenException("No vendor linked to caller"));
        } else if (req.vendorId() != null && !req.vendorId().isBlank()) {
            vendor = vendorRepository.findById(req.vendorId())
                .orElseThrow(() -> new ResourceNotFoundException("Vendor not found: " + req.vendorId()));
        } else {
            throw new BadRequestException("vendorId is required");
        }

        VendorEquipmentAsset asset = new VendorEquipmentAsset();
        asset.setVendor(vendor);
        asset.setEquipmentCode("EQ-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        asset.setEquipmentName(req.equipmentName().trim());
        asset.setEquipmentCategory(req.equipmentCategory().trim().toUpperCase());
        asset.setRegistrationOrSerial(req.registrationOrSerial());
        asset.setOwnershipType(req.ownershipType() != null ? req.ownershipType() : EquipmentOwnershipType.OWNED);
        asset.setOwnershipVerified(Boolean.TRUE.equals(req.ownershipVerified()) && actor.getRole() != UserRole.VENDOR);
        asset.setVerificationDocumentRef(req.verificationDocumentRef());
        asset.setAvailabilityStatus(EquipmentAvailabilityStatus.AVAILABLE);

        return toAssetDto(equipmentAssetRepository.save(asset));
    }

    @Transactional(readOnly = true)
    public List<VendorEquipmentAssetDto> listVendorEquipment(String vendorId, User actor) {
        if (actor.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(actor.getId())
                .orElseThrow(() -> new ForbiddenException("No vendor linked to caller"));
            if (!callerVendor.getId().equals(vendorId)) {
                throw new ForbiddenException("Cannot inspect another contractor's equipment roster");
            }
        }
        return equipmentAssetRepository.findByVendorId(vendorId).stream().map(this::toAssetDto).toList();
    }

    private ResourceConflictDto toConflictDto(BidResourceConflict c) {
        return new ResourceConflictDto(
            c.getId(),
            c.getBid().getId(),
            c.getBid().getBidNumber(),
            c.getBid().getContractor().getCompanyName(),
            c.getResourceReference(),
            c.getResourceCategory(),
            c.getConflictingProject() != null ? c.getConflictingProject().getId() : null,
            c.getConflictingBid() != null ? c.getConflictingBid().getId() : null,
            c.getConflictingReferenceLabel(),
            c.getConflictStart(),
            c.getConflictEnd(),
            c.getSeverity(),
            c.getStatus(),
            c.getExplanation()
        );
    }

    private VendorEquipmentAssetDto toAssetDto(VendorEquipmentAsset a) {
        return new VendorEquipmentAssetDto(
            a.getId(),
            a.getVendor().getId(),
            a.getEquipmentCode(),
            a.getEquipmentName(),
            a.getEquipmentCategory(),
            a.getRegistrationOrSerial(),
            a.getOwnershipType(),
            a.isOwnershipVerified(),
            a.getVerificationDocumentRef(),
            a.getAvailabilityStatus(),
            a.getCurrentProject() != null ? a.getCurrentProject().getId() : null,
            a.getCurrentProject() != null ? a.getCurrentProject().getProjectName() : null,
            a.getCommittedFrom(),
            a.getCommittedUntil()
        );
    }

    private boolean matchesResourceType(String actual, String target) {
        if (actual == null || target == null) return false;
        String a = actual.toLowerCase().trim();
        String t = target.toLowerCase().trim();
        return a.equals(t) || a.contains(t) || t.contains(a);
    }

    private boolean datesOverlap(LocalDate s1, LocalDate e1, LocalDate s2, LocalDate e2) {
        if (s1 == null || e1 == null || s2 == null || e2 == null) return true;
        return !e1.isBefore(s2) && !e2.isBefore(s1);
    }
}
