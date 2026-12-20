package com.infrapulse.modules.smartbid.controller;

import com.infrapulse.common.ApiResponse;
import com.infrapulse.modules.smartbid.dto.SmartBidBidDtos.*;
import com.infrapulse.modules.smartbid.dto.SmartBidExecutionDtos.*;
import com.infrapulse.modules.smartbid.dto.SmartBidIntelligenceDtos.*;
import com.infrapulse.modules.smartbid.dto.SmartBidTenderDtos.*;
import com.infrapulse.modules.smartbid.enums.EnvelopeType;
import com.infrapulse.modules.smartbid.enums.InfrastructureCategory;
import com.infrapulse.modules.smartbid.enums.TenderStatus;
import com.infrapulse.modules.smartbid.service.*;
import com.infrapulse.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping({"/api/smartbid", "/api/v1/smartbid"})
public class SmartBidController {

    private final SmartBidTenderService tenderService;
    private final SmartBidMarketplaceService marketplaceService;
    private final SmartBidBidService bidService;
    private final SmartBidValidationService validationService;
    private final SmartBidIntelligenceService intelligenceService;
    private final SmartBidResourceRealityService resourceRealityService;
    private final SmartBidReputationService reputationService;
    private final SmartBidEvaluationAwardService evaluationAwardService;
    private final SmartBidExecutionTrackerService executionTrackerService;
    private final SmartBidAnalyticsService analyticsService;
    private final SmartBidAuditService auditService;
    private final SmartBidAiClient aiClient;
    private final Optional<SmartBidDemoSeedRunner> demoSeedRunner;

    public SmartBidController(
        SmartBidTenderService tenderService,
        SmartBidMarketplaceService marketplaceService,
        SmartBidBidService bidService,
        SmartBidValidationService validationService,
        SmartBidIntelligenceService intelligenceService,
        SmartBidResourceRealityService resourceRealityService,
        SmartBidReputationService reputationService,
        SmartBidEvaluationAwardService evaluationAwardService,
        SmartBidExecutionTrackerService executionTrackerService,
        SmartBidAnalyticsService analyticsService,
        SmartBidAuditService auditService,
        SmartBidAiClient aiClient,
        Optional<SmartBidDemoSeedRunner> demoSeedRunner
    ) {
        this.tenderService = tenderService;
        this.marketplaceService = marketplaceService;
        this.bidService = bidService;
        this.validationService = validationService;
        this.intelligenceService = intelligenceService;
        this.resourceRealityService = resourceRealityService;
        this.reputationService = reputationService;
        this.evaluationAwardService = evaluationAwardService;
        this.executionTrackerService = executionTrackerService;
        this.analyticsService = analyticsService;
        this.auditService = auditService;
        this.aiClient = aiClient;
        this.demoSeedRunner = demoSeedRunner;
    }

    // ==================== 1. TENDER MANAGEMENT ====================

    @PostMapping("/tenders")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<TenderDetailDto>> createTender(
        @Valid @RequestBody CreateTenderRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Tender draft created", tenderService.createTender(request, principal.getUser())));
    }

