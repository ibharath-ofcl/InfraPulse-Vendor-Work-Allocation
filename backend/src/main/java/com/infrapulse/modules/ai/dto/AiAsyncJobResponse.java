package com.infrapulse.modules.ai.dto;

import com.infrapulse.modules.ai.entity.AiAsyncJob;
import com.infrapulse.modules.ai.model.AiAsyncJobStatus;

import java.time.Instant;

public record AiAsyncJobResponse(
    String id,
    String jobCode,
    String jobType,
    String targetEntityId,
    String projectId,
    AiAsyncJobStatus status,
    String resultEntityId,
    String resultSummary,
    String errorMessage,
    Instant createdAt,
    Instant startedAt,
    Instant completedAt
) {
    public static AiAsyncJobResponse fromEntity(AiAsyncJob j) {
        return new AiAsyncJobResponse(
            j.getId(),
            j.getJobCode(),
            j.getJobType(),
            j.getTargetEntityId(),
            j.getProjectId(),
            j.getStatus(),
            j.getResultEntityId(),
            j.getResultSummary(),
            j.getErrorMessage(),
            j.getCreatedAt(),
            j.getStartedAt(),
            j.getCompletedAt()
        );
    }
}
