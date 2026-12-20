package com.infrapulse.modules.smartbid.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.notifications.service.PlatformNotificationService;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.smartbid.dto.SmartBidTenderDtos.*;
import com.infrapulse.modules.smartbid.entity.*;
import com.infrapulse.modules.smartbid.enums.*;
import com.infrapulse.modules.smartbid.repository.*;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.service.WorkerNotificationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.Year;
import java.util.*;

@Service
public class SmartBidTenderService {

    private final TenderRepository tenderRepository;
    private final TenderBoqItemRepository boqItemRepository;
    private final TenderEligibilityCriterionRepository eligibilityCriterionRepository;
    private final TenderResourceRequirementRepository resourceRequirementRepository;
    private final TenderEvaluationCriterionRepository evaluationCriterionRepository;
    private final TenderDocumentRepository tenderDocumentRepository;
    private final TenderClarificationRepository clarificationRepository;
    private final TenderAddendumRepository addendumRepository;
    private final ContractorBidRepository bidRepository;
    private final ProjectRepository projectRepository;
    private final VendorRepository vendorRepository;
    private final SmartBidDocumentStorageService documentStorageService;
    private final SmartBidAuditService auditService;
    private final WorkerNotificationService notificationService;
    private final SmartBidMarketplaceService marketplaceService;
    private PlatformNotificationService platformNotificationService;

    @Autowired(required = false)
    public void setPlatformNotificationService(PlatformNotificationService platformNotificationService) {
        this.platformNotificationService = platformNotificationService;
    }

    public SmartBidTenderService(
        TenderRepository tenderRepository,
        TenderBoqItemRepository boqItemRepository,
        TenderEligibilityCriterionRepository eligibilityCriterionRepository,
        TenderResourceRequirementRepository resourceRequirementRepository,
        TenderEvaluationCriterionRepository evaluationCriterionRepository,
        TenderDocumentRepository tenderDocumentRepository,
        TenderClarificationRepository clarificationRepository,
        TenderAddendumRepository addendumRepository,
        ContractorBidRepository bidRepository,
        ProjectRepository projectRepository,
        VendorRepository vendorRepository,
        SmartBidDocumentStorageService documentStorageService,
        SmartBidAuditService auditService,
        WorkerNotificationService notificationService,
        SmartBidMarketplaceService marketplaceService
    ) {
        this.tenderRepository = tenderRepository;
        this.boqItemRepository = boqItemRepository;
        this.eligibilityCriterionRepository = eligibilityCriterionRepository;
        this.resourceRequirementRepository = resourceRequirementRepository;
        this.evaluationCriterionRepository = evaluationCriterionRepository;
        this.tenderDocumentRepository = tenderDocumentRepository;
        this.clarificationRepository = clarificationRepository;
        this.addendumRepository = addendumRepository;
        this.bidRepository = bidRepository;
        this.projectRepository = projectRepository;
        this.vendorRepository = vendorRepository;
        this.documentStorageService = documentStorageService;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.marketplaceService = marketplaceService;
    }

    @Transactional
    public TenderDetailDto createTender(CreateTenderRequest req, User actor) {
        validateEvaluationWeights(req.evaluationPolicyType(), req.evaluationCriteria());

        Tender tender = new Tender();
        long seq = tenderRepository.getNextTenderSequence();
        String prefix = Boolean.TRUE.equals(req.demo()) ? "TND-DEMO-" : "TND-";
        tender.setTenderNumber(String.format("%s%d-%06d", prefix, Year.now().getValue(), seq));
        applyTenderFields(tender, req, actor);
        tender.setStatus(TenderStatus.DRAFT);
        tender.setCreatedBy(actor);
        tender.setAuthority(actor);

        Tender saved = tenderRepository.save(tender);
        saveNestedTenderCollections(saved, req, false);

        auditService.recordTenderEvent(saved, null, actor, "TENDER_CREATED", Map.of(
            "title", saved.getTitle(),
            "estimatedBudget", saved.getEstimatedBudget().toPlainString(),
            "policy", saved.getEvaluationPolicyType().name(),
            "demo", saved.isDemo()
        ), "Created draft tender " + saved.getTenderNumber());

        return getTenderDetail(saved.getId(), actor);
    }

