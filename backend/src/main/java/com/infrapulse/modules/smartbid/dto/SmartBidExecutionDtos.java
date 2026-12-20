package com.infrapulse.modules.smartbid.dto;

import com.infrapulse.modules.smartbid.enums.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public class SmartBidExecutionDtos {

    public record CommitteeAssignRequest(
        @NotBlank String userId,
        @NotNull CommitteeRole committeeRole,
        String permissions
    ) {}

    public record CommitteeCoiRequest(
        boolean conflictOfInterestDeclared,
        String coiDeclarationNotes
    ) {}

    public record CommitteeMemberDto(
        String id,
        String userId,
        String userName,
        String userEmail,
        String userRole,
        CommitteeRole committeeRole,
        boolean conflictOfInterestDeclared,
        String coiDeclarationNotes,
        Instant coiDeclaredAt,
        Instant assignedAt
    ) {}

    public record CriterionOverrideRequest(
        @NotBlank String criterionId,
        @NotNull @DecimalMin("0.0") @DecimalMax("100.0") BigDecimal evaluatorScore,
        String remarks,
        String evidenceReference
    ) {}

    public record TechnicalEvaluationRequest(
        @NotNull EvaluationDecision decision,
        String remarks,
        boolean overrideApplied,
        String overrideReason,
        @Valid List<CriterionOverrideRequest> criterionOverrides
    ) {}

    public record FinancialEvaluationRequest(
        @NotNull EvaluationDecision decision,
        String remarks,
        BigDecimal overrideFinancialScore,
        String overrideReason
    ) {}

    public record FinancialOpeningRequest(
        @NotBlank String remarks
    ) {}

    public record BidEvaluationDto(
        String id,
        String bidId,
        EnvelopeType evaluationStage,
        String evaluatorId,
        String evaluatorName,
        String evaluatorRole,
        BigDecimal totalScore,
        EvaluationDecision decision,
        String remarks,
        boolean overrideApplied,
        String overrideReason,
        Instant evaluatedAt,
        List<SmartBidIntelligenceDtos.ExplainableCriterionDto> criterionScores
    ) {}

    public record AwardRecommendationRequest(
        @NotBlank String recommendedBidId,
        @NotBlank String justification
    ) {}

    public record FinalAwardDecisionRequest(
        @NotBlank String selectedBidId,
        @NotNull AwardDecisionStatus decision,
        @NotBlank String justification,
        String linkExistingProjectId
    ) {}

    public record TenderAwardDto(
        String id,
        String awardNumber,
        String tenderId,
        String tenderNumber,
        String tenderTitle,
        String winningBidId,
        String winningBidNumber,
        String recommendedBidId,
        String contractorId,
        String contractorName,
        BigDecimal approvedAmount,
        String currency,
        String approvingAuthorityId,
        String approvingAuthorityName,
        boolean differsFromRecommendation,
        String justification,
        AwardDecisionStatus status,
        Instant recommendedAt,
        Instant awardedAt,
        String executionBaselineId,
        String linkedProjectId,
        String linkedAgreementId
    ) {}

    public record ExecutionPromiseTrackerDto(
        String baselineId,
        String awardId,
        String awardNumber,
        String tenderId,
        String tenderNumber,
        String projectId,
        String projectCode,
        String projectName,
        String contractorId,
        String contractorName,
        String vendorAgreementId,
        String vendorAgreementCode,
        BigDecimal promisedAmount,
        BigDecimal contractAgreementValue,
        Integer promisedDurationDays,
        Long actualElapsedDays,
        Integer promisedWorkers,
        Integer actualVerifiedAssignedWorkers,
        Integer promisedEngineers,
        Integer promisedSupervisors,
        Integer promisedExcavators,
        Integer actualCommittedExcavators,
        Integer promisedEquipmentTotal,
        Integer actualCommittedEquipmentTotal,
        Integer promisedMilestones,
        Integer actualProjectMilestones,
        Integer completedProjectMilestones,
        Long totalQualityAssessments,
        Long passedQualityAssessments,
        Long openCorrectiveActions,
        List<ExecutionDeviationDto> deviations,
        Instant approvedAt
    ) {}

    public record ExecutionDeviationDto(
        String id,
        String deviationCode,
        String projectId,
        String baselineId,
        DeviationType deviationType,
        String promisedValue,
        String actualValue,
        BigDecimal variancePct,
        DeviationSeverity severity,
        String evidenceReference,
        String explanation,
        String reviewStatus,
        String pmInvestigationNotes,
        String reviewedByName,
        Instant recordedAt
    ) {}

    public record RecordExecutionDeviationRequest(
        @NotNull DeviationType deviationType,
        @NotBlank String promisedValue,
        @NotBlank String actualValue,
        @NotNull DeviationSeverity severity,
        String evidenceReference,
        @NotBlank String explanation
    ) {}

    public record InvestigateDeviationRequest(
        @NotBlank String reviewStatus,
        @NotBlank String pmInvestigationNotes
    ) {}

    public record SmartBidDashboardOverviewDto(
        long totalTenders,
        long draftTenders,
        long openTenders,
        long closedTenders,
        long underEvaluationTenders,
        long awardedTenders,
        long totalSubmittedBids,
        BigDecimal averageBidsPerTender,
        BigDecimal totalAwardedContractValue,
        long pendingTechnicalEvaluations,
        long resourceConflictsCount,
        long openClarificationsCount,
        long openAnomaliesCount,
        long activeBaselinesCount,
        long openDeviationsCount,
        List<Map<String, Object>> recentActivity,
        List<String> procurementInsights
    ) {}

    public record SmartBidAnalyticsDto(
        List<ChartPointDto> tenderStatusDistribution,
        List<ChartPointDto> bidsOverTime,
        List<ChartPointDto> contractorParticipation,
        List<Map<String, Object>> priceComparison,
        List<ChartPointDto> technicalQualificationDistribution,
        List<ChartPointDto> resourceAvailabilitySummary,
        List<ChartPointDto> tenderAwardDistribution,
        List<Map<String, Object>> plannedVsActualExecution
    ) {}

    public record ChartPointDto(String label, BigDecimal value, String category) {}

    public record TenderAuditEventDto(
        String id,
        String tenderId,
        String bidId,
        String actorName,
        String actorRole,
        String action,
        String eventData,
        String previousHash,
        String currentHash,
        Long sequenceNumber,
        Instant createdAt
    ) {}
}
