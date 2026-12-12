package com.infrapulse.modules.commandcenter.dto;

import java.math.BigDecimal;

public record CommandRoleSectionDto(
    String role,
    String focusTitle,
    String focusDescription,
    long pendingManagerApprovals,
    long securityAuditAlertsCount,
    long suspendedWorkersCount,
    long vendorAvailableWorkers,
    long vendorAssignedWorkers,
    long fieldEvidenceSubmittedCount,
    long milestonesAwaitingFinancialReview,
    long approvedPaymentAuthorizations,
    BigDecimal authorizedExpenditureTotal,
    BigDecimal disbursedExpenditureTotal,
    long pendingPaymentRequestsCount
) {}