    @Transactional
    public TenderDetailDto updateTender(String tenderId, CreateTenderRequest req, User actor) {
        Tender tender = findEntity(tenderId);
        if (tender.getStatus() != TenderStatus.DRAFT) {
            throw new BadRequestException("Published or locked tenders cannot be modified directly. Use an authorized addendum instead.");
        }
        validateEvaluationWeights(req.evaluationPolicyType(), req.evaluationCriteria());
        applyTenderFields(tender, req, actor);
        Tender saved = tenderRepository.save(tender);

        if (req.boqItems() != null) {
            boqItemRepository.deleteByTenderId(saved.getId());
        }
        if (req.eligibilityCriteria() != null) {
            eligibilityCriterionRepository.deleteByTenderId(saved.getId());
        }
        if (req.resourceRequirements() != null) {
            resourceRequirementRepository.deleteByTenderId(saved.getId());
        }
        if (req.evaluationCriteria() != null) {
            evaluationCriterionRepository.deleteByTenderId(saved.getId());
        }
        saveNestedTenderCollections(saved, req, true);

        auditService.recordTenderEvent(saved, null, actor, "TENDER_UPDATED", Map.of(
            "title", saved.getTitle(),
            "estimatedBudget", saved.getEstimatedBudget().toPlainString()
        ), "Updated draft tender " + saved.getTenderNumber());

        return getTenderDetail(saved.getId(), actor);
    }

    @Transactional
    public List<BoqItemDto> importBoqCsv(String tenderId, MultipartFile file, User actor) {
        Tender tender = findEntity(tenderId);
        if (tender.isBoqLocked() || tender.getStatus() != TenderStatus.DRAFT) {
            throw new BadRequestException("BOQ is immutable after tender publication");
        }
        List<TenderBoqItem> imported = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            int rowIndex = 0;
            while ((line = reader.readLine()) != null) {
                String trimmed = line.trim();
                if (trimmed.isEmpty()) continue;
                rowIndex++;
                if (rowIndex == 1 && trimmed.toLowerCase().contains("description")) continue;
                String[] parts = trimmed.split(",");
                if (parts.length < 5) {
                    throw new BadRequestException("Invalid CSV row " + rowIndex + ": expected itemNumber,description,category,unit,quantity[,estimatedUnitPrice,mandatory]");
                }
                TenderBoqItem item = new TenderBoqItem();
                item.setTender(tender);
                item.setItemNumber(parts[0].trim());
                item.setDescription(parts[1].trim());
                item.setCategory(parts[2].trim());
                item.setUnit(parts[3].trim());
                BigDecimal qty = new BigDecimal(parts[4].trim()).setScale(3, RoundingMode.HALF_UP);
                if (qty.compareTo(BigDecimal.ZERO) <= 0) {
                    throw new BadRequestException("Quantity must be > 0 at row " + rowIndex);
                }
                item.setRequiredQuantity(qty);
                if (parts.length >= 6 && !parts[5].trim().isEmpty()) {
                    BigDecimal unitPrice = new BigDecimal(parts[5].trim()).setScale(2, RoundingMode.HALF_UP);
                    item.setEstimatedUnitPrice(unitPrice);
                    item.setEstimatedTotalPrice(unitPrice.multiply(qty).setScale(2, RoundingMode.HALF_UP));
                }
                item.setMandatory(parts.length < 7 || Boolean.parseBoolean(parts[6].trim()));
                item.setSortOrder(imported.size() + 1);
                imported.add(boqItemRepository.save(item));
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("Failed to parse BOQ CSV file: " + e.getMessage());
        }

        auditService.recordTenderEvent(tender, null, actor, "BOQ_IMPORTED", Map.of(
            "importedCount", imported.size()
        ), "Imported " + imported.size() + " BOQ items via CSV");

        return getBoqItems(tenderId, actor);
    }

    @Transactional(readOnly = true)
    public String exportBoqCsv(String tenderId, User actor) {
        Tender tender = findEntity(tenderId);
        boolean showEstimate = actor.getRole() != UserRole.VENDOR || tender.isBudgetPublic();
        List<TenderBoqItem> items = boqItemRepository.findByTenderIdOrderBySortOrderAscItemNumberAsc(tenderId);
        StringBuilder sb = new StringBuilder();
        sb.append("ItemNumber,Description,Category,Unit,RequiredQuantity,Mandatory");
        if (showEstimate) {
            sb.append(",EstimatedUnitPrice,EstimatedTotalPrice");
        }
        sb.append("\n");
        for (TenderBoqItem item : items) {
            sb.append(csvSafe(item.getItemNumber())).append(",")
              .append(csvSafe(item.getDescription())).append(",")
              .append(csvSafe(item.getCategory())).append(",")
              .append(csvSafe(item.getUnit())).append(",")
              .append(item.getRequiredQuantity().toPlainString()).append(",")
              .append(item.isMandatory());
            if (showEstimate) {
                BigDecimal unit = (item.isEstimateVisible() && item.getEstimatedUnitPrice() != null) ? item.getEstimatedUnitPrice() : BigDecimal.ZERO;
                BigDecimal tot = (item.isEstimateVisible() && item.getEstimatedTotalPrice() != null) ? item.getEstimatedTotalPrice() : BigDecimal.ZERO;
                sb.append(",").append(unit.toPlainString()).append(",").append(tot.toPlainString());
            }
            sb.append("\n");
        }
        return sb.toString();
    }

