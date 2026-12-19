package com.infrapulse.modules.smartbid.dto;

import com.infrapulse.modules.smartbid.enums.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public class SmartBidBidDtos {

    public record BidDraftRequest(
        String contractorId,
        @Valid TechnicalProposalRequest technicalProposal,
        @Valid List<ResourceCommitmentRequest> resourceCommitments,
        @Valid FinancialProposalRequest financialProposal,
        Boolean declarationAccepted
    ) {}

    public record TechnicalProposalRequest(
        String representativeName,
        String representativeContact,
        String methodology,
        String workBreakdown,
        String executionPlan,
        String qualityPlan,
        String safetyPlan,
        String environmentalPlan,
        @Min(0) Integer relevantExperienceYears,
        @Min(0) Integer similarProjectsCount,
        String similarProjectsSummary,
        String certificationsSummary,
        @NotNull @Min(1) Integer proposedDurationDays,
        LocalDate proposedStartDate,
        LocalDate proposedEndDate,
        String milestonesJson,
        String phasesJson
    ) {}

    public record ResourceCommitmentRequest(
        @NotBlank String resourceCategory,
        @NotBlank String resourceType,
        String resourceReference,
        String equipmentAssetId,
        String workerId,
        @NotNull @DecimalMin("0.0") BigDecimal proposedQuantity,
        String unit,
        LocalDate deploymentStart,
        LocalDate deploymentEnd,
        String ownershipOrAvailabilityNote
    ) {}

    public record FinancialProposalRequest(
        @DecimalMin("0.0") BigDecimal labourCost,
        @DecimalMin("0.0") BigDecimal materialCost,
        @DecimalMin("0.0") BigDecimal equipmentCost,
        @DecimalMin("0.0") BigDecimal transportationCost,
        @DecimalMin("0.0") BigDecimal otherPermittedCosts,
        @DecimalMin("0.0") BigDecimal contingencyAmount,
        @DecimalMin("0.0") @DecimalMax("50.0") BigDecimal taxPercentage,
        String currency,
        String financialDeclarations,
        @Valid List<BidBoqItemRequest> boqItems
    ) {}

    public record BidBoqItemRequest(
        @NotBlank String tenderBoqItemId,
        @NotNull @DecimalMin("0.0") BigDecimal quotedUnitPrice,
        @DecimalMin("0.001") BigDecimal quotedQuantity,
        String notes
    ) {}

    public record SubmitBidRequest(
        boolean declarationAccepted,
        Integer acknowledgedTenderVersion
    ) {}

    public record WithdrawBidRequest(@NotBlank String reason) {}

    public record ContractorBidDto(
        String id,
        String bidNumber,
        String tenderId,
        String tenderNumber,
        String tenderTitle,
        String contractorId,
        String contractorName,
        String contractorCode,
        BidStatus status,
        Integer submissionVersion,
        Integer tenderVersionAcknowledged,
        boolean declarationAccepted,
        boolean financialEnvelopeAccessible,
        String financialAccessRestrictionReason,
        Instant submittedAt,
        String withdrawnReason,
        Instant withdrawnAt,
        String snapshotReference,
        String snapshotHash,
        BigDecimal weightedTotalScore,
        BigDecimal technicalTotalScore,
        BigDecimal financialScore,
        boolean demo,
        TechnicalProposalDto technicalProposal,
        FinancialProposalDto financialProposal,
        List<ResourceCommitmentDto> resourceCommitments,
        List<BidDocumentDto> documents,
        List<BidValidationResultDto> validationResults
    ) {}

    public record TechnicalProposalDto(
        String representativeName,
        String representativeContact,
        String methodology,
        String workBreakdown,
        String executionPlan,
        String qualityPlan,
        String safetyPlan,
        String environmentalPlan,
        Integer relevantExperienceYears,
        Integer similarProjectsCount,
        String similarProjectsSummary,
        String certificationsSummary,
        Integer proposedDurationDays,
        LocalDate proposedStartDate,
        LocalDate proposedEndDate,
        String milestonesJson,
        String phasesJson
    ) {}

    public record FinancialProposalDto(
        BigDecimal boqSubtotal,
        BigDecimal labourCost,
        BigDecimal materialCost,
        BigDecimal equipmentCost,
        BigDecimal transportationCost,
        BigDecimal otherPermittedCosts,
        BigDecimal contingencyAmount,
        BigDecimal taxPercentage,
        BigDecimal taxAmount,
        BigDecimal totalAmount,
        String currency,
        String financialDeclarations,
        String financialSnapshotHash,
        List<BidBoqItemDto> boqItems
    ) {}

    public record BidBoqItemDto(
        String id,
        String tenderBoqItemId,
        String itemNumber,
        String description,
        String unit,
        BigDecimal requiredQuantity,
        BigDecimal estimatedUnitPrice,
        BigDecimal quotedUnitPrice,
        BigDecimal quotedQuantity,
        BigDecimal quotedTotal,
        BigDecimal varianceFromEstimatePct,
        String notes
    ) {}

    public record ResourceCommitmentDto(
        String id,
        String resourceCategory,
        String resourceType,
        String resourceReference,
        String equipmentAssetId,
        String equipmentCode,
        BigDecimal proposedQuantity,
        String unit,
        LocalDate deploymentStart,
        LocalDate deploymentEnd,
        String verificationStatus,
        String ownershipOrAvailabilityNote
    ) {}

    public record BidDocumentDto(
        String id,
        EnvelopeType envelopeType,
        String documentType,
        String fileName,
        String contentType,
        Long fileSizeBytes,
        String fileHash,
        Instant createdAt
    ) {}

    public record BidValidationResultDto(
        String id,
        String validationCode,
        ValidationCategory category,
        ValidationSeverity severity,
        ValidationResultStatus status,
        String ruleName,
        String explanation,
        String evidenceReference,
        String recommendedAction,
        Instant createdAt
    ) {}
}
