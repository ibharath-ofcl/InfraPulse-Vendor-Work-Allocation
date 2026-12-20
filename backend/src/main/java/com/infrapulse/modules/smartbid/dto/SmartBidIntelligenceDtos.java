package com.infrapulse.modules.smartbid.dto;

import com.infrapulse.modules.smartbid.enums.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public class SmartBidIntelligenceDtos {

    public record BidComparisonRowDto(
        String bidId,
        String bidNumber,
        String contractorId,
        String contractorName,
        BidStatus status,
        BigDecimal quotedTotalAmount,
        BigDecimal estimateVariancePct,
        boolean financialVisible,
        String financialRedactionReason,
        Integer proposedDurationDays,
        BigDecimal technicalScore,
        BigDecimal financialScore,
        BigDecimal weightedTotalScore,
        String resourceAdequacyStatus,
        int validationFailCount,
        int validationWarningCount,
        int anomalyCount,
        int resourceConflictCount,
        Integer relevantExperienceYears,
        Integer historicalCompletedProjects,
        String rankingBasisNote,
        List<ExplainableCriterionDto> criteriaBreakdown
    ) {}

    public record ExplainableCriterionDto(
        String criterionId,
        String criterionName,
        String criterionCategory,
        BigDecimal weight,
        String scoringMethod,
        BigDecimal calculatedScore,
        BigDecimal evaluatorScore,
        BigDecimal weightedContribution,
        String explanation,
        String evidenceReference,
        String missingEvidence
    ) {}

    public record BidIntelligenceSummaryDto(
        String tenderId,
        String tenderNumber,
        String tenderTitle,
        EvaluationPolicyType evaluationPolicyType,
        BigDecimal estimatedBudget,
        boolean financialOpened,
        String scoringMethodologyNote,
        List<BidComparisonRowDto> bidComparisons,
        List<BidAnomalyDto> anomalies,
        AiInsightsReportDto aiInsights
    ) {}

    public record AiInsightsReportDto(
        String source,
        String providerNote,
        boolean manualReviewRequired,
        List<String> evidenceGroundedFindings,
        List<BidInsightItemDto> perBidInsights
    ) {}

    public record BidInsightItemDto(
        String bidId,
        String bidNumber,
        String contractorName,
        String summary,
        List<String> strengthsCited,
        List<String> gapsOrWarningsCited,
        List<String> sourceReferences
    ) {}

    public record BidAnomalyDto(
        String id,
        String anomalyCode,
        String bidId,
        String bidNumber,
        String contractorName,
        AnomalyType anomalyType,
        ValidationSeverity severity,
        String observedValue,
        String baselineValue,
        BigDecimal deviationPercentage,
        String explanation,
        String evidenceReference,
        AnomalyReviewStatus reviewStatus,
        String officerRemarks,
        String contractorExplanation,
        Instant createdAt
    ) {}

    public record AnomalyReviewRequest(
        AnomalyReviewStatus reviewStatus,
        String officerRemarks,
        String contractorExplanation
    ) {}

    public record ResourceRealityReportDto(
        String bidId,
        String bidNumber,
        String contractorId,
        String contractorName,
        String overallStatus,
        boolean satisfiesMinimumRequirements,
        int verifiedApprovedWorkersCount,
        int assignedWorkersOverlapCount,
        int availableVerifiedWorkersCount,
        int verifiedOwnedOrLeasedEquipmentCount,
        List<ResourceAdequacyItemDto> adequacyBreakdown,
        List<ResourceConflictDto> conflicts,
        List<VendorEquipmentAssetDto> equipmentAssets,
        String privacyNotice
    ) {}

    public record ResourceAdequacyItemDto(
        String resourceCategory,
        String resourceType,
        BigDecimal requiredMinimum,
        BigDecimal proposedQuantity,
        BigDecimal verifiedAvailableQuantity,
        String unit,
        String adequacyStatus,
        String explanation
    ) {}

    public record ResourceConflictDto(
        String id,
        String bidId,
        String bidNumber,
        String contractorName,
        String resourceReference,
        String resourceCategory,
        String conflictingProjectId,
        String conflictingBidId,
        String conflictingReferenceLabel,
        LocalDate conflictStart,
        LocalDate conflictEnd,
        ValidationSeverity severity,
        String status,
        String explanation
    ) {}

    public record VendorEquipmentAssetDto(
        String id,
        String vendorId,
        String equipmentCode,
        String equipmentName,
        String equipmentCategory,
        String registrationOrSerial,
        EquipmentOwnershipType ownershipType,
        boolean ownershipVerified,
        String verificationDocumentRef,
        EquipmentAvailabilityStatus availabilityStatus,
        String currentProjectId,
        String currentProjectName,
        LocalDate committedFrom,
        LocalDate committedUntil
    ) {}

    public record CreateEquipmentAssetRequest(
        String vendorId,
        String equipmentName,
        String equipmentCategory,
        String registrationOrSerial,
        EquipmentOwnershipType ownershipType,
        Boolean ownershipVerified,
        String verificationDocumentRef
    ) {}

    public record ContractorReputationDto(
        String contractorId,
        String contractorCode,
        String companyName,
        String vendorStatus,
        String historyAvailabilityStatus,
        int totalAssociatedProjects,
        int totalWorkAssignments,
        int completedAssignments,
        BigDecimal onTimeCompletionRatePct,
        int completedQualityAssessments,
        int passedQualityAssessments,
        BigDecimal averageQualityScorePct,
        int totalCorrectiveActions,
        int openCorrectiveActions,
        int recordedWorkerIncidents,
        int verifiedApprovedWorkers,
        int verifiedEquipmentAssets,
        List<HistoricalProjectRecordDto> supportingProjectRecords,
        String explainableSummary
    ) {}

    public record HistoricalProjectRecordDto(
        String projectId,
        String projectCode,
        String projectName,
        String projectStatus,
        long assignmentsTotal,
        long assignmentsCompleted,
        long reworkCount,
        BigDecimal latestQualityScore
    ) {}
}