    @Transactional
    public TenderDetailDto publishTender(String tenderId, User actor) {
        Tender tender = findEntity(tenderId);
        if (tender.getStatus() != TenderStatus.DRAFT && tender.getStatus() != TenderStatus.SUSPENDED) {
            throw new BadRequestException("Only DRAFT or SUSPENDED tenders can be published");
        }

        List<TenderBoqItem> boqItems = boqItemRepository.findByTenderIdOrderBySortOrderAscItemNumberAsc(tenderId);
        if (boqItems.isEmpty()) {
            throw new BadRequestException("Cannot publish tender without at least one BOQ item");
        }

        List<TenderEvaluationCriterion> evalCriteria = evaluationCriterionRepository.findByTenderId(tenderId);
        if (evalCriteria.isEmpty() && tender.getEvaluationPolicyType() != EvaluationPolicyType.L1_LOWEST_COST) {
            throw new BadRequestException("Weighted evaluation policies require published evaluation criteria before publication");
        }
        validateCriterionEntitiesWeights(tender.getEvaluationPolicyType(), evalCriteria);

        int nextVersion = (tender.getPublishedVersion() != null ? tender.getPublishedVersion() : 0) + 1;
        Map<String, Object> snapshotMap = new LinkedHashMap<>();
        snapshotMap.put("tenderNumber", tender.getTenderNumber());
        snapshotMap.put("publishedVersion", nextVersion);
        snapshotMap.put("estimatedBudget", tender.getEstimatedBudget());
        snapshotMap.put("evaluationPolicy", tender.getEvaluationPolicyType().name());
        snapshotMap.put("submissionDeadline", tender.getSubmissionDeadline());
        snapshotMap.put("boqCount", boqItems.size());
        snapshotMap.put("criteriaCount", evalCriteria.size());
        String snapshotJson = auditService.serializeCanonical(snapshotMap);
        String snapshotHash = auditService.sha256Hex(snapshotJson);

        tender.setStatus(TenderStatus.OPEN_FOR_BIDDING);
        tender.setPublishedVersion(nextVersion);
        tender.setPublicationDate(Instant.now());
        tender.setPublishedBy(actor);
        tender.setBoqLocked(true);
        tender.setPublicationSnapshotJson(snapshotJson);
        tender.setPublicationSnapshotHash(snapshotHash);

        Tender saved = tenderRepository.save(tender);
        auditService.recordTenderEvent(saved, null, actor, "TENDER_PUBLISHED", Map.of(
            "publishedVersion", nextVersion,
            "snapshotHash", snapshotHash,
            "status", saved.getStatus().name()
        ), "Published tender " + saved.getTenderNumber() + " v" + nextVersion);

        notificationService.notifyRoles(
            List.of(UserRole.VENDOR, UserRole.PROJECT_MANAGER),
            "SMARTBID_TENDER_PUBLISHED",
            "Tender " + saved.getTenderNumber() + " (" + saved.getTitle() + ") is now open for bidding.",
            "TENDER",
            saved.getId()
        );
        if (platformNotificationService != null) {
            platformNotificationService.publishSafeToRoles(
                List.of(UserRole.VENDOR, UserRole.PROJECT_MANAGER, UserRole.FIELD_ENGINEER, UserRole.FINANCE_OFFICER),
                "SMARTBID",
                "INFO",
                "SMARTBID_TENDER_PUBLISHED",
                "Tender Published: " + saved.getTenderNumber(),
                saved.getTitle() + " is now open for competitive bidding.",
                "TENDER",
                saved.getId(),
                "/smartbid/tenders/" + saved.getId(),
                "tender-pub:" + saved.getId() + ":v" + nextVersion
            );
        }

        return getTenderDetail(saved.getId(), actor);
    }

