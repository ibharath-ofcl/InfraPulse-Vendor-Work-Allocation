package com.infrapulse.modules.ai.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.ApiException;
import com.infrapulse.common.tx.TransactionHelper;
import com.infrapulse.modules.ai.client.AiInferenceClient;
import com.infrapulse.modules.ai.dto.*;
import com.infrapulse.modules.ai.entity.AiAsyncJob;
import com.infrapulse.modules.ai.entity.AiDetectionResult;
import com.infrapulse.modules.ai.entity.AiImageQualityResult;
import com.infrapulse.modules.ai.entity.AiInferenceResult;
import com.infrapulse.modules.ai.model.AiAsyncJobStatus;
import com.infrapulse.modules.ai.model.AiProcessingStatus;
import com.infrapulse.modules.ai.model.InferenceType;
import com.infrapulse.modules.ai.repository.AiAsyncJobRepository;
import com.infrapulse.modules.ai.repository.AiDetectionRepository;
import com.infrapulse.modules.ai.repository.AiImageQualityRepository;
import com.infrapulse.modules.ai.repository.AiInferenceRepository;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.evidence.entity.WorkEvidence;
import com.infrapulse.modules.evidence.repository.WorkEvidenceRepository;
import com.infrapulse.modules.evidence.storage.EvidenceStorageService;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.security.TenantAccessGuard;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.time.Instant;
import java.time.Year;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AiProcessingService {

    private static final Logger log = LoggerFactory.getLogger(AiProcessingService.class);

    private final AiInferenceRepository inferenceRepository;
    private final AiDetectionRepository detectionRepository;
    private final AiImageQualityRepository imageQualityRepository;
    private final WorkEvidenceRepository evidenceRepository;
    private final EvidenceStorageService storageService;
    private final AiInferenceClient aiInferenceClient;
    private final VendorRepository vendorRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private TenantAccessGuard tenantAccessGuard;
    private TransactionHelper transactionHelper;
    private AiAsyncJobRepository asyncJobRepository;
    private AiAsyncJobRunner asyncJobRunner;

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Autowired(required = false)
    public void setAsyncComponents(
            TransactionHelper transactionHelper,
            AiAsyncJobRepository asyncJobRepository,
            AiAsyncJobRunner asyncJobRunner) {
        this.transactionHelper = transactionHelper;
        this.asyncJobRepository = asyncJobRepository;
        this.asyncJobRunner = asyncJobRunner;
    }

    public AiProcessingService(
            AiInferenceRepository inferenceRepository,
            AiDetectionRepository detectionRepository,
            AiImageQualityRepository imageQualityRepository,
            WorkEvidenceRepository evidenceRepository,
            EvidenceStorageService storageService,
            AiInferenceClient aiInferenceClient,
            VendorRepository vendorRepository,
            AuditService auditService,
            ObjectMapper objectMapper) {
        this.inferenceRepository = inferenceRepository;
        this.detectionRepository = detectionRepository;
        this.imageQualityRepository = imageQualityRepository;
        this.evidenceRepository = evidenceRepository;
        this.storageService = storageService;
        this.aiInferenceClient = aiInferenceClient;
        this.vendorRepository = vendorRepository;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    private record PreparedInference(String inferenceId, String storageKey, String originalFileName) {}

    public AiInferenceResponse analyzeEvidence(String evidenceId, User currentUser) {
        // Phase 1 (short TX): verify access, generate code, create PROCESSING record and release JDBC connection
        PreparedInference prepared = executeWriteTx(() -> {
            WorkEvidence evidence = evidenceRepository.findByIdAndIsDeletedFalse(evidenceId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "WorkEvidence not found with id: " + evidenceId));
            validateEvidenceAccess(evidence, currentUser);

            Long seq = inferenceRepository.getNextInferenceSequence();
            if (seq == null) {
                seq = 1L;
            }
            String inferenceCode = String.format("INF-AI-%d-%06d", Year.now().getValue(), seq);

            AiInferenceResult inference = new AiInferenceResult();
            inference.setInferenceCode(inferenceCode);
            inference.setEvidence(evidence);
            inference.setProject(evidence.getProject());
            inference.setAssignment(evidence.getWorkAssignment());
            inference.setModelId("infrapulse-cv-v1");
            inference.setModelVersion("1.0.0");
            inference.setInferenceType(InferenceType.FULL_ANALYSIS);
            inference.setProcessingStatus(AiProcessingStatus.PROCESSING);
            inference.setStartedAt(Instant.now());
            inference.setCreatedBy(currentUser);
            inference = inferenceRepository.save(inference);

            return new PreparedInference(inference.getId(), evidence.getStorageKey(), evidence.getOriginalFileName());
        });

        try {
            // Non-transactional storage read + blocking FastAPI CV call (0 DB connections held)
            byte[] imageBytes;
            try {
                Resource resource = storageService.retrieve(prepared.storageKey());
                imageBytes = resource.getContentAsByteArray();
            } catch (IOException e) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read evidence image from storage: " + e.getMessage());
            }

            if (imageBytes == null || imageBytes.length == 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Original evidence image binary is empty.");
            }

            AiInferenceClient.AiRawAnalysisResult rawResult = aiInferenceClient.analyzeImage(
                    imageBytes, prepared.originalFileName(), evidenceId
            );

            // Phase 2 (short TX): persist quality/detections, mark COMPLETED, return response DTO
            return executeWriteTx(() -> {
                AiInferenceResult inference = inferenceRepository.findById(prepared.inferenceId())
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inference record missing: " + prepared.inferenceId()));

                if (rawResult.imageQuality != null) {
                    String warningsJson = null;
                    try {
                        warningsJson = objectMapper.writeValueAsString(rawResult.imageQuality.getWarnings());
                    } catch (JsonProcessingException ignored) {}

                    AiImageQualityResult qualityEntity = new AiImageQualityResult();
                    qualityEntity.setInference(inference);
                    qualityEntity.setResolutionWidth(rawResult.imageQuality.getResolutionWidth());
                    qualityEntity.setResolutionHeight(rawResult.imageQuality.getResolutionHeight());
                    qualityEntity.setBlurScore(rawResult.imageQuality.getBlurScore());
                    qualityEntity.setBrightnessScore(rawResult.imageQuality.getBrightnessScore());
                    qualityEntity.setContrastScore(rawResult.imageQuality.getContrastScore());
                    qualityEntity.setQualityStatus(rawResult.imageQuality.getQualityStatus());
                    qualityEntity.setWarningsJson(warningsJson);

                    qualityEntity = imageQualityRepository.save(qualityEntity);
                    inference.setImageQuality(qualityEntity);
                }

                List<AiDetectionResult> detectionEntities = new ArrayList<>();
                if (rawResult.detections != null) {
                    for (AiDetectionDto d : rawResult.detections) {
                        String bbJson = "{}";
                        try {
                            bbJson = objectMapper.writeValueAsString(d.getBoundingBox());
                        } catch (JsonProcessingException ignored) {}

                        AiDetectionResult detEntity = new AiDetectionResult();
                        detEntity.setInference(inference);
                        detEntity.setClassId(d.getClassId());
                        detEntity.setClassLabel(d.getClassLabel());
                        detEntity.setConfidence(d.getConfidence());
                        detEntity.setBoundingBoxJson(bbJson);
                        detEntity.setSegmentationReference(d.getSegmentationReference());
                        detectionEntities.add(detEntity);
                    }
                    detectionEntities = detectionRepository.saveAll(detectionEntities);
                }
                if (inference.getDetections() == null) {
                    inference.setDetections(new ArrayList<>(detectionEntities));
                } else {
                    inference.getDetections().clear();
                    inference.getDetections().addAll(detectionEntities);
                }

                inference.setProcessingStatus(AiProcessingStatus.COMPLETED);
                inference.setCompletedAt(Instant.now());
                inference.setProcessingDurationMs(rawResult.durationMs);
                inference = inferenceRepository.save(inference);

                auditService.logEvent(
                        currentUser,
                        "AI_INFERENCE_COMPLETED",
                        "AiInference",
                        inference.getId(),
                        "AI computer vision analysis completed: code=" + inference.getInferenceCode() +
                                ", detections=" + detectionEntities.size(),
                        null
                );

                return mapToResponse(inference, rawResult.unsupportedCategories, rawResult.warnings);
            });

        } catch (ApiException e) {
            markInferenceFailed(prepared.inferenceId(), currentUser, e.getMessage());
            throw e;
        } catch (Exception e) {
            log.error("AI inference pipeline failed for evidenceId={}: {}", evidenceId, e.getMessage());
            markInferenceFailed(prepared.inferenceId(), currentUser, e.getMessage());
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "AI inference execution failed: " + e.getMessage());
        }
    }

    public AiAsyncJobResponse submitAsyncAnalysis(String evidenceId, User currentUser) {
        if (asyncJobRepository == null || asyncJobRunner == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Async AI executor is not configured.");
        }
        AiAsyncJob savedJob = executeWriteTx(() -> {
            WorkEvidence evidence = evidenceRepository.findByIdAndIsDeletedFalse(evidenceId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "WorkEvidence not found with id: " + evidenceId));
            validateEvidenceAccess(evidence, currentUser);

            Long seq = asyncJobRepository.getNextJobSequence();
            long seqVal = seq != null ? seq : System.currentTimeMillis() % 1_000_000L;

            AiAsyncJob job = new AiAsyncJob();
            job.setJobCode(String.format("AIJ-%d-%06d", Year.now().getValue(), seqVal));
            job.setJobType("EVIDENCE_CV_ANALYSIS");
            job.setTargetEntityId(evidence.getId());
            job.setProjectId(evidence.getProject() != null ? evidence.getProject().getId() : null);
            job.setRequestedByUserId(currentUser != null ? currentUser.getId() : null);
            job.setStatus(AiAsyncJobStatus.PENDING);
            return asyncJobRepository.save(job);
        });

        asyncJobRunner.runEvidenceAnalysisJob(savedJob.getId(), evidenceId, currentUser);
        return AiAsyncJobResponse.fromEntity(savedJob);
    }

    @Transactional(readOnly = true)
    public AiAsyncJobResponse getAsyncJobStatus(String jobId, User currentUser) {
        if (asyncJobRepository == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Async AI job tracking unavailable.");
        }
        AiAsyncJob job = asyncJobRepository.findById(jobId)
                .or(() -> asyncJobRepository.findByJobCode(jobId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AI async job not found: " + jobId));
        if (currentUser != null && currentUser.getRole() != UserRole.PLATFORM_ADMIN && currentUser.getRole() != UserRole.FIELD_ENGINEER) {
            if (currentUser.getRole() == UserRole.VENDOR) {
                WorkEvidence ev = evidenceRepository.findByIdAndIsDeletedFalse(job.getTargetEntityId()).orElse(null);
                if (ev != null) {
                    validateEvidenceAccess(ev, currentUser);
                } else if (!currentUser.getId().equals(job.getRequestedByUserId())) {
                    throw new AccessDeniedException("Access denied to AI job status.");
                }
            } else if (job.getProjectId() != null && tenantAccessGuard != null) {
                tenantAccessGuard.assertCanAccessProjectId(job.getProjectId(), currentUser, true, false);
            }
        }
        return AiAsyncJobResponse.fromEntity(job);
    }

    private void markInferenceFailed(String inferenceId, User currentUser, String errorMessage) {
        executeWriteTx(() -> {
            inferenceRepository.findById(inferenceId).ifPresent(inference -> {
                inference.setProcessingStatus(AiProcessingStatus.FAILED);
                inference.setCompletedAt(Instant.now());
                inference.setErrorCode("INFERENCE_ERROR");
                inference.setErrorMessage(errorMessage);
                inferenceRepository.save(inference);
                auditService.logEvent(
                        currentUser,
                        "AI_INFERENCE_FAILED",
                        "AiInference",
                        inference.getId(),
                        "AI computer vision analysis failed: " + errorMessage,
                        errorMessage
                );
            });
            return null;
        });
    }

    private <T> T executeWriteTx(java.util.function.Supplier<T> supplier) {
        return transactionHelper != null ? transactionHelper.write(supplier) : supplier.get();
    }

    @Transactional(readOnly = true)
    public List<AiInferenceResponse> getEvidenceInferences(String evidenceId, User currentUser) {
        WorkEvidence evidence = evidenceRepository.findByIdAndIsDeletedFalse(evidenceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "WorkEvidence not found with id: " + evidenceId));

        validateEvidenceAccess(evidence, currentUser);

        List<AiInferenceResult> list = inferenceRepository.findByEvidenceIdOrderByCreatedAtDesc(evidenceId);
        return list.stream().map(inf -> mapToResponse(inf, null, null)).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public AiInferenceResponse getInferenceById(String inferenceId, User currentUser) {
        AiInferenceResult inference = inferenceRepository.findById(inferenceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AiInference not found with id: " + inferenceId));

        validateEvidenceAccess(inference.getEvidence(), currentUser);

        return mapToResponse(inference, null, null);
    }

    public List<AiModelMetadataDto> getAvailableModels() {
        return aiInferenceClient.getAvailableModels();
    }

    private void validateEvidenceAccess(WorkEvidence evidence, User currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Authentication required");
        }
        if (currentUser.getRole() == UserRole.PLATFORM_ADMIN || currentUser.getRole() == UserRole.FIELD_ENGINEER) {
            return;
        }
        if (currentUser.getRole() == UserRole.PROJECT_MANAGER) {
            if (tenantAccessGuard != null) {
                tenantAccessGuard.assertCanAccessProject(evidence.getProject(), currentUser, true, false);
                return;
            }
            if (evidence.getProject() == null
                    || evidence.getProject().getProjectManager() == null
                    || !evidence.getProject().getProjectManager().getId().equals(currentUser.getId())) {
                throw new AccessDeniedException("Project Managers cannot access AI analysis for unassigned projects.");
            }
            return;
        }
        if (currentUser.getRole() == UserRole.VENDOR) {
            var vendor = vendorRepository.findByUserId(currentUser.getId())
                    .orElseThrow(() -> new AccessDeniedException("Vendor profile not linked to user account."));
            if (evidence.getVendor() == null || !evidence.getVendor().getId().equals(vendor.getId())) {
                throw new AccessDeniedException("Vendor isolation: You are not authorized to access this evidence.");
            }
            return;
        }
        throw new AccessDeniedException("Access denied for role: " + currentUser.getRole());
    }

    public AiInferenceResponse mapToResponse(AiInferenceResult inference, List<String> unsupported, List<String> warnings) {
        AiImageQualityDto qualityDto = null;
        if (inference.getImageQuality() != null) {
            AiImageQualityResult q = inference.getImageQuality();
            List<String> qWarnings = new ArrayList<>();
            if (q.getWarningsJson() != null) {
                try {
                    qWarnings = objectMapper.readValue(q.getWarningsJson(), List.class);
                } catch (Exception ignored) {}
            }
            qualityDto = new AiImageQualityDto(
                    q.getResolutionWidth(),
                    q.getResolutionHeight(),
                    q.getBlurScore(),
                    q.getBrightnessScore(),
                    q.getContrastScore(),
                    q.getQualityStatus(),
                    qWarnings
            );
        }

        List<AiDetectionDto> detectionDtos = new ArrayList<>();
        if (inference.getDetections() != null) {
            for (AiDetectionResult d : inference.getDetections()) {
                BoundingBoxDto bb = null;
                if (d.getBoundingBoxJson() != null) {
                    try {
                        bb = objectMapper.readValue(d.getBoundingBoxJson(), BoundingBoxDto.class);
                    } catch (Exception ignored) {}
                }
                detectionDtos.add(new AiDetectionDto(
                        d.getId(),
                        d.getClassId(),
                        d.getClassLabel(),
                        d.getConfidence(),
                        bb,
                        d.getSegmentationReference()
                ));
            }
        }

        if (unsupported == null) {
            unsupported = Arrays.asList(
                    "Trench depth (REQUIRES_PHYSICAL_MEASUREMENT_OR_HUMAN_VERIFICATION)",
                    "Underground cable installation depth (REQUIRES_PHYSICAL_MEASUREMENT_OR_HUMAN_VERIFICATION)",
                    "Backfill soil compaction level (REQUIRES_PHYSICAL_MEASUREMENT_OR_HUMAN_VERIFICATION)",
                    "Asphalt layer thickness (REQUIRES_PHYSICAL_MEASUREMENT_OR_HUMAN_VERIFICATION)"
            );
        }

        AiInferenceResponse res = new AiInferenceResponse();
        res.setId(inference.getId());
        res.setInferenceCode(inference.getInferenceCode());
        res.setEvidenceId(inference.getEvidence().getId());
        res.setEvidenceCode(inference.getEvidence().getEvidenceCode());
        res.setProjectId(inference.getProject().getId());
        res.setAssignmentId(inference.getAssignment().getId());
        res.setModelId(inference.getModelId());
        res.setModelVersion(inference.getModelVersion());
        res.setInferenceType(inference.getInferenceType().name());
        res.setProcessingStatus(inference.getProcessingStatus().name());
        res.setStartedAt(inference.getStartedAt());
        res.setCompletedAt(inference.getCompletedAt());
        res.setProcessingDurationMs(inference.getProcessingDurationMs());
        res.setImageQuality(qualityDto);
        res.setDetections(detectionDtos);
        res.setTotalDetections(detectionDtos.size());
        res.setUnsupportedCategories(unsupported);
        res.setWarnings(warnings != null ? warnings : Collections.emptyList());
        res.setErrorCode(inference.getErrorCode());
        res.setErrorMessage(inference.getErrorMessage());
        res.setCreatedAt(inference.getCreatedAt());

        return res;
    }
}
