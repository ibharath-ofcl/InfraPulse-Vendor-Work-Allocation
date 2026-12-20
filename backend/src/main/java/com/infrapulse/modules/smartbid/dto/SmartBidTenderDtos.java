package com.infrapulse.modules.smartbid.dto;

import com.infrapulse.modules.smartbid.enums.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public class SmartBidTenderDtos {

    public record CreateTenderRequest(
        @NotBlank String title,
        @NotBlank String projectName,
        String description,
        String projectId,
        @NotBlank String departmentName,
        @NotNull InfrastructureCategory category,
        @NotBlank String location,
        @NotBlank String state,
        @NotBlank String district,
        @NotBlank String pinCode,
        String workZoneSummary,
        BigDecimal latitude,
        BigDecimal longitude,
        String projectGeometryReference,
        @NotNull @DecimalMin("0.0") BigDecimal estimatedBudget,
        Boolean budgetPublic,
        String currency,
        @NotNull @Min(1) Integer expectedDurationDays,
        Instant bidOpeningDate,
        @NotNull Instant submissionDeadline,
        Instant technicalOpeningDate,
        Instant financialOpeningDate,
        LocalDate expectedAwardDate,
        LocalDate projectStartDate,
        String scopeOfWork,
        String engineeringSpecifications,
        String technicalRequirements,
        String qualityStandards,
        String materialSpecifications,
        String workZoneRequirements,
        String safetyRequirements,
        String environmentalRequirements,
        String inspectionRequirements,
        String completionConditions,
        String requiredCertifications,
        EvaluationPolicyType evaluationPolicyType,
        BigDecimal minTechnicalQualifyingScore,
        Boolean demo,
        @Valid List<BoqItemRequest> boqItems,
        @Valid List<EligibilityCriterionRequest> eligibilityCriteria,
        @Valid List<ResourceRequirementRequest> resourceRequirements,
        @Valid List<EvaluationCriterionRequest> evaluationCriteria
    ) {}

    public record BoqItemRequest(
        String id,
        @NotBlank String itemNumber,
        @NotBlank String description,
        @NotBlank String category,
        @NotBlank String unit,
        @NotNull @DecimalMin("0.001") BigDecimal requiredQuantity,
        String specificationReference,
        @DecimalMin("0.0") BigDecimal estimatedUnitPrice,
        Boolean estimateVisible,
        Boolean mandatory,
        Integer sortOrder
    ) {}

    public record EligibilityCriterionRequest(
        @NotBlank String criterionName,
        String description,
        @NotBlank String criterionType,
        Boolean mandatory,
        @NotBlank String validationRule,
        String minimumRequirement
    ) {}

    public record ResourceRequirementRequest(
        @NotBlank String resourceCategory,
        @NotBlank String resourceType,
        @NotNull @DecimalMin("0.0") BigDecimal minimumQuantity,
        @NotBlank String unit,
        LocalDate requiredDeploymentStart,
        LocalDate requiredDeploymentEnd,
        Boolean mandatory,
        String notes
    ) {}

    public record EvaluationCriterionRequest(
        @NotBlank String criterionName,
        @NotBlank String criterionCategory,
        @NotNull @DecimalMin("0.0") @DecimalMax("100.0") BigDecimal weight,
        @NotBlank String scoringMethod,
        @DecimalMin("0.0") @DecimalMax("100.0") BigDecimal minimumScore,
        Boolean mandatory,
        String requiredEvidence
    ) {}

    public record PublishTenderRequest(String notes) {}

    public record StatusChangeRequest(@NotNull TenderStatus status, @NotBlank String reason) {}

    public record ClarificationCreateRequest(
        String boqItemRef,
        @NotBlank String category,
        @NotBlank String question
    ) {}

    public record ClarificationRespondRequest(
        String response,
        String visibility,
        boolean reject,
        String rejectionReason
    ) {}

    public record AddendumCreateRequest(
        @NotBlank String title,
        @NotBlank String description,
        Instant updatedDeadline,
        String documentReference,
        Boolean requiresAcknowledgement
    ) {}

    public record TenderSummaryDto(
        String id,
        String tenderNumber,
        String title,
        String projectName,
        String projectId,
        String departmentName,
        InfrastructureCategory category,
        String location,
        String state,
        String district,
        String pinCode,
        BigDecimal estimatedBudget,
        boolean budgetPublic,
        String currency,
        Integer expectedDurationDays,
        Instant publicationDate,
        Instant submissionDeadline,
        EvaluationPolicyType evaluationPolicyType,
        TenderStatus status,
        Integer publishedVersion,
        boolean financialEnvelopeOpened,
        boolean demo,
        long bidCount,
        long boqItemCount,
        String eligibilityPreviewStatus,
        List<String> eligibilityReasons,
        Instant createdAt
    ) {}

    public record TenderDetailDto(
        String id,
        String tenderNumber,
        String title,
        String projectName,
        String description,
        String projectId,
        String projectCode,
        String departmentName,
        InfrastructureCategory category,
        String location,
        String state,
        String district,
        String pinCode,
        String workZoneSummary,
        BigDecimal latitude,
        BigDecimal longitude,
        String projectGeometryReference,
        BigDecimal estimatedBudget,
        boolean budgetPublic,
        String currency,
        Integer expectedDurationDays,
        Instant publicationDate,
        Instant bidOpeningDate,
        Instant submissionDeadline,
        Instant technicalOpeningDate,
        Instant financialOpeningDate,
        LocalDate expectedAwardDate,
        LocalDate projectStartDate,
        String scopeOfWork,
        String engineeringSpecifications,
        String technicalRequirements,
        String qualityStandards,
        String materialSpecifications,
        String workZoneRequirements,
        String safetyRequirements,
        String environmentalRequirements,
        String inspectionRequirements,
        String completionConditions,
        String requiredCertifications,
        EvaluationPolicyType evaluationPolicyType,
        BigDecimal minTechnicalQualifyingScore,
        TenderStatus status,
        Integer publishedVersion,
        boolean boqLocked,
        boolean financialEnvelopeOpened,
        Instant financialOpenedAt,
        String publicationSnapshotHash,
        boolean demo,
        String statusReason,
        String createdByName,
        String publishedByName,
        Instant createdAt,
        Instant updatedAt,
        List<BoqItemDto> boqItems,
        List<EligibilityCriterionDto> eligibilityCriteria,
        List<ResourceRequirementDto> resourceRequirements,
        List<EvaluationCriterionDto> evaluationCriteria,
        List<TenderDocumentDto> documents,
        List<TenderClarificationDto> clarifications,
        List<TenderAddendumDto> addenda,
        EligibilityPreviewDto contractorEligibility
    ) {}

    public record BoqItemDto(
        String id,
        String itemNumber,
        String description,
        String category,
        String unit,
        BigDecimal requiredQuantity,
        String specificationReference,
        BigDecimal estimatedUnitPrice,
        BigDecimal estimatedTotalPrice,
        boolean estimateVisible,
        boolean mandatory,
        Integer sortOrder
    ) {}

    public record EligibilityCriterionDto(
        String id,
        String criterionName,
        String description,
        String criterionType,
        boolean mandatory,
        String validationRule,
        String minimumRequirement
    ) {}

    public record ResourceRequirementDto(
        String id,
        String resourceCategory,
        String resourceType,
        BigDecimal minimumQuantity,
        String unit,
        LocalDate requiredDeploymentStart,
        LocalDate requiredDeploymentEnd,
        boolean mandatory,
        String notes
    ) {}

    public record EvaluationCriterionDto(
        String id,
        String criterionName,
        String criterionCategory,
        BigDecimal weight,
        String scoringMethod,
        BigDecimal minimumScore,
        boolean mandatory,
        String requiredEvidence,
        Integer criteriaVersion
    ) {}

    public record TenderDocumentDto(
        String id,
        String documentType,
        String fileName,
        String contentType,
        Long fileSizeBytes,
        String fileHash,
        String uploadedByName,
        Integer version,
        Instant createdAt
    ) {}

    public record TenderClarificationDto(
        String id,
        String tenderId,
        String contractorId,
        String contractorName,
        String boqItemRef,
        String category,
        String question,
        String response,
        String visibility,
        ClarificationStatus status,
        String rejectionReason,
        String respondedByName,
        Instant createdAt,
        Instant respondedAt
    ) {}

    public record TenderAddendumDto(
        String id,
        Integer version,
        String title,
        String description,
        Instant updatedDeadline,
        String documentReference,
        boolean requiresAcknowledgement,
        String publishedByName,
        Instant publishedAt
    ) {}

    public record EligibilityPreviewDto(
        String contractorId,
        String contractorName,
        String status,
        List<String> passedChecks,
        List<String> missingItems,
        List<String> disqualifyingReasons
    ) {}
}