    @Transactional
    public TenderDetailDto transitionStatus(String tenderId, StatusChangeRequest req, User actor) {
        Tender tender = findEntity(tenderId);
        TenderStatus current = tender.getStatus();
        TenderStatus target = req.status();
        validateStatusTransition(current, target);

        tender.setStatus(target);
        tender.setStatusReason(req.reason());
        Tender saved = tenderRepository.save(tender);

        auditService.recordTenderEvent(saved, null, actor, "TENDER_STATUS_CHANGED", Map.of(
            "from", current.name(),
            "to", target.name(),
            "reason", req.reason()
        ), "Transitioned tender " + saved.getTenderNumber() + " from " + current + " to " + target);

        return getTenderDetail(saved.getId(), actor);
    }

    @Transactional
    public TenderDocumentDto uploadTenderDocument(String tenderId, String documentType, MultipartFile file, User actor) {
        Tender tender = findEntity(tenderId);
        SmartBidDocumentStorageService.StoredDocResult stored = documentStorageService.storeDocument(file, "tender-" + tender.getId());
        TenderDocument doc = new TenderDocument();
        doc.setTender(tender);
        doc.setDocumentType(documentType != null && !documentType.isBlank() ? documentType : "SUPPORTING_DOCUMENT");
        doc.setFileName(stored.fileName());
        doc.setContentType(stored.contentType());
        doc.setFileSizeBytes(stored.sizeBytes());
        doc.setFileReference(stored.storageKey());
        doc.setFileHash(stored.sha256Hash());
        doc.setUploadedBy(actor);
        doc.setVersion(tender.getPublishedVersion() != null && tender.getPublishedVersion() > 0 ? tender.getPublishedVersion() : 1);
        TenderDocument saved = tenderDocumentRepository.save(doc);

        auditService.recordTenderEvent(tender, null, actor, "TENDER_DOCUMENT_UPLOADED", Map.of(
            "documentId", saved.getId(),
            "documentType", saved.getDocumentType(),
            "fileName", saved.getFileName(),
            "fileHash", saved.getFileHash()
        ), "Uploaded tender document " + saved.getFileName());

        return toDocDto(saved);
    }

    @Transactional(readOnly = true)
    public DocumentDownload loadTenderDocument(String tenderId, String docId) {
        return loadTenderDocument(tenderId, docId, null);
    }

    @Transactional(readOnly = true)
    public DocumentDownload loadTenderDocument(String tenderId, String docId, User actor) {
        TenderDocument doc = tenderDocumentRepository.findById(docId)
            .orElseThrow(() -> new ResourceNotFoundException("Tender document not found"));
        if (!doc.getTender().getId().equals(tenderId)) {
            throw new ForbiddenException("Document does not belong to requested tender");
        }
        if (actor != null && actor.getRole() == UserRole.VENDOR && doc.getTender().getStatus() == TenderStatus.DRAFT) {
            throw new ForbiddenException("Draft tender documents are not visible to external contractors");
        }
        return new DocumentDownload(doc.getFileName(), doc.getContentType(), documentStorageService.loadAsResource(doc.getFileReference()));
    }