    @GetMapping("/tenders")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<TenderSummaryDto>>> listTenders(
        @RequestParam(required = false) TenderStatus status,
        @RequestParam(required = false) InfrastructureCategory category,
        @RequestParam(required = false) String search,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(tenderService.listTenders(status, category, search, principal.getUser())));
    }

    @GetMapping("/tenders/{id}")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<TenderDetailDto>> getTender(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(tenderService.getTenderDetail(id, principal.getUser())));
    }

    @PutMapping("/tenders/{id}")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<TenderDetailDto>> updateTender(
        @PathVariable String id,
        @Valid @RequestBody CreateTenderRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Tender updated", tenderService.updateTender(id, request, principal.getUser())));
    }

    @PostMapping("/tenders/{id}/publish")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_PUBLISH')")
    public ResponseEntity<ApiResponse<TenderDetailDto>> publishTender(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Tender published", tenderService.publishTender(id, principal.getUser())));
    }

    @PostMapping("/tenders/{id}/cancel")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_PUBLISH')")
    public ResponseEntity<ApiResponse<TenderDetailDto>> cancelTender(
        @PathVariable String id,
        @RequestBody(required = false) StatusChangeRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        StatusChangeRequest effective = new StatusChangeRequest(TenderStatus.CANCELLED,
            request != null && request.reason() != null ? request.reason() : "Cancelled by procurement authority");
        return ResponseEntity.ok(ApiResponse.success("Tender cancelled", tenderService.transitionStatus(id, effective, principal.getUser())));
    }

    @PostMapping("/tenders/{id}/status")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_PUBLISH')")
    public ResponseEntity<ApiResponse<TenderDetailDto>> transitionTenderStatus(
        @PathVariable String id,
        @Valid @RequestBody StatusChangeRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Tender status updated", tenderService.transitionStatus(id, request, principal.getUser())));
    }

    @PostMapping(value = "/tenders/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<TenderDocumentDto>> uploadTenderDocument(
        @PathVariable String id,
        @RequestParam(defaultValue = "SUPPORTING_DOCUMENT") String documentType,
        @RequestParam("file") MultipartFile file,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Document uploaded", tenderService.uploadTenderDocument(id, documentType, file, principal.getUser())));
    }

    @GetMapping("/tenders/{id}/documents/{docId}/download")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<org.springframework.core.io.Resource> downloadTenderDocument(
        @PathVariable String id,
        @PathVariable String docId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        var dl = tenderService.loadTenderDocument(id, docId, principal.getUser());
        MediaType mt = dl.contentType() != null ? MediaType.parseMediaType(dl.contentType()) : MediaType.APPLICATION_OCTET_STREAM;
        return ResponseEntity.ok()
            .contentType(mt)
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(dl.fileName()).build().toString())
            .body(dl.resource());
    }

    @PostMapping(value = "/tenders/{id}/boq/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<List<BoqItemDto>>> importBoqCsv(
        @PathVariable String id,
        @RequestParam("file") MultipartFile file,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("BOQ CSV imported", tenderService.importBoqCsv(id, file, principal.getUser())));
    }

    @GetMapping("/tenders/{id}/boq/export")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<byte[]> exportBoqCsv(
        @PathVariable String id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        String csv = tenderService.exportBoqCsv(id, principal.getUser());
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("text/csv"))
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("tender-boq-" + id + ".csv").build().toString())
            .body(csv.getBytes(StandardCharsets.UTF_8));
    }

    @PostMapping(value = "/tenders/extract-boq", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> extractBoqViaAi(
        @RequestParam(required = false) String textContent,
        @RequestParam(value = "file", required = false) MultipartFile file
    ) throws IOException {
        byte[] bytes = file != null ? file.getBytes() : null;
        String fname = file != null ? file.getOriginalFilename() : null;
        return ResponseEntity.ok(ApiResponse.success(aiClient.extractBoqFromDocument(fname, bytes, textContent)));
    }

    @PostMapping("/tenders/{id}/addenda")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_PUBLISH')")
    public ResponseEntity<ApiResponse<TenderAddendumDto>> publishAddendum(
        @PathVariable String id,
        @Valid @RequestBody AddendumCreateRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Tender addendum published", tenderService.publishAddendum(id, request, principal.getUser())));
    }

    // ==================== 2. MARKETPLACE & CLARIFICATIONS ====================

    @GetMapping("/marketplace")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<TenderSummaryDto>>> browseMarketplace(
        @RequestParam(required = false) InfrastructureCategory category,
        @RequestParam(required = false) String location,
        @RequestParam(required = false) TenderStatus status,
        @RequestParam(required = false) BigDecimal maxBudget,
        @RequestParam(required = false) String eligibility,
        @RequestParam(required = false) String sortBy,
        @RequestParam(required = false) String search,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            marketplaceService.browseMarketplace(principal.getUser(), category, location, status, maxBudget, eligibility, sortBy, search)
        ));
    }

    @GetMapping("/marketplace/{tenderId}")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<TenderDetailDto>> getMarketplaceTender(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(tenderService.getTenderDetail(tenderId, principal.getUser())));
    }

    @PostMapping("/tenders/{tenderId}/clarifications")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<TenderClarificationDto>> askClarification(
        @PathVariable String tenderId,
        @Valid @RequestBody ClarificationCreateRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Clarification submitted", marketplaceService.askClarification(tenderId, request, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/clarifications")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<TenderClarificationDto>>> listClarifications(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(marketplaceService.listClarificationsForTender(tenderId, principal.getUser())));
    }

    @PostMapping("/clarifications/{id}/respond")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<TenderClarificationDto>> respondClarification(
        @PathVariable String id,
        @RequestBody ClarificationRespondRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Clarification updated", marketplaceService.respondToClarification(id, request, principal.getUser())));
    }

    // ==================== 3. TWO-ENVELOPE BID SUBMISSION ====================

    @PostMapping("/tenders/{tenderId}/bids/draft")
    @PreAuthorize("hasAuthority('SMARTBID_BID_SUBMIT')")
    public ResponseEntity<ApiResponse<ContractorBidDto>> createOrSaveDraft(
        @PathVariable String tenderId,
        @Valid @RequestBody BidDraftRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Bid draft saved", bidService.saveOrCreateDraft(tenderId, request, principal.getUser())));
    }

    @PutMapping("/bids/{bidId}/draft")
    @PreAuthorize("hasAuthority('SMARTBID_BID_SUBMIT')")
    public ResponseEntity<ApiResponse<ContractorBidDto>> updateDraft(
        @PathVariable String bidId,
        @Valid @RequestBody BidDraftRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Bid draft updated", bidService.updateDraft(bidId, request, principal.getUser())));
    }

    @PostMapping("/bids/{bidId}/submit")
    @PreAuthorize("hasAuthority('SMARTBID_BID_SUBMIT')")
    public ResponseEntity<ApiResponse<ContractorBidDto>> submitBid(
        @PathVariable String bidId,
        @RequestBody SubmitBidRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Bid submitted and immutable snapshot frozen", bidService.submitBid(bidId, request, principal.getUser())));
    }

    @PostMapping("/bids/{bidId}/withdraw")
    @PreAuthorize("hasAuthority('SMARTBID_BID_SUBMIT')")
    public ResponseEntity<ApiResponse<ContractorBidDto>> withdrawBid(
        @PathVariable String bidId,
        @Valid @RequestBody WithdrawBidRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Bid withdrawn", bidService.withdrawBid(bidId, request, principal.getUser())));
    }

    @GetMapping("/bids/{bidId}")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<ContractorBidDto>> getBid(
        @PathVariable String bidId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(bidService.getBidDetail(bidId, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/bids")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<ContractorBidDto>>> listTenderBids(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(bidService.listBidsForTender(tenderId, principal.getUser())));
    }

    @GetMapping("/my-bids")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<ContractorBidDto>>> listMyBids(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(bidService.listMyBids(principal.getUser())));
    }

    @PostMapping(value = "/bids/{bidId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('SMARTBID_BID_SUBMIT')")
    public ResponseEntity<ApiResponse<BidDocumentDto>> uploadBidDocument(
        @PathVariable String bidId,
        @RequestParam(defaultValue = "TECHNICAL") EnvelopeType envelopeType,
        @RequestParam(defaultValue = "PROPOSAL_ATTACHMENT") String documentType,
        @RequestParam("file") MultipartFile file,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Bid document uploaded", bidService.uploadBidDocument(bidId, envelopeType, documentType, file, principal.getUser())));
    }

    @GetMapping("/bids/{bidId}/documents/{docId}/download")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<org.springframework.core.io.Resource> downloadBidDocument(
        @PathVariable String bidId,
        @PathVariable String docId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        var dl = bidService.loadBidDocument(bidId, docId, principal.getUser());
        MediaType mt = dl.contentType() != null ? MediaType.parseMediaType(dl.contentType()) : MediaType.APPLICATION_OCTET_STREAM;
        return ResponseEntity.ok()
            .contentType(mt)
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(dl.fileName()).build().toString())
            .body(dl.resource());
    }

    @GetMapping("/bids/{bidId}/acknowledgement-pdf")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<byte[]> downloadBidAcknowledgement(
        @PathVariable String bidId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        byte[] pdf = bidService.generateAcknowledgementPdf(bidId, principal.getUser());
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("smartbid-acknowledgement-" + bidId + ".pdf").build().toString())
            .body(pdf);
    }

    // ==================== 4. AUTOMATED BID VALIDATION ====================

    @PostMapping("/bids/{bidId}/validate")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_TECHNICAL') or hasAuthority('SMARTBID_BID_SUBMIT')")
    public ResponseEntity<ApiResponse<List<BidValidationResultDto>>> validateBid(
        @PathVariable String bidId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Validation completed", validationService.validateBid(bidId, principal.getUser())));
    }

    @GetMapping("/bids/{bidId}/validation")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<BidValidationResultDto>>> getValidationResults(
        @PathVariable String bidId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(validationService.getValidationResults(bidId, principal.getUser())));
    }

    // ==================== 5. INTELLIGENCE, ANOMALIES, RESOURCES & REPUTATION ====================

    @GetMapping("/tenders/{tenderId}/intelligence")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<BidIntelligenceSummaryDto>> getTenderIntelligence(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(intelligenceService.getTenderIntelligenceReadOnly(tenderId, principal.getUser())));
    }

    @PostMapping("/tenders/{tenderId}/intelligence/evaluate")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_TECHNICAL') or hasAuthority('SMARTBID_EVALUATE_FINANCIAL') or hasAuthority('SMARTBID_AWARD_MANAGE')")
    public ResponseEntity<ApiResponse<BidIntelligenceSummaryDto>> evaluateTenderIntelligence(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Bid intelligence evaluation completed", intelligenceService.evaluateAndBuildIntelligence(tenderId, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/comparison")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<BidIntelligenceSummaryDto>> getTenderComparison(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(intelligenceService.getTenderIntelligenceReadOnly(tenderId, principal.getUser())));
    }

    @GetMapping("/bids/{bidId}/insights")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<BidIntelligenceSummaryDto>> getBidInsights(
        @PathVariable String bidId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(intelligenceService.getBidInsights(bidId, principal.getUser())));
    }

    @PostMapping("/anomalies/{anomalyId}/review")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_TECHNICAL') or hasAuthority('SMARTBID_EVALUATE_FINANCIAL') or hasAuthority('SMARTBID_BID_SUBMIT')")
    public ResponseEntity<ApiResponse<BidAnomalyDto>> reviewAnomaly(
        @PathVariable String anomalyId,
        @RequestBody AnomalyReviewRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Anomaly review updated", intelligenceService.reviewAnomaly(anomalyId, request, principal.getUser())));
    }

    @GetMapping("/bids/{bidId}/resource-analysis")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<ResourceRealityReportDto>> analyzeBidResources(
        @PathVariable String bidId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(resourceRealityService.analyzeBidResources(bidId, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/resource-conflicts")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<ResourceConflictDto>>> listTenderResourceConflicts(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(resourceRealityService.listTenderResourceConflicts(tenderId, principal.getUser())));
    }

    @PostMapping("/equipment")
    @PreAuthorize("hasAuthority('SMARTBID_BID_SUBMIT') or hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<VendorEquipmentAssetDto>> registerEquipment(
        @RequestBody CreateEquipmentAssetRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Equipment asset registered", resourceRealityService.registerEquipmentAsset(request, principal.getUser())));
    }

    @GetMapping("/vendors/{vendorId}/equipment")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<VendorEquipmentAssetDto>>> listVendorEquipment(
        @PathVariable String vendorId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(resourceRealityService.listVendorEquipment(vendorId, principal.getUser())));
    }

    @GetMapping("/contractors/reputation")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<ContractorReputationDto>>> listReputations(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(reputationService.listAllContractorReputations(principal.getUser())));
    }

    @GetMapping("/contractors/{vendorId}/reputation")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<ContractorReputationDto>> getContractorReputation(
        @PathVariable String vendorId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(reputationService.getContractorReputation(vendorId, principal.getUser())));
    }

    // ==================== 6. EVALUATION COMMITTEE, FINANCIAL OPENING & AWARD ====================

    @GetMapping("/tenders/{tenderId}/evaluation")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<BidIntelligenceSummaryDto>> getEvaluationWorkspace(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(intelligenceService.getTenderIntelligenceReadOnly(tenderId, principal.getUser())));
    }

    @PostMapping("/tenders/{tenderId}/committee")
    @PreAuthorize("hasAuthority('SMARTBID_TENDER_PUBLISH') or hasAuthority('SMARTBID_TENDER_CREATE')")
    public ResponseEntity<ApiResponse<CommitteeMemberDto>> assignCommitteeMember(
        @PathVariable String tenderId,
        @Valid @RequestBody CommitteeAssignRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Committee member assigned", evaluationAwardService.assignCommitteeMember(tenderId, request, principal.getUser())));
    }

    @PostMapping("/tenders/{tenderId}/committee/coi")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_TECHNICAL') or hasAuthority('SMARTBID_EVALUATE_FINANCIAL') or hasAuthority('SMARTBID_AWARD_MANAGE')")
    public ResponseEntity<ApiResponse<CommitteeMemberDto>> declareCoi(
        @PathVariable String tenderId,
        @RequestBody CommitteeCoiRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("COI declaration recorded", evaluationAwardService.declareConflictOfInterest(tenderId, request, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/committee")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<CommitteeMemberDto>>> listCommittee(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(evaluationAwardService.listCommittee(tenderId, principal.getUser())));
    }

    @PostMapping("/bids/{bidId}/technical-evaluation")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_TECHNICAL')")
    public ResponseEntity<ApiResponse<BidEvaluationDto>> recordTechnicalEvaluation(
        @PathVariable String bidId,
        @Valid @RequestBody TechnicalEvaluationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Technical evaluation recorded", evaluationAwardService.recordTechnicalEvaluation(bidId, request, principal.getUser())));
    }

    @PostMapping("/tenders/{tenderId}/financial-opening")
    @PreAuthorize("hasAuthority('SMARTBID_OPEN_FINANCIAL')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> openFinancialEnvelope(
        @PathVariable String tenderId,
        @Valid @RequestBody FinancialOpeningRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Financial envelope opened", evaluationAwardService.openFinancialEnvelope(tenderId, request, principal.getUser())));
    }

    @PostMapping("/bids/{bidId}/financial-evaluation")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_FINANCIAL')")
    public ResponseEntity<ApiResponse<BidEvaluationDto>> recordFinancialEvaluation(
        @PathVariable String bidId,
        @Valid @RequestBody FinancialEvaluationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Financial evaluation recorded", evaluationAwardService.recordFinancialEvaluation(bidId, request, principal.getUser())));
    }

    @GetMapping("/bids/{bidId}/evaluations")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<BidEvaluationDto>>> getBidEvaluations(
        @PathVariable String bidId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(evaluationAwardService.getBidEvaluations(bidId, principal.getUser())));
    }

    @PostMapping("/tenders/{tenderId}/award-recommendation")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_TECHNICAL') or hasAuthority('SMARTBID_AWARD_MANAGE')")
    public ResponseEntity<ApiResponse<TenderAwardDto>> recommendAward(
        @PathVariable String tenderId,
        @Valid @RequestBody AwardRecommendationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Award recommendation recorded", evaluationAwardService.recommendAward(tenderId, request, principal.getUser())));
    }

    @PostMapping("/tenders/{tenderId}/award")
    @PreAuthorize("hasAuthority('SMARTBID_AWARD_MANAGE')")
    public ResponseEntity<ApiResponse<TenderAwardDto>> finalizeAward(
        @PathVariable String tenderId,
        @Valid @RequestBody FinalAwardDecisionRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Award decision finalized", evaluationAwardService.finalizeAwardDecision(tenderId, request, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/award")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<TenderAwardDto>> getAward(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(evaluationAwardService.getAward(tenderId, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/award/summary-pdf")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<byte[]> downloadAwardSummaryPdf(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        byte[] pdf = evaluationAwardService.generateAwardSummaryPdf(tenderId, principal.getUser());
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("smartbid-award-summary-" + tenderId + ".pdf").build().toString())
            .body(pdf);
    }

    // ==================== 7. BID-TO-EXECUTION PROMISE TRACKER ====================

    @GetMapping("/awards/{awardId}/execution-baseline")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<ExecutionPromiseTrackerDto>> getBaselineByAward(
        @PathVariable String awardId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(executionTrackerService.getTrackerByAward(awardId, principal.getUser())));
    }

    @GetMapping("/projects/{projectId}/commitment-tracking")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<ExecutionPromiseTrackerDto>> getTrackerByProject(
        @PathVariable String projectId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(executionTrackerService.getTrackerByProject(projectId, principal.getUser())));
    }

    @GetMapping("/execution-baselines")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<ExecutionPromiseTrackerDto>>> listAllTrackers(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(executionTrackerService.listAllTrackers(principal.getUser())));
    }

    @PostMapping("/projects/{projectId}/deviations")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'PROJECT_MANAGER', 'FIELD_ENGINEER')")
    public ResponseEntity<ApiResponse<ExecutionDeviationDto>> recordDeviation(
        @PathVariable String projectId,
        @Valid @RequestBody RecordExecutionDeviationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Execution commitment deviation recorded", executionTrackerService.recordDeviation(projectId, request, principal.getUser())));
    }

    @PostMapping("/deviations/{deviationId}/investigate")
    @PreAuthorize("hasAuthority('SMARTBID_EVALUATE_TECHNICAL') or hasAuthority('SMARTBID_AWARD_MANAGE')")
    public ResponseEntity<ApiResponse<ExecutionDeviationDto>> investigateDeviation(
        @PathVariable String deviationId,
        @Valid @RequestBody InvestigateDeviationRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success("Deviation investigation updated", executionTrackerService.investigateDeviation(deviationId, request, principal.getUser())));
    }

    // ==================== 8. ANALYTICS, AUDIT & DEMO ====================

    @GetMapping("/dashboard/overview")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<SmartBidDashboardOverviewDto>> getOverview(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(analyticsService.getOverview(principal.getUser())));
    }

    @GetMapping("/dashboard/analytics")
    @PreAuthorize("hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<SmartBidAnalyticsDto>> getAnalytics(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(analyticsService.getAnalytics(principal.getUser())));
    }

    @GetMapping("/audit-events")
    @PreAuthorize("hasAuthority('SMARTBID_AUDIT_VIEW') or hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<List<TenderAuditEventDto>>> listAuditEvents(
        @RequestParam(required = false) String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(analyticsService.listTenderAuditEvents(tenderId, principal.getUser())));
    }

    @GetMapping("/tenders/{tenderId}/audit/verify")
    @PreAuthorize("hasAuthority('SMARTBID_AUDIT_VIEW') or hasAuthority('SMARTBID_VIEW')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> verifyAuditChain(
        @PathVariable String tenderId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(auditService.verifyTenderAuditChain(tenderId, principal.getUser())));
    }

    @PostMapping("/demo/reset")
    @PreAuthorize("hasAuthority('SMARTBID_AWARD_MANAGE')")
    public ResponseEntity<ApiResponse<String>> resetDemoDataset() {
        SmartBidDemoSeedRunner seeder = demoSeedRunner.orElseThrow(
            () -> new com.infrapulse.common.exception.BadRequestException("SmartBid demo seeder is disabled in this environment")
        );
        seeder.resetDemoScenario();
        return ResponseEntity.ok(ApiResponse.success("SmartBid demo scenario reset cleanly", "RESET_COMPLETE"));
    }
}
