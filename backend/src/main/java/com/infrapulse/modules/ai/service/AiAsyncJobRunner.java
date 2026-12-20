package com.infrapulse.modules.ai.service;

import com.infrapulse.common.tx.TransactionHelper;
import com.infrapulse.modules.ai.dto.AiInferenceResponse;
import com.infrapulse.modules.ai.entity.AiAsyncJob;
import com.infrapulse.modules.ai.model.AiAsyncJobStatus;
import com.infrapulse.modules.ai.repository.AiAsyncJobRepository;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.observability.InfraPulseMetricsRecorder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
public class AiAsyncJobRunner {

    private static final Logger log = LoggerFactory.getLogger(AiAsyncJobRunner.class);

    private final AiAsyncJobRepository jobRepository;
    private final AiProcessingService aiProcessingService;
    private final TransactionHelper transactionHelper;
    private InfraPulseMetricsRecorder metricsRecorder;

    @Autowired(required = false)
    public void setMetricsRecorder(InfraPulseMetricsRecorder metricsRecorder) {
        this.metricsRecorder = metricsRecorder;
    }

    public AiAsyncJobRunner(
        AiAsyncJobRepository jobRepository,
        @Lazy AiProcessingService aiProcessingService,
        TransactionHelper transactionHelper
    ) {
        this.jobRepository = jobRepository;
        this.aiProcessingService = aiProcessingService;
        this.transactionHelper = transactionHelper;
    }

    @Async("aiTaskExecutor")
    public void runEvidenceAnalysisJob(String jobId, String evidenceId, User actor) {
        long startedNs = System.nanoTime();
        transactionHelper.writeVoid(() -> jobRepository.findById(jobId).ifPresent(job -> {
            job.setStatus(AiAsyncJobStatus.PROCESSING);
            job.setStartedAt(Instant.now());
            jobRepository.save(job);
        }));

        try {
            AiInferenceResponse result = aiProcessingService.analyzeEvidence(evidenceId, actor);
            transactionHelper.writeVoid(() -> jobRepository.findById(jobId).ifPresent(job -> {
                job.setStatus(AiAsyncJobStatus.COMPLETED);
                job.setResultEntityId(result.getId());
                job.setResultSummary("Completed AI analysis " + result.getInferenceCode()
                    + " (" + result.getTotalDetections() + " detections)");
                job.setCompletedAt(Instant.now());
                jobRepository.save(job);
            }));
            if (metricsRecorder != null) {
                metricsRecorder.recordAiAsyncJob("COMPLETED", (System.nanoTime() - startedNs) / 1_000_000L);
            }
        } catch (Exception ex) {
            log.error("Async AI evidence analysis failed for job {} evidence {}: {}", jobId, evidenceId, ex.getMessage());
            String safeErr = ex.getMessage() != null && ex.getMessage().length() > 500
                ? ex.getMessage().substring(0, 500)
                : ex.getMessage();
            transactionHelper.writeVoid(() -> jobRepository.findById(jobId).ifPresent(job -> {
                job.setStatus(AiAsyncJobStatus.FAILED);
                job.setErrorMessage(safeErr);
                job.setCompletedAt(Instant.now());
                jobRepository.save(job);
            }));
            if (metricsRecorder != null) {
                metricsRecorder.recordAiAsyncJob("FAILED", (System.nanoTime() - startedNs) / 1_000_000L);
            }
        }
    }
}