    @Transactional
    public TenderAddendumDto publishAddendum(String tenderId, AddendumCreateRequest req, User actor) {
        Tender tender = findEntity(tenderId);
        if (tender.getStatus() == TenderStatus.DRAFT) {
            throw new BadRequestException("Edit draft tender directly instead of issuing an addendum");
        }
        int nextVersion = (tender.getPublishedVersion() != null ? tender.getPublishedVersion() : 1) + 1;
        tender.setPublishedVersion(nextVersion);
        if (req.updatedDeadline() != null) {
            if (req.updatedDeadline().isBefore(Instant.now())) {
                throw new BadRequestException("Updated submission deadline must be in the future");
            }
            tender.setSubmissionDeadline(req.updatedDeadline());
        }
        tenderRepository.save(tender);

        TenderAddendum addendum = new TenderAddendum();
        addendum.setTender(tender);
        addendum.setVersion(nextVersion);
        addendum.setTitle(req.title());
        addendum.setDescription(req.description());
        addendum.setUpdatedDeadline(req.updatedDeadline());
        addendum.setDocumentReference(req.documentReference());
        addendum.setRequiresAcknowledgement(req.requiresAcknowledgement() == null || req.requiresAcknowledgement());
        addendum.setPublishedBy(actor);
        TenderAddendum saved = addendumRepository.save(addendum);

        auditService.recordTenderEvent(tender, null, actor, "TENDER_ADDENDUM_PUBLISHED", Map.of(
            "addendumId", saved.getId(),
            "version", saved.getVersion(),
            "title", saved.getTitle()
        ), "Published Addendum v" + saved.getVersion() + " for " + tender.getTenderNumber());

        notificationService.notifyRoles(
            List.of(UserRole.VENDOR),
            "SMARTBID_ADDENDUM_PUBLISHED",
            "Addendum v" + saved.getVersion() + " issued on " + tender.getTenderNumber() + ": " + saved.getTitle(),
            "TENDER",
            tender.getId()
        );

        return new TenderAddendumDto(
            saved.getId(),
            saved.getVersion(),
            saved.getTitle(),
            saved.getDescription(),
            saved.getUpdatedDeadline(),
            saved.getDocumentReference(),
            saved.isRequiresAcknowledgement(),
            actor.getFullName(),
            saved.getPublishedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<TenderSummaryDto> listTenders(TenderStatus status, InfrastructureCategory category, String search, User actor) {
        List<Tender> tenders = tenderRepository.searchTenders(status, category, blankToNull(search));
        boolean isVendor = actor.getRole() == UserRole.VENDOR;
        Vendor callerVendor = isVendor ? vendorRepository.findByUserId(actor.getId()).orElse(null) : null;

        List<TenderSummaryDto> out = new ArrayList<>();
        for (Tender t : tenders) {
            if (isVendor && (t.getStatus() == TenderStatus.DRAFT || t.getStatus() == TenderStatus.CANCELLED)) {
                continue;
            }
            out.add(toSummaryDto(t, callerVendor));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public TenderDetailDto getTenderDetail(String tenderId, User actor) {
        Tender tender = findEntity(tenderId);
        boolean isVendor = actor.getRole() == UserRole.VENDOR;
        if (isVendor && tender.getStatus() == TenderStatus.DRAFT) {
            throw new ForbiddenException("Draft tenders are not visible to external contractors");
        }
        Vendor callerVendor = isVendor ? vendorRepository.findByUserId(actor.getId()).orElse(null) : null;
        EligibilityPreviewDto eligibilityPreview = callerVendor != null ? marketplaceService.computeEligibilityPreview(tender, callerVendor) : null;

        return new TenderDetailDto(
            tender.getId(),
            tender.getTenderNumber(),
            tender.getTitle(),
            tender.getProjectName(),
            tender.getDescription(),
            tender.getProject() != null ? tender.getProject().getId() : null,
            tender.getProject() != null ? tender.getProject().getProjectCode() : null,
            tender.getDepartmentName(),
            tender.getCategory(),
            tender.getLocation(),
            tender.getState(),
            tender.getDistrict(),
            tender.getPinCode(),
            tender.getWorkZoneSummary(),
            tender.getLatitude(),
            tender.getLongitude(),
            tender.getProjectGeometryReference(),
            (!isVendor || tender.isBudgetPublic()) ? tender.getEstimatedBudget() : null,
            tender.isBudgetPublic(),
            tender.getCurrency(),
            tender.getExpectedDurationDays(),
            tender.getPublicationDate(),
            tender.getBidOpeningDate(),
            tender.getSubmissionDeadline(),
            tender.getTechnicalOpeningDate(),
            tender.getFinancialOpeningDate(),
            tender.getExpectedAwardDate(),
            tender.getProjectStartDate(),
            tender.getScopeOfWork(),
            tender.getEngineeringSpecifications(),
            tender.getTechnicalRequirements(),
            tender.getQualityStandards(),
            tender.getMaterialSpecifications(),
            tender.getWorkZoneRequirements(),
            tender.getSafetyRequirements(),
            tender.getEnvironmentalRequirements(),
            tender.getInspectionRequirements(),
            tender.getCompletionConditions(),
            tender.getRequiredCertifications(),
            tender.getEvaluationPolicyType(),
            tender.getMinTechnicalQualifyingScore(),
            tender.getStatus(),
            tender.getPublishedVersion(),
            tender.isBoqLocked(),
            tender.isFinancialEnvelopeOpened(),
            tender.getFinancialOpenedAt(),
            tender.getPublicationSnapshotHash(),
            tender.isDemo(),
            tender.getStatusReason(),
            tender.getCreatedBy() != null ? tender.getCreatedBy().getFullName() : null,
            tender.getPublishedBy() != null ? tender.getPublishedBy().getFullName() : null,
            tender.getCreatedAt(),
            tender.getUpdatedAt(),
            getBoqItems(tenderId, actor),
            eligibilityCriterionRepository.findByTenderId(tenderId).stream().map(c -> new EligibilityCriterionDto(
                c.getId(), c.getCriterionName(), c.getDescription(), c.getCriterionType(), c.isMandatory(), c.getValidationRule(), c.getMinimumRequirement()
            )).toList(),
            resourceRequirementRepository.findByTenderId(tenderId).stream().map(r -> new ResourceRequirementDto(
                r.getId(), r.getResourceCategory(), r.getResourceType(), r.getMinimumQuantity(), r.getUnit(),
                r.getRequiredDeploymentStart(), r.getRequiredDeploymentEnd(), r.isMandatory(), r.getNotes()
            )).toList(),
            evaluationCriterionRepository.findByTenderId(tenderId).stream().map(ec -> new EvaluationCriterionDto(
                ec.getId(), ec.getCriterionName(), ec.getCriterionCategory(), ec.getWeight(), ec.getScoringMethod(),
                ec.getMinimumScore(), ec.isMandatory(), ec.getRequiredEvidence(), ec.getCriteriaVersion()
            )).toList(),
            tenderDocumentRepository.findByTenderIdOrderByCreatedAtDesc(tenderId).stream().map(this::toDocDto).toList(),
            marketplaceService.listClarificationsForTender(tenderId, actor),
            addendumRepository.findByTenderIdOrderByVersionDesc(tenderId).stream().map(a -> new TenderAddendumDto(
                a.getId(), a.getVersion(), a.getTitle(), a.getDescription(), a.getUpdatedDeadline(),
                a.getDocumentReference(), a.isRequiresAcknowledgement(),
                a.getPublishedBy() != null ? a.getPublishedBy().getFullName() : "Authority", a.getPublishedAt()
            )).toList(),
            eligibilityPreview
        );
    }

    @Transactional(readOnly = true)
    public List<BoqItemDto> getBoqItems(String tenderId, User actor) {
        Tender tender = findEntity(tenderId);
        boolean hideEstimateForVendor = actor.getRole() == UserRole.VENDOR && !tender.isBudgetPublic();
        return boqItemRepository.findByTenderIdOrderBySortOrderAscItemNumberAsc(tenderId).stream()
            .map(b -> new BoqItemDto(
                b.getId(),
                b.getItemNumber(),
                b.getDescription(),
                b.getCategory(),
                b.getUnit(),
                b.getRequiredQuantity(),
                b.getSpecificationReference(),
                (!hideEstimateForVendor && b.isEstimateVisible()) ? b.getEstimatedUnitPrice() : null,
                (!hideEstimateForVendor && b.isEstimateVisible()) ? b.getEstimatedTotalPrice() : null,
                b.isEstimateVisible(),
                b.isMandatory(),
                b.getSortOrder()
            )).toList();
    }

    public TenderSummaryDto toSummaryDto(Tender t, Vendor callerVendor) {
        EligibilityPreviewDto preview = callerVendor != null ? marketplaceService.computeEligibilityPreview(t, callerVendor) : null;
        List<String> reasons = new ArrayList<>();
        if (preview != null) {
            reasons.addAll(preview.disqualifyingReasons());
            reasons.addAll(preview.missingItems());
        }
        return new TenderSummaryDto(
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
            (callerVendor == null || t.isBudgetPublic()) ? t.getEstimatedBudget() : null,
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
            bidRepository.countByTenderIdAndStatusNot(t.getId(), BidStatus.WITHDRAWN),
            boqItemRepository.findByTenderIdOrderBySortOrderAscItemNumberAsc(t.getId()).size(),
            preview != null ? preview.status() : null,
            reasons,
            t.getCreatedAt()
        );
    }

    public Tender findEntity(String id) {
        return tenderRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Tender not found: " + id));
    }

    private void applyTenderFields(Tender tender, CreateTenderRequest req, User actor) {
        tender.setTitle(req.title().trim());
        tender.setProjectName(req.projectName().trim());
        tender.setDescription(req.description());
        if (req.projectId() != null && !req.projectId().isBlank()) {
            Project project = projectRepository.findById(req.projectId())
                .orElseThrow(() -> new ResourceNotFoundException("Linked project not found: " + req.projectId()));
            tender.setProject(project);
        } else {
            tender.setProject(null);
        }
        tender.setDepartmentName(req.departmentName().trim());
        tender.setCategory(req.category());
        tender.setLocation(req.location().trim());
        tender.setState(req.state().trim());
        tender.setDistrict(req.district().trim());
        tender.setPinCode(req.pinCode().trim());
        tender.setWorkZoneSummary(req.workZoneSummary());
        tender.setLatitude(req.latitude());
        tender.setLongitude(req.longitude());
        tender.setProjectGeometryReference(req.projectGeometryReference());
        tender.setEstimatedBudget(req.estimatedBudget().setScale(2, RoundingMode.HALF_UP));
        tender.setBudgetPublic(req.budgetPublic() == null || req.budgetPublic());
        tender.setCurrency(req.currency() != null && !req.currency().isBlank() ? req.currency() : "INR");
        tender.setExpectedDurationDays(req.expectedDurationDays());
        tender.setBidOpeningDate(req.bidOpeningDate());
        tender.setSubmissionDeadline(req.submissionDeadline());
        tender.setTechnicalOpeningDate(req.technicalOpeningDate());
        tender.setFinancialOpeningDate(req.financialOpeningDate());
        tender.setExpectedAwardDate(req.expectedAwardDate());
        tender.setProjectStartDate(req.projectStartDate());
        tender.setScopeOfWork(req.scopeOfWork());
        tender.setEngineeringSpecifications(req.engineeringSpecifications());
        tender.setTechnicalRequirements(req.technicalRequirements());
        tender.setQualityStandards(req.qualityStandards());
        tender.setMaterialSpecifications(req.materialSpecifications());
        tender.setWorkZoneRequirements(req.workZoneRequirements());
        tender.setSafetyRequirements(req.safetyRequirements());
        tender.setEnvironmentalRequirements(req.environmentalRequirements());
        tender.setInspectionRequirements(req.inspectionRequirements());
        tender.setCompletionConditions(req.completionConditions());
        tender.setRequiredCertifications(req.requiredCertifications());
        tender.setEvaluationPolicyType(req.evaluationPolicyType() != null ? req.evaluationPolicyType() : EvaluationPolicyType.QCBS);
        tender.setMinTechnicalQualifyingScore(req.minTechnicalQualifyingScore() != null
            ? req.minTechnicalQualifyingScore().setScale(2, RoundingMode.HALF_UP)
            : new BigDecimal("60.00"));
        tender.setDemo(Boolean.TRUE.equals(req.demo()));
        if (tender.getAuthority() == null) tender.setAuthority(actor);
    }

    private void saveNestedTenderCollections(Tender tender, CreateTenderRequest req, boolean isUpdate) {
        if (req.boqItems() != null && (!isUpdate || !req.boqItems().isEmpty())) {
            int order = 1;
            for (BoqItemRequest b : req.boqItems()) {
                TenderBoqItem item = new TenderBoqItem();
                item.setTender(tender);
                item.setItemNumber(b.itemNumber().trim());
                item.setDescription(b.description().trim());
                item.setCategory(b.category().trim());
                item.setUnit(b.unit().trim());
                BigDecimal qty = b.requiredQuantity().setScale(3, RoundingMode.HALF_UP);
                item.setRequiredQuantity(qty);
                item.setSpecificationReference(b.specificationReference());
                if (b.estimatedUnitPrice() != null) {
                    BigDecimal unitPrice = b.estimatedUnitPrice().setScale(2, RoundingMode.HALF_UP);
                    item.setEstimatedUnitPrice(unitPrice);
                    item.setEstimatedTotalPrice(unitPrice.multiply(qty).setScale(2, RoundingMode.HALF_UP));
                }
                item.setEstimateVisible(b.estimateVisible() == null || b.estimateVisible());
                item.setMandatory(b.mandatory() == null || b.mandatory());
                item.setSortOrder(b.sortOrder() != null ? b.sortOrder() : order++);
                boqItemRepository.save(item);
            }
        }
        if (req.eligibilityCriteria() != null) {
            for (EligibilityCriterionRequest e : req.eligibilityCriteria()) {
                TenderEligibilityCriterion c = new TenderEligibilityCriterion();
                c.setTender(tender);
                c.setCriterionName(e.criterionName().trim());
                c.setDescription(e.description());
                c.setCriterionType(e.criterionType().trim());
                c.setMandatory(e.mandatory() == null || e.mandatory());
                c.setValidationRule(e.validationRule().trim());
                c.setMinimumRequirement(e.minimumRequirement());
                eligibilityCriterionRepository.save(c);
            }
        }
        if (req.resourceRequirements() != null) {
            for (ResourceRequirementRequest r : req.resourceRequirements()) {
                TenderResourceRequirement rr = new TenderResourceRequirement();
                rr.setTender(tender);
                rr.setResourceCategory(r.resourceCategory().trim().toUpperCase());
                rr.setResourceType(r.resourceType().trim());
                rr.setMinimumQuantity(r.minimumQuantity().setScale(3, RoundingMode.HALF_UP));
                rr.setUnit(r.unit().trim());
                rr.setRequiredDeploymentStart(r.requiredDeploymentStart());
                rr.setRequiredDeploymentEnd(r.requiredDeploymentEnd());
                rr.setMandatory(r.mandatory() == null || r.mandatory());
                rr.setNotes(r.notes());
                resourceRequirementRepository.save(rr);
            }
        }
        if (req.evaluationCriteria() != null) {
            for (EvaluationCriterionRequest ec : req.evaluationCriteria()) {
                TenderEvaluationCriterion c = new TenderEvaluationCriterion();
                c.setTender(tender);
                c.setCriterionName(ec.criterionName().trim());
                c.setCriterionCategory(ec.criterionCategory().trim().toUpperCase());
                c.setWeight(ec.weight().setScale(2, RoundingMode.HALF_UP));
                c.setScoringMethod(ec.scoringMethod().trim());
                c.setMinimumScore(ec.minimumScore() != null ? ec.minimumScore().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
                c.setMandatory(Boolean.TRUE.equals(ec.mandatory()));
                c.setRequiredEvidence(ec.requiredEvidence());
                c.setCriteriaVersion(1);
                evaluationCriterionRepository.save(c);
            }
        }
    }

    private void validateEvaluationWeights(EvaluationPolicyType policy, List<EvaluationCriterionRequest> criteria) {
        if (criteria == null || criteria.isEmpty()) return;
        EvaluationPolicyType effective = policy != null ? policy : EvaluationPolicyType.QCBS;
        if (effective == EvaluationPolicyType.L1_LOWEST_COST) return;
        BigDecimal sum = criteria.stream().map(EvaluationCriterionRequest::weight).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (sum.compareTo(new BigDecimal("100.00")) != 0) {
            throw new BadRequestException("Sum of evaluation criterion weights must equal 100.00% (currently " + sum + "%)");
        }
    }

    private void validateCriterionEntitiesWeights(EvaluationPolicyType policy, List<TenderEvaluationCriterion> criteria) {
        if (criteria == null || criteria.isEmpty() || policy == EvaluationPolicyType.L1_LOWEST_COST) return;
        BigDecimal sum = criteria.stream().map(TenderEvaluationCriterion::getWeight).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (sum.compareTo(new BigDecimal("100.00")) != 0) {
            throw new BadRequestException("Published evaluation criteria weights must sum to 100.00% (currently " + sum + "%)");
        }
    }

    private void validateStatusTransition(TenderStatus current, TenderStatus next) {
        if (current == next) return;
        Set<TenderStatus> allowed = switch (current) {
            case DRAFT -> EnumSet.of(TenderStatus.PUBLISHED, TenderStatus.OPEN_FOR_BIDDING, TenderStatus.CANCELLED);
            case PUBLISHED -> EnumSet.of(TenderStatus.OPEN_FOR_BIDDING, TenderStatus.SUSPENDED, TenderStatus.CANCELLED);
            case OPEN_FOR_BIDDING -> EnumSet.of(TenderStatus.BID_CLOSED, TenderStatus.UNDER_EVALUATION, TenderStatus.SUSPENDED, TenderStatus.CANCELLED, TenderStatus.NO_VALID_BIDS);
            case BID_CLOSED -> EnumSet.of(TenderStatus.UNDER_EVALUATION, TenderStatus.NO_VALID_BIDS, TenderStatus.CANCELLED, TenderStatus.SUSPENDED);
            case UNDER_EVALUATION -> EnumSet.of(TenderStatus.AWARDED, TenderStatus.NO_VALID_BIDS, TenderStatus.CANCELLED, TenderStatus.SUSPENDED);
            case AWARDED -> EnumSet.of(TenderStatus.COMPLETED, TenderStatus.SUSPENDED);
            case SUSPENDED -> EnumSet.of(TenderStatus.OPEN_FOR_BIDDING, TenderStatus.UNDER_EVALUATION, TenderStatus.CANCELLED);
            case CANCELLED, NO_VALID_BIDS, COMPLETED -> EnumSet.noneOf(TenderStatus.class);
        };
        if (!allowed.contains(next)) {
            throw new BadRequestException("Invalid tender status transition from " + current + " to " + next);
        }
    }

    private TenderDocumentDto toDocDto(TenderDocument d) {
        return new TenderDocumentDto(
            d.getId(),
            d.getDocumentType(),
            d.getFileName(),
            d.getContentType(),
            d.getFileSizeBytes(),
            d.getFileHash(),
            d.getUploadedBy() != null ? d.getUploadedBy().getFullName() : null,
            d.getVersion(),
            d.getCreatedAt()
        );
    }

    private String csvSafe(String v) {
        if (v == null) return "";
        String cleaned = v.replace("\"", "\"\"");
        return cleaned.contains(",") || cleaned.contains("\n") ? "\"" + cleaned + "\"" : cleaned;
    }

    private String blankToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    public record DocumentDownload(String fileName, String contentType, Resource resource) {}
}
