package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.common.tx.TransactionHelper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.evidence.model.GeofenceStatus;
import com.infrapulse.modules.evidence.service.GeofenceVerificationService;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.client.WorkerKycClient;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.HashUtil;
import com.infrapulse.security.TenantAccessGuard;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkerKycService {

    private static final Logger log = LoggerFactory.getLogger(WorkerKycService.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int MAX_SELFIE_FRAMES = 12;
    private static final Set<String> ALLOWED_IMAGE_MIME_TYPES = Set.of(
        "image/jpeg", "image/jpg", "image/png", "image/webp"
    );

    private static final String DEFAULT_PURPOSE_NOTICE =
        "InfraPulse captures one government ID photograph and short live selfie challenge frames solely to confirm your identity, liveness, and work-zone presence prior to shift authorization.";
    private static final String DEFAULT_PROCESSING_SERVICE = "InfraPulse Worker KYC Service (Local CPU Pipeline)";
    private static final String DEFAULT_ALTERNATIVE_NOTICE =
        "If automated verification fails, is inconclusive (e.g., low lighting or weak GPS), or if you opt for manual review, report to your authorized Field Engineer or Project Manager for manual document and physical identity verification.";
    private static final String DEFAULT_REVIEW_PROCESS =
        "Workers may contest any inconclusive or failed result through their Vendor Coordinator or Project Manager; supervisors record a documented decision in the WorkerTrust audit ledger.";

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerIdentityVerificationRepository verificationRepository;
    private final WorkerCertificationRepository certificationRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;
    private final WorkerTrustPolicyRepository policyRepository;
    private final WorkerShiftRepository shiftRepository;
    private final WorkerVerificationConsentRepository consentRepository;
    private final WorkerVerificationChallengeRepository challengeRepository;
    private final WorkerKycSessionRepository sessionRepository;
    private final WorkerKycAttemptRepository attemptRepository;
    private final WorkerKycResultRepository resultRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final VendorRepository vendorRepository;
    private final WorkerService workerService;
    private final GeofenceVerificationService geofenceVerificationService;
    private final WorkerKycClient workerKycClient;
    private final AuditService auditService;

    private WorkerNotificationService notificationService;
    private WorkerAuthorizationService authorizationService;
    private WorkerShiftAuthorizationRepository authorizationRepository;
    private WorkerVerificationAuditEventRepository verificationAuditRepository;
    private WorkerVerificationAuditService verificationAuditService;
    private TenantAccessGuard tenantAccessGuard;
    private TransactionHelper transactionHelper;
    private com.infrapulse.observability.InfraPulseMetricsRecorder metricsRecorder;

    @Autowired(required = false)
    public void setMetricsRecorder(com.infrapulse.observability.InfraPulseMetricsRecorder metricsRecorder) {
        this.metricsRecorder = metricsRecorder;
    }

    @Value("${worker-kyc.max-image-size-mb:10}")
    private int maxImageSizeMb = 10;

    public WorkerKycService(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerIdentityVerificationRepository verificationRepository,
        WorkerCertificationRepository certificationRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerAccessSuspensionRepository suspensionRepository,
        WorkerTrustPolicyRepository policyRepository,
        WorkerShiftRepository shiftRepository,
        WorkerVerificationConsentRepository consentRepository,
        WorkerVerificationChallengeRepository challengeRepository,
        WorkerKycSessionRepository sessionRepository,
        WorkerKycAttemptRepository attemptRepository,
        WorkerKycResultRepository resultRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        VendorRepository vendorRepository,
        WorkerService workerService,
        GeofenceVerificationService geofenceVerificationService,
        WorkerKycClient workerKycClient,
        AuditService auditService
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.verificationRepository = verificationRepository;
        this.certificationRepository = certificationRepository;
        this.assignmentRepository = assignmentRepository;
        this.suspensionRepository = suspensionRepository;
        this.policyRepository = policyRepository;
        this.shiftRepository = shiftRepository;
        this.consentRepository = consentRepository;
        this.challengeRepository = challengeRepository;
        this.sessionRepository = sessionRepository;
        this.attemptRepository = attemptRepository;
        this.resultRepository = resultRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.vendorRepository = vendorRepository;
        this.workerService = workerService;
        this.geofenceVerificationService = geofenceVerificationService;
        this.workerKycClient = workerKycClient;
        this.auditService = auditService;
    }

    @Autowired(required = false)
    public void setNotificationService(WorkerNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Autowired(required = false)
    public void setAuthorizationService(WorkerAuthorizationService authorizationService) {
        this.authorizationService = authorizationService;
    }

    @Autowired(required = false)
    public void setAuthorizationRepository(WorkerShiftAuthorizationRepository authorizationRepository) {
        this.authorizationRepository = authorizationRepository;
    }

    @Autowired(required = false)
    public void setVerificationAuditRepository(WorkerVerificationAuditEventRepository verificationAuditRepository) {
        this.verificationAuditRepository = verificationAuditRepository;
    }

    @Autowired(required = false)
    public void setVerificationAuditService(WorkerVerificationAuditService verificationAuditService) {
        this.verificationAuditService = verificationAuditService;
    }

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Autowired(required = false)
    public void setTransactionHelper(TransactionHelper transactionHelper) {
        this.transactionHelper = transactionHelper;
    }

    public PythonKycHealthDto getServiceHealth() {
        return workerKycClient.checkHealth();
    }

    @Transactional(readOnly = true)
    public KycEligibilityResponse checkEligibility(
        String workerIdOrCode,
        String projectId,
        String workZoneId,
        String shiftId,
        User currentUser
    ) {
        Worker worker = resolveWorker(workerIdOrCode);
        workerService.assertVendorOwnershipIfVendor(worker, currentUser);

        Project project = projectRepository.findById(projectId)
            .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + projectId));
        WorkZone workZone = workZoneRepository.findById(workZoneId)
            .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + workZoneId));
        WorkerShift shift = resolveShift(shiftId);

        WorkerTrustPolicy policy = getPolicy();
        EligibilityEvaluation eval = evaluateEligibility(worker, project, workZone, shift, policy);
        return eval.toResponse(worker, project, workZone, shift);
    }

    @Transactional(readOnly = true)
    public KycConsentNoticeResponse getConsentNotice(String workerIdOrCode, User currentUser) {
        WorkerTrustPolicy policy = getPolicy();
        boolean granted = false;
        Instant latestConsentedAt = null;

        if (workerIdOrCode != null && !workerIdOrCode.isBlank()) {
            Worker worker = resolveWorker(workerIdOrCode);
            workerService.assertVendorOwnershipIfVendor(worker, currentUser);
            Optional<WorkerVerificationConsent> activeConsent = findLatestValidConsent(worker.getId());
            if (activeConsent.isPresent()) {
                granted = true;
                latestConsentedAt = activeConsent.get().getConsentedAt();
            }
        }

        String retention = String.format(
            "Transient in-memory / temporary buffer retention is %d seconds; raw ID images and selfie frames are immediately purged after scoring and never stored permanently.",
            policy.getKycTempRetentionSeconds()
        );

        return new KycConsentNoticeResponse(
            policy.getKycPolicyVersion(),
            DEFAULT_PURPOSE_NOTICE,
            List.of(
                "ID document front photograph (for OCR printed reference extraction and portrait comparison)",
                "Short live selfie frames (for challenge liveness and facial similarity check)",
                "Masked document reference and model confidence scores",
                "Optional device GPS latitude, longitude, and accuracy for work-zone geofencing"
            ),
            DEFAULT_PROCESSING_SERVICE,
            retention,
            List.of("Authorized Field Engineer", "Assigned Project Manager", "Worker's Vendor Coordinator", "Platform Admin"),
            DEFAULT_REVIEW_PROCESS,
            DEFAULT_ALTERNATIVE_NOTICE,
            granted,
            latestConsentedAt
        );
    }

    @Transactional
    public KycConsentResponse recordConsent(String workerIdOrCode, RecordKycConsentRequest request, User currentUser) {
        Worker worker = resolveWorker(workerIdOrCode);
        workerService.assertVendorOwnershipIfVendor(worker, currentUser);

        if (request == null || !Boolean.TRUE.equals(request.consentConfirmed())) {
            throw new BadRequestException("Informed consent confirmation must be explicitly accepted before biometric processing.");
        }

        WorkerTrustPolicy policy = getPolicy();
        String policyVersion = (request.policyVersion() != null && !request.policyVersion().isBlank())
            ? request.policyVersion().trim()
            : policy.getKycPolicyVersion();

        WorkerVerificationConsent consent = new WorkerVerificationConsent();
        consent.setWorker(worker);
        consent.setPolicyVersion(policyVersion);
        consent.setConsentStatus("GRANTED");
        consent.setPurposeNotice(DEFAULT_PURPOSE_NOTICE);
        consent.setProcessingService(DEFAULT_PROCESSING_SERVICE);
        consent.setRetentionDisclosure(String.format(
            "Temporary media retention: %ds; raw frames discarded after scoring.",
            policy.getKycTempRetentionSeconds()
        ));
        consent.setAlternativeMethodNotice(DEFAULT_ALTERNATIVE_NOTICE);
        consent.setRecordedBy(currentUser);
        WorkerVerificationConsent saved = consentRepository.save(consent);

        auditService.recordEvent(
            currentUser != null ? currentUser.getId() : null,
            "WORKER_KYC_CONSENT_GRANTED",
            "WORKER_KYC_CONSENT",
            worker.getId(),
            "Recorded DPDP pre-shift KYC biometric consent (" + policyVersion + ") for worker " + worker.getWorkerCode(),
            "WORKER_KYC_CONSENT"
        );

        return toConsentDto(saved);
    }

    @Transactional
    public KycConsentResponse withdrawConsent(String workerIdOrCode, User currentUser) {
        Worker worker = resolveWorker(workerIdOrCode);
        workerService.assertVendorOwnershipIfVendor(worker, currentUser);

        WorkerVerificationConsent latest = consentRepository.findByWorkerIdOrderByConsentedAtDesc(worker.getId())
            .stream()
            .filter(WorkerVerificationConsent::isGranted)
            .findFirst()
            .orElseThrow(() -> new BadRequestException("No active biometric consent found to withdraw for worker " + worker.getWorkerCode()));

        latest.setConsentStatus("WITHDRAWN");
        latest.setWithdrawalAt(Instant.now());
        WorkerVerificationConsent saved = consentRepository.save(latest);

        auditService.recordEvent(
            currentUser != null ? currentUser.getId() : null,
            "WORKER_KYC_CONSENT_WITHDRAWN",
            "WORKER_KYC_CONSENT",
            worker.getId(),
            "Withdrew pre-shift KYC biometric consent for worker " + worker.getWorkerCode(),
            "WORKER_KYC_CONSENT"
        );

        return toConsentDto(saved);
    }

    @Transactional
    public KycChallengeResponse issueChallenge(String workerIdOrCode, CreateKycChallengeRequest request, User currentUser) {
        Worker worker = resolveWorker(workerIdOrCode);
        workerService.assertVendorOwnershipIfVendor(worker, currentUser);

        Project project = projectRepository.findById(request.projectId())
            .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + request.projectId()));
        WorkZone workZone = workZoneRepository.findById(request.workZoneId())
            .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + request.workZoneId()));
        WorkerShift shift = resolveShift(request.shiftId());

        WorkerTrustPolicy policy = getPolicy();
        EligibilityEvaluation eligibility = evaluateEligibility(worker, project, workZone, shift, policy);
        if (!eligibility.eligible()) {
            throw new BadRequestException(
                "Worker is not eligible for pre-shift KYC challenge: " + String.join("; ", eligibility.blockingReasons())
            );
        }

        if (policy.isRequireInformedConsent() && findLatestValidConsent(worker.getId()).isEmpty()) {
            throw new BadRequestException("Informed biometric verification consent must be recorded before generating a liveness challenge.");
        }

        LivenessChallengeType[] types = LivenessChallengeType.values();
        LivenessChallengeType selected = types[SECURE_RANDOM.nextInt(types.length)];
        Instant now = Instant.now();
        int ttl = Math.max(30, policy.getKycChallengeTtlSeconds());
        Instant expiresAt = now.plusSeconds(ttl);

        WorkerVerificationChallenge challenge = new WorkerVerificationChallenge();
        challenge.setChallengeCode("INF-CHL-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT));
        challenge.setWorker(worker);
        challenge.setProject(project);
        challenge.setWorkZone(workZone);
        challenge.setShift(shift);
        challenge.setChallengeType(selected);
        challenge.setNonce(HashUtil.generateSecureRandomToken(24));
        challenge.setIssuedAt(now);
        challenge.setExpiresAt(expiresAt);
        challenge.setIssuedBy(currentUser);
        WorkerVerificationChallenge saved = challengeRepository.save(challenge);

        auditService.recordEvent(
            currentUser != null ? currentUser.getId() : null,
            "WORKER_KYC_CHALLENGE_ISSUED",
            "WORKER_KYC_CHALLENGE",
            worker.getId(),
            String.format("Issued %s challenge (%s) for worker %s on shift %s",
                selected.name(), saved.getChallengeCode(), worker.getWorkerCode(), shift.getShiftCode()),
            "WORKER_KYC_CHALLENGE"
        );

        return new KycChallengeResponse(
            saved.getId(),
            saved.getChallengeCode(),
            worker.getId(),
            project.getId(),
            workZone.getId(),
            shift.getId(),
            saved.getChallengeType(),
            saved.getChallengeType().getInstruction(),
            saved.getNonce(),
            saved.getIssuedAt(),
            saved.getExpiresAt(),
            ttl,
            false
        );
    }

    private record PreparedKycSession(
        String sessionId,
        String workerId,
        String workerCode,
        String workerFullName,
        KycDocumentCategory effectiveDocType,
        String challengeCode,
        LivenessChallengeType challengeType,
        GeofenceVerificationService.DetailedGeofenceResult geofenceResult
    ) {}

    public WorkerVerifyResponse verifyWorkerPreShift(
        String workerIdOrCode,
        String projectId,
        String workZoneId,
        String shiftId,
        BigDecimal gpsLat,
        BigDecimal gpsLng,
        BigDecimal gpsAccuracy,
        String challengeIdOrCode,
        KycDocumentCategory documentType,
        Boolean consentConfirmed,
        String captureMetadataJson,
        MultipartFile idImage,
        List<MultipartFile> selfieFrames,
        boolean clientSpoofAttemptDetected,
        User currentUser
    ) {
        WorkerTrustPolicy policySnapshot = readTx(this::getPolicy);
        WorkerKycClient.ImagePayload idPayload = validateAndReadImage(idImage, "id_image", policySnapshot);
        List<WorkerKycClient.ImagePayload> framePayloads = validateAndReadSelfieFrames(selfieFrames, policySnapshot);
        KycDocumentCategory effectiveDocType = documentType != null ? documentType : KycDocumentCategory.GOVT_ID;

        // Phase 1 (short TX): verify eligibility, consent, consume single-use challenge, persist PENDING session
        PreparedKycSession prepared = writeTx(() -> {
            Worker worker = resolveWorker(workerIdOrCode);
            workerService.assertVendorOwnershipIfVendor(worker, currentUser);

            Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + projectId));
            WorkZone workZone = workZoneRepository.findById(workZoneId)
                .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + workZoneId));
            WorkerShift shift = resolveShift(shiftId);

            WorkerTrustPolicy policy = getPolicy();
            EligibilityEvaluation eligibility = evaluateEligibility(worker, project, workZone, shift, policy);
            if (!eligibility.eligible()) {
                throw new BadRequestException(
                    "Pre-shift verification blocked; worker ineligible: " + String.join("; ", eligibility.blockingReasons())
                );
            }

            if (!Boolean.TRUE.equals(consentConfirmed)) {
                throw new BadRequestException("Informed biometric verification consent must be confirmed before verification.");
            }

            Optional<WorkerVerificationConsent> activeConsentOpt = findLatestValidConsent(worker.getId());
            if (policy.isRequireInformedConsent() && activeConsentOpt.isEmpty()) {
                throw new BadRequestException("Active DPDP KYC consent record is missing or withdrawn for worker " + worker.getWorkerCode());
            }

            if (challengeIdOrCode == null || challengeIdOrCode.isBlank()) {
                throw new BadRequestException("Server-issued liveness challenge ID is required.");
            }
            WorkerVerificationChallenge challenge = resolveChallenge(challengeIdOrCode);
            validateChallengeBindingAndReplay(challenge, worker, project, workZone, shift);

            Instant now = Instant.now();
            challenge.setConsumedAt(now);
            challengeRepository.save(challenge);

            WorkerKycSession session = new WorkerKycSession();
            session.setSessionReference(generateSessionReference());
            session.setWorker(worker);
            session.setProject(project);
            session.setWorkZone(workZone);
            session.setShift(shift);
            activeConsentOpt.ifPresent(session::setConsent);
            session.setChallenge(challenge);
            session.setInitiatedBy(currentUser);
            session.setStatus(KycAuthorizationStatus.PENDING);
            session.setGpsLat(gpsLat != null ? gpsLat.doubleValue() : null);
            session.setGpsLng(gpsLng != null ? gpsLng.doubleValue() : null);
            session.setGpsAccuracy(gpsAccuracy != null ? gpsAccuracy.doubleValue() : null);
            session.setCaptureMetadataJson(captureMetadataJson);

            GeofenceVerificationService.DetailedGeofenceResult geofenceResult = evaluatePreShiftGeofence(
                gpsLat, gpsLng, gpsAccuracy, workZone, policy
            );
            session.setGeofenceStatus(geofenceResult.status());
            session.setDistanceMeters(geofenceResult.distanceMeters() != null ? geofenceResult.distanceMeters().doubleValue() : null);
            session.setGeofenceMessage(geofenceResult.message());
            WorkerKycSession saved = sessionRepository.save(session);

            return new PreparedKycSession(
                saved.getId(),
                worker.getId(),
                worker.getWorkerCode(),
                worker.getFullName(),
                effectiveDocType,
                challenge.getChallengeCode(),
                challenge.getChallengeType(),
                geofenceResult
            );
        });

        // Non-transactional blocking HTTP call to Python Video KYC service (0 Hikari connections held)
        PythonKycVerifyResult pyResult;
        try {
            pyResult = workerKycClient.verify(
                prepared.sessionId(),
                prepared.workerId(),
                prepared.workerCode(),
                prepared.effectiveDocType(),
                prepared.challengeCode(),
                prepared.challengeType(),
                prepared.workerFullName(),
                idPayload,
                framePayloads
            );
        } catch (RuntimeException ex) {
            writeTx(() -> {
                sessionRepository.findById(prepared.sessionId()).ifPresent(s -> {
                    s.setStatus(KycAuthorizationStatus.FAILED);
                    s.setFailureSummary("KYC processing failure: " + ex.getMessage());
                    s.setCompletedAt(Instant.now());
                    sessionRepository.save(s);
                });
                return null;
            });
            throw ex;
        }

        // Phase 2 (short TX): enforce authoritative policy thresholds, record attempt/result, issue auth & audit
        return writeTx(() -> {
            WorkerKycSession session = sessionRepository.findById(prepared.sessionId())
                .orElseThrow(() -> new ResourceNotFoundException("KYC session not found: " + prepared.sessionId()));
            Worker worker = session.getWorker();
            Project project = session.getProject();
            WorkZone workZone = session.getWorkZone();
            WorkerShift shift = session.getShift();
            WorkerTrustPolicy policy = getPolicy();

            PolicyDecisionOutcome decision = evaluatePolicyDecision(
                pyResult, prepared.geofenceResult(), policy, clientSpoofAttemptDetected
            );

            session.setStatus(decision.overallStatus());
            session.setManualReviewRequested(decision.manualReviewRequired());
            session.setFailureSummary(decision.failureSummary());
            session.setCompletedAt(Instant.now());
            WorkerKycSession savedSession = sessionRepository.save(session);

            long attemptNo = attemptRepository.countBySessionId(savedSession.getId()) + 1L;
            WorkerKycAttempt attempt = new WorkerKycAttempt();
            attempt.setSession(savedSession);
            attempt.setAttemptNumber((int) attemptNo);
            attempt.setStatus(decision.overallStatus());
            attempt.setProcessingDurationMs(pyResult.processingDurationMs());
            attempt.setServiceHttpStatus(pyResult.httpStatus());
            attempt.setNotes(String.join(" | ", decision.reasons()));
            WorkerKycAttempt savedAttempt = attemptRepository.save(attempt);

            WorkerKycResult resultEntity = new WorkerKycResult();
            resultEntity.setSession(savedSession);
            resultEntity.setAttempt(savedAttempt);
            resultEntity.setDocumentType(prepared.effectiveDocType());
            resultEntity.setMaskedDocumentReference(sanitizeMaskedRef(pyResult.maskedDocumentReference()));
            resultEntity.setOcrStatus(pyResult.ocrStatus());
            resultEntity.setOcrConfidence(pyResult.ocrConfidence());
            resultEntity.setFaceMatchStatus(decision.effectiveFaceMatchStatus());
            resultEntity.setFaceMatchTier(pyResult.faceMatchTier());
            resultEntity.setFaceMatchScore(pyResult.faceMatchScore());
            resultEntity.setLivenessStatus(decision.effectiveLivenessStatus());
            resultEntity.setLivenessScore(pyResult.livenessScore());
            resultEntity.setLivenessMethod(pyResult.livenessMethod());
            resultEntity.setGeofenceStatus(prepared.geofenceResult().status());
            resultEntity.setEnhancementBackend(pyResult.enhancementBackend());
            resultEntity.setModelVersion(pyResult.modelVersion() != null ? pyResult.modelVersion() : "worker-kyc-cpu-v1");
            resultEntity.setPolicyVersion(policy.getKycPolicyVersion());
            resultEntity.setReviewStatus(decision.reviewStatus());
            WorkerKycResult savedResult = resultRepository.save(resultEntity);

            auditService.recordEvent(
                currentUser != null ? currentUser.getId() : null,
                "WORKER_PRE_SHIFT_KYC_" + decision.overallStatus().name(),
                "WORKER_KYC_SESSION",
                savedSession.getId(),
                String.format("Pre-shift KYC %s for worker %s (%s) zone %s shift %s | geofence=%s face=%s liveness=%s docRef=%s",
                    decision.overallStatus().name(),
                    worker.getWorkerCode(),
                    savedSession.getSessionReference(),
                    workZone.getZoneCode(),
                    shift.getShiftCode(),
                    prepared.geofenceResult().status().name(),
                    decision.effectiveFaceMatchStatus().name(),
                    decision.effectiveLivenessStatus().name(),
                    savedResult.getMaskedDocumentReference() != null ? savedResult.getMaskedDocumentReference() : "NONE"),
                "WORKER_PRE_SHIFT_KYC"
            );

            if (decision.manualReviewRequired()) {
                dispatchManualReviewAlert(worker, project, workZone, savedSession);
            }

            WorkerAuthorizationService.IssuedAuthorizationBundle issuedBundle = null;
            if (decision.overallStatus() == KycAuthorizationStatus.VERIFIED && authorizationService != null) {
                issuedBundle = authorizationService.issueForVerifiedSession(savedSession, savedResult, currentUser);
                savedSession = issuedBundle.authorization().getSession();
            }

            if (metricsRecorder != null) {
                metricsRecorder.recordWorkerKycVerification(
                    decision.overallStatus().name(),
                    pyResult.processingDurationMs()
                );
            }

            return buildVerifyResponse(
                savedSession,
                savedResult,
                prepared.geofenceResult(),
                pyResult.processingDurationMs(),
                decision.reasons(),
                issuedBundle != null ? issuedBundle.authorization().getPublicReference() : null,
                issuedBundle != null ? issuedBundle.receipt() : null
            );
        });
    }

    private <T> T writeTx(java.util.function.Supplier<T> supplier) {
        return transactionHelper != null ? transactionHelper.write(supplier) : supplier.get();
    }

    private <T> T readTx(java.util.function.Supplier<T> supplier) {
        return transactionHelper != null ? transactionHelper.readOnly(supplier) : supplier.get();
    }

    @Transactional(readOnly = true)
    public List<WorkerVerifyResponse> getWorkerKycHistory(String workerIdOrCode, User currentUser) {
        Worker worker = resolveWorker(workerIdOrCode);
        workerService.assertVendorOwnershipIfVendor(worker, currentUser);

        return sessionRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId()).stream()
            .map(this::toSessionResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public WorkerVerifyResponse getSessionById(String sessionId, User currentUser) {
        WorkerKycSession session = sessionRepository.findById(sessionId)
            .or(() -> sessionRepository.findBySessionReference(sessionId))
            .orElseThrow(() -> new ResourceNotFoundException("KYC session not found: " + sessionId));
        workerService.assertVendorOwnershipIfVendor(session.getWorker(), currentUser);
        return toSessionResponse(session);
    }

    @Transactional(readOnly = true)
    public Page<WorkerVerifyResponse> listSessions(String projectId, KycAuthorizationStatus status, int page, int size, User currentUser) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)),
            Sort.by(Sort.Direction.DESC, "createdAt"));
        if (projectId != null && !projectId.isBlank() && currentUser != null && tenantAccessGuard != null) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, currentUser, true, false);
        }

        final Set<String> allowedWorkerIds;
        if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found for user"));
            allowedWorkerIds = associationRepository.findByVendorId(callerVendor.getId()).stream()
                .filter(a -> "ACTIVE".equalsIgnoreCase(a.getAssociationStatus()))
                .map(a -> a.getWorker().getId())
                .collect(Collectors.toSet());
            if (allowedWorkerIds.isEmpty()) {
                return Page.empty(pageable);
            }
        } else {
            allowedWorkerIds = null;
        }

        final Set<String> managedProjectIds;
        if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(currentUser);
            if (managedProjectIds.isEmpty()) {
                return Page.empty(pageable);
            }
        } else {
            managedProjectIds = null;
        }

        Specification<WorkerKycSession> spec = (root, query, cb) -> {
            List<Predicate> filters = new ArrayList<>();
            if (projectId != null && !projectId.isBlank()) {
                filters.add(cb.equal(root.get("project").get("id"), projectId));
            }
            if (status != null) {
                filters.add(cb.equal(root.get("status"), status));
            }
            if (allowedWorkerIds != null) {
                filters.add(root.get("worker").get("id").in(allowedWorkerIds));
            }
            if (managedProjectIds != null) {
                filters.add(root.get("project").get("id").in(managedProjectIds));
            }
            return cb.and(filters.toArray(new Predicate[0]));
        };

        return sessionRepository.findAll(spec, pageable).map(this::toSessionResponse);
    }

    @Transactional(readOnly = true)
    public List<WorkerShiftDto> listShifts(String projectId, String workZoneId, boolean activeOnly, User currentUser) {
        if (projectId != null && !projectId.isBlank() && currentUser != null && tenantAccessGuard != null) {
            tenantAccessGuard.assertCanAccessProjectId(projectId, currentUser, true, false);
        }

        List<WorkerShift> shifts;
        if (projectId != null && !projectId.isBlank() && workZoneId != null && !workZoneId.isBlank()) {
            shifts = shiftRepository.findByProjectIdAndWorkZoneIdOrderByShiftDateDescStartTimeDesc(projectId, workZoneId);
        } else if (projectId != null && !projectId.isBlank()) {
            shifts = shiftRepository.findByProjectIdAndShiftStatusOrderByShiftDateDescStartTimeDesc(projectId, "ACTIVE");
        } else {
            shifts = shiftRepository.findAllByOrderByShiftDateDescStartTimeDesc();
        }

        String callerVendorId = null;
        if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found for user"));
            callerVendorId = callerVendor.getId();
        }
        Set<String> managedProjectIds = (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null)
            ? tenantAccessGuard.resolveManagedProjectIds(currentUser)
            : null;

        Instant now = Instant.now();
        String finalVendorId = callerVendorId;
        return shifts.stream()
            .filter(s -> !activeOnly || s.isEligibleAt(now))
            .filter(s -> finalVendorId == null || (s.getVendor() != null && finalVendorId.equals(s.getVendor().getId())))
            .filter(s -> managedProjectIds == null || (s.getProject() != null && managedProjectIds.contains(s.getProject().getId())))
            .map(s -> toShiftDto(s, now))
            .toList();
    }

    @Transactional
    public WorkerShiftDto createShift(CreateWorkerShiftRequest request, User currentUser) {
        Project project = projectRepository.findById(request.projectId())
            .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + request.projectId()));
        WorkZone workZone = workZoneRepository.findById(request.workZoneId())
            .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + request.workZoneId()));

        if (!workZone.getProject().getId().equals(project.getId())) {
            throw new BadRequestException("Work zone " + workZone.getZoneCode() + " does not belong to project " + project.getProjectCode());
        }
        if (!request.endTime().isAfter(request.startTime())) {
            throw new BadRequestException("Shift end time must be strictly after start time.");
        }

        Vendor vendor = null;
        if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            vendor = vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found for user"));
            if (request.vendorId() != null && !request.vendorId().isBlank() && !request.vendorId().equals(vendor.getId())) {
                throw new ForbiddenException("Access denied: Cannot create shift for another vendor organization.");
            }
            if (!projectRepository.isVendorAssociatedWithProject(project.getId(), currentUser.getId())) {
                throw new ForbiddenException("Access denied: Vendor is not actively associated with project " + project.getProjectCode());
            }
        } else if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            tenantAccessGuard.assertCanAccessProject(project, currentUser, false, false);
            if (request.vendorId() != null && !request.vendorId().isBlank()) {
                vendor = vendorRepository.findById(request.vendorId())
                    .orElseThrow(() -> new ResourceNotFoundException("Vendor not found: " + request.vendorId()));
            }
        } else if (request.vendorId() != null && !request.vendorId().isBlank()) {
            vendor = vendorRepository.findById(request.vendorId())
                .orElseThrow(() -> new ResourceNotFoundException("Vendor not found: " + request.vendorId()));
        }

        WorkerProjectAssignment assignment = null;
        if (request.workerAssignmentId() != null && !request.workerAssignmentId().isBlank()) {
            assignment = assignmentRepository.findById(request.workerAssignmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Worker assignment not found: " + request.workerAssignmentId()));
            if (!assignment.getProject().getId().equals(project.getId()) ||
                !assignment.getWorkZone().getId().equals(workZone.getId())) {
                throw new BadRequestException("Worker assignment does not match target project and work zone.");
            }
            if (currentUser != null && currentUser.getRole() == UserRole.VENDOR
                && (assignment.getVendor() == null || !assignment.getVendor().getId().equals(vendor.getId()))) {
                throw new ForbiddenException("Access denied: Worker assignment belongs to another vendor organization.");
            }
            if (vendor == null) {
                vendor = assignment.getVendor();
            }
        }

        long seq = shiftRepository.getNextShiftSequence();
        String shiftCode = String.format("INF-SHF-%d-%06d", Year.now().getValue(), seq);

        WorkerShift shift = new WorkerShift();
        shift.setShiftCode(shiftCode);
        shift.setProject(project);
        shift.setWorkZone(workZone);
        shift.setVendor(vendor);
        shift.setWorkerAssignment(assignment);
        shift.setShiftName(request.shiftName().trim());
        shift.setShiftDate(request.shiftDate());
        shift.setStartTime(request.startTime());
        shift.setEndTime(request.endTime());
        shift.setShiftStatus("ACTIVE");
        shift.setCreatedBy(currentUser);
        WorkerShift saved = shiftRepository.save(shift);

        auditService.recordEvent(
            currentUser != null ? currentUser.getId() : null,
            "WORKER_SHIFT_CREATED",
            "WORKER_SHIFT",
            saved.getId(),
            String.format("Created shift %s (%s) for project %s zone %s",
                saved.getShiftCode(), saved.getShiftName(), project.getProjectCode(), workZone.getZoneCode()),
            "WORKER_SHIFT"
        );

        return toShiftDto(saved, Instant.now());
    }

    // ---- Internal Helpers ----

    private EligibilityEvaluation evaluateEligibility(
        Worker worker,
        Project project,
        WorkZone workZone,
        WorkerShift shift,
        WorkerTrustPolicy policy
    ) {
        List<KycEligibilityCheckDto> checks = new ArrayList<>();
        List<String> blocking = new ArrayList<>();

        // 1. Worker Active
        boolean active = !worker.isArchived()
            && worker.getCurrentStatus() != WorkerStatus.INACTIVE
            && worker.getCurrentStatus() != WorkerStatus.REJECTED
            && worker.getCurrentStatus() != WorkerStatus.EXPIRED;
        addCheck(checks, blocking, "WORKER_ACTIVE", "Worker account active", active,
            active ? "Worker record is active" : "Worker is archived, rejected, expired, or inactive");

        // 2. Registration complete
        boolean regComplete = notBlank(worker.getFullName()) && notBlank(worker.getMobileNumber()) && notBlank(worker.getJobRole());
        addCheck(checks, blocking, "REGISTRATION_COMPLETE", "WorkerTrust registration complete", regComplete,
            regComplete ? "Mandatory profile attributes present" : "Worker profile registration is incomplete");

        // 3. Not suspended
        boolean suspended = worker.getCurrentStatus() == WorkerStatus.SUSPENDED
            || suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE);
        addCheck(checks, blocking, "NOT_SUSPENDED", "No active site suspension", !suspended,
            !suspended ? "No active suspensions" : "Worker has an active WorkerTrust safety suspension");

        // 4. Manager approved
        boolean approved = worker.getCurrentStatus() == WorkerStatus.APPROVED
            || worker.getCurrentStatus() == WorkerStatus.ASSIGNED
            || worker.getCurrentStatus() == WorkerStatus.ACTIVE_ON_SITE;
        addCheck(checks, blocking, "MANAGER_APPROVED", "Project Manager approved", approved,
            approved ? "Status: " + worker.getCurrentStatus().name()
                : "Worker has not completed Project Manager approval (current: " + worker.getCurrentStatus().name() + ")");

        // 5. Identity Verification
        boolean idVerified = !policy.isRequireIdentityVerification()
            || verificationRepository.findByWorkerId(worker.getId()).stream()
                .anyMatch(v -> v.getVerificationStatus() == VerificationStatus.VERIFIED);
        addCheck(checks, blocking, "IDENTITY_VERIFIED", "Identity verification record verified", idVerified,
            idVerified ? "WorkerTrust identity verification confirmed" : "No VERIFIED identity record on file");

        // 6. Active Vendor association matching shift vendor
        Optional<WorkerVendorAssociation> assocOpt = associationRepository.findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE");
        boolean vendorOk = assocOpt.isPresent();
        if (vendorOk && shift.getVendor() != null) {
            vendorOk = assocOpt.get().getVendor().getId().equals(shift.getVendor().getId());
        }
        addCheck(checks, blocking, "VENDOR_ASSOCIATION", "Authorized vendor association", vendorOk,
            vendorOk ? "Associated vendor matches operational scope" : "Worker lacks active vendor association matching this shift");

        // 7. Zone belongs to Project AND Worker has active project + zone assignment today
        LocalDate today = LocalDate.now();
        boolean zoneBelongsToProject = workZone.getProject().getId().equals(project.getId());
        Optional<WorkerProjectAssignment> activeAssignment = zoneBelongsToProject
            ? assignmentRepository.findActiveAssignmentForWorkerAndProjectAndZone(worker.getId(), project.getId(), workZone.getId(), today)
            : Optional.empty();
        boolean assignmentOk = zoneBelongsToProject && activeAssignment.isPresent();
        addCheck(checks, blocking, "PROJECT_ZONE_ASSIGNMENT", "Active project & work-zone assignment", assignmentOk,
            assignmentOk ? "Active assignment confirmed for zone " + workZone.getZoneCode()
                : (!zoneBelongsToProject ? "Work zone does not belong to selected project"
                    : "Worker has no active assignment for project " + project.getProjectCode() + " / zone " + workZone.getZoneCode()));

        // 8. Shift eligibility
        Instant now = Instant.now();
        boolean shiftMatch = shift.getProject().getId().equals(project.getId())
            && shift.getWorkZone().getId().equals(workZone.getId())
            && shift.isEligibleAt(now);
        if (shiftMatch && shift.getWorkerAssignment() != null) {
            shiftMatch = shift.getWorkerAssignment().getWorker().getId().equals(worker.getId());
        }
        addCheck(checks, blocking, "SHIFT_ELIGIBLE", "Active & eligible shift window", shiftMatch,
            shiftMatch ? "Shift " + shift.getShiftCode() + " open for pre-shift verification"
                : "Shift is inactive, expired, future-locked, or bound to a different project/zone/worker");

        // 9. Certifications & Safety training
        List<WorkerCertification> certs = certificationRepository.findByWorkerId(worker.getId());
        boolean anyExpired = certs.stream().anyMatch(WorkerCertification::isExpired);
        boolean hasValidSafetyCert = !policy.isRequireValidSafetyTraining()
            || certs.stream().anyMatch(c -> c.getVerificationStatus() == CertificationStatus.VERIFIED && !c.isExpired());
        boolean certsOk = !anyExpired && hasValidSafetyCert;
        addCheck(checks, blocking, "SAFETY_CERTIFICATIONS", "Valid safety training & certifications", certsOk,
            certsOk ? "All safety certifications valid and un-expired"
                : (anyExpired ? "Worker holds an expired safety certification requiring renewal"
                    : "Worker requires at least one verified non-expired safety certification"));

        boolean hasConsent = !policy.isRequireInformedConsent() || findLatestValidConsent(worker.getId()).isPresent();
        checks.add(new KycEligibilityCheckDto(
            "INFORMED_CONSENT",
            "DPDP biometric verification consent",
            hasConsent,
            hasConsent ? "Active informed consent recorded" : "Consent notice acceptance required before camera capture"
        ));

        return new EligibilityEvaluation(blocking.isEmpty(), blocking, checks, hasConsent);
    }

    private GeofenceVerificationService.DetailedGeofenceResult evaluatePreShiftGeofence(
        BigDecimal gpsLat,
        BigDecimal gpsLng,
        BigDecimal gpsAccuracy,
        WorkZone workZone,
        WorkerTrustPolicy policy
    ) {
        if (gpsLat == null || gpsLng == null) {
            return new GeofenceVerificationService.DetailedGeofenceResult(
                GeofenceStatus.UNVERIFIED_NO_GPS,
                null,
                "GPS coordinates unavailable or denied by browser; supervisor manual verification fallback required.",
                "NONE",
                "EPSG:4326",
                false,
                0
            );
        }

        if (gpsAccuracy == null) {
            return new GeofenceVerificationService.DetailedGeofenceResult(
                GeofenceStatus.ACCURACY_TOO_LOW,
                null,
                "GPS accuracy reading (meters) was not reported; location cannot be relied upon without manual check.",
                "ACCURACY_CHECK",
                "EPSG:4326",
                false,
                0
            );
        }

        return geofenceVerificationService.verifyGeofenceDetailed(
            gpsLat,
            gpsLng,
            gpsAccuracy,
            workZone,
            policy.getKycMaxGpsAccuracyMeters()
        );
    }

    private PolicyDecisionOutcome evaluatePolicyDecision(
        PythonKycVerifyResult py,
        GeofenceVerificationService.DetailedGeofenceResult geo,
        WorkerTrustPolicy policy,
        boolean clientSpoofAttemptDetected
    ) {
        List<String> reasons = new ArrayList<>();
        if (py.failureOrReviewReasons() != null) {
            reasons.addAll(py.failureOrReviewReasons());
        }
        if (clientSpoofAttemptDetected) {
            reasons.add("Client-supplied liveness/match override fields were ignored; backend policy evaluation enforced.");
        }

        // Enforce Spring Boot authoritative thresholds cleanly even when Python used defaults
        KycStageStatus effectiveFaceStatus = py.faceMatchStatus();
        if (py.faceMatchScore() != null) {
            if (py.faceMatchScore() < policy.getKycWeakMatchThreshold() && effectiveFaceStatus == KycStageStatus.PASSED) {
                effectiveFaceStatus = KycStageStatus.FAILED;
                reasons.add(String.format("Face similarity %.3f falls below Spring Boot minimum policy floor %.2f",
                    py.faceMatchScore(), policy.getKycWeakMatchThreshold()));
            } else if (py.faceMatchScore() < policy.getKycFaceMatchThreshold() && effectiveFaceStatus == KycStageStatus.PASSED) {
                effectiveFaceStatus = KycStageStatus.REQUIRES_MANUAL_REVIEW;
                reasons.add(String.format("Face similarity %.3f falls below Spring Boot auto-pass threshold %.2f",
                    py.faceMatchScore(), policy.getKycFaceMatchThreshold()));
            }
        }

        KycStageStatus effectiveLivenessStatus = py.livenessStatus();
        if (py.livenessScore() != null && py.livenessScore() < policy.getKycLivenessThreshold()
            && effectiveLivenessStatus == KycStageStatus.PASSED) {
            effectiveLivenessStatus = KycStageStatus.REQUIRES_MANUAL_REVIEW;
            reasons.add(String.format("Liveness score %.3f falls below Spring Boot policy threshold %.2f",
                py.livenessScore(), policy.getKycLivenessThreshold()));
        }

        if (geo.status() == GeofenceStatus.OUT_OF_BOUNDS) {
            reasons.add(geo.message());
            return new PolicyDecisionOutcome(
                KycAuthorizationStatus.FAILED,
                effectiveFaceStatus,
                effectiveLivenessStatus,
                KycReviewDecisionStatus.PENDING_REVIEW,
                true,
                "Geofence boundary violation: " + geo.message(),
                reasons
            );
        }

        if (!py.serviceAvailable()) {
            reasons.add(py.serviceErrorMessage());
            return new PolicyDecisionOutcome(
                KycAuthorizationStatus.MANUAL_REVIEW_REQUIRED,
                effectiveFaceStatus,
                effectiveLivenessStatus,
                KycReviewDecisionStatus.PENDING_REVIEW,
                true,
                py.serviceErrorMessage(),
                reasons
            );
        }

        if (effectiveLivenessStatus == KycStageStatus.FAILED || effectiveFaceStatus == KycStageStatus.FAILED) {
            String summary = effectiveLivenessStatus == KycStageStatus.FAILED
                ? "Liveness check failed (" + py.livenessMethod() + ")"
                : "Biometric face similarity check failed (" + py.faceMatchTier() + ")";
            return new PolicyDecisionOutcome(
                KycAuthorizationStatus.FAILED,
                effectiveFaceStatus,
                effectiveLivenessStatus,
                KycReviewDecisionStatus.PENDING_REVIEW,
                true,
                summary,
                reasons
            );
        }

        if (geo.status() == GeofenceStatus.UNVERIFIED_NO_GPS || geo.status() == GeofenceStatus.ACCURACY_TOO_LOW) {
            reasons.add(geo.message());
            return new PolicyDecisionOutcome(
                KycAuthorizationStatus.INCONCLUSIVE,
                effectiveFaceStatus,
                effectiveLivenessStatus,
                KycReviewDecisionStatus.PENDING_REVIEW,
                true,
                geo.message(),
                reasons
            );
        }

        if (effectiveFaceStatus != KycStageStatus.PASSED || effectiveLivenessStatus != KycStageStatus.PASSED) {
            String summary = "Automated checks require supervisor manual verification before authorizing shift access.";
            return new PolicyDecisionOutcome(
                KycAuthorizationStatus.MANUAL_REVIEW_REQUIRED,
                effectiveFaceStatus,
                effectiveLivenessStatus,
                KycReviewDecisionStatus.PENDING_REVIEW,
                true,
                summary,
                reasons
            );
        }

        return new PolicyDecisionOutcome(
            KycAuthorizationStatus.VERIFIED,
            effectiveFaceStatus,
            effectiveLivenessStatus,
            KycReviewDecisionStatus.NOT_REQUIRED,
            false,
            null,
            reasons
        );
    }

    private WorkerKycClient.ImagePayload validateAndReadImage(MultipartFile file, String fieldName, WorkerTrustPolicy policy) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Required image file '" + fieldName + "' is missing or empty.");
        }
        long maxBytes = Math.max(1, Math.min(20, Math.min(maxImageSizeMb, policy.getMaxDocumentSizeMb()))) * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new BadRequestException(String.format("Image '%s' exceeds maximum allowed size (%d MB).",
                fieldName, maxBytes / (1024 * 1024)));
        }

        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()
            && !ALLOWED_IMAGE_MIME_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new BadRequestException("Unsupported file type for '" + fieldName + "': " + contentType + ". Allowed: JPEG, PNG, WEBP.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("Unable to read uploaded file '" + fieldName + "': " + ex.getMessage());
        }

        if (!hasValidImageSignature(bytes)) {
            throw new BadRequestException("Uploaded file '" + fieldName + "' does not contain valid JPEG, PNG, or WEBP magic headers.");
        }

        return new WorkerKycClient.ImagePayload(file.getOriginalFilename(), bytes);
    }

    private List<WorkerKycClient.ImagePayload> validateAndReadSelfieFrames(List<MultipartFile> frames, WorkerTrustPolicy policy) {
        if (frames == null || frames.isEmpty()) {
            throw new BadRequestException("At least one live selfie frame must be captured for pre-shift verification.");
        }
        if (frames.size() > MAX_SELFIE_FRAMES) {
            throw new BadRequestException("Too many selfie frames uploaded (max " + MAX_SELFIE_FRAMES + ").");
        }
        List<WorkerKycClient.ImagePayload> payloads = new ArrayList<>(frames.size());
        for (int i = 0; i < frames.size(); i++) {
            payloads.add(validateAndReadImage(frames.get(i), "selfie_frames[" + i + "]", policy));
        }
        return payloads;
    }

    private boolean hasValidImageSignature(byte[] b) {
        if (b == null || b.length < 12) {
            return false;
        }
        // JPEG: FF D8 FF
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return true;
        }
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47
            && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) {
            return true;
        }
        // WEBP: RIFF....WEBP
        String head = new String(b, 0, 4, StandardCharsets.US_ASCII);
        String webp = new String(b, 8, 4, StandardCharsets.US_ASCII);
        return "RIFF".equals(head) && "WEBP".equals(webp);
    }

    private void validateChallengeBindingAndReplay(
        WorkerVerificationChallenge challenge,
        Worker worker,
        Project project,
        WorkZone workZone,
        WorkerShift shift
    ) {
        if (!challenge.getWorker().getId().equals(worker.getId())) {
            throw new BadRequestException("Liveness challenge does not belong to target worker.");
        }
        if (!challenge.getProject().getId().equals(project.getId())
            || !challenge.getWorkZone().getId().equals(workZone.getId())
            || !challenge.getShift().getId().equals(shift.getId())) {
            throw new BadRequestException("Liveness challenge scope does not match project, work zone, or shift.");
        }
        if (challenge.isConsumed()) {
            throw new BadRequestException("Replay detected: liveness challenge " + challenge.getChallengeCode() + " has already been consumed.");
        }
        if (challenge.isExpired(Instant.now())) {
            throw new BadRequestException("Liveness challenge " + challenge.getChallengeCode() + " has expired; issue a fresh challenge.");
        }
    }

    private Optional<WorkerVerificationConsent> findLatestValidConsent(String workerId) {
        return consentRepository.findByWorkerIdOrderByConsentedAtDesc(workerId)
            .stream()
            .findFirst()
            .filter(WorkerVerificationConsent::isGranted);
    }

    private Worker resolveWorker(String workerIdOrCode) {
        if (workerIdOrCode == null || workerIdOrCode.isBlank()) {
            throw new BadRequestException("Worker ID is required.");
        }
        String trimmed = workerIdOrCode.trim();
        return workerRepository.findById(trimmed)
            .or(() -> workerRepository.findByWorkerCode(trimmed))
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + trimmed));
    }

    private WorkerShift resolveShift(String shiftIdOrCode) {
        if (shiftIdOrCode == null || shiftIdOrCode.isBlank()) {
            throw new BadRequestException("Shift ID is required.");
        }
        String trimmed = shiftIdOrCode.trim();
        return shiftRepository.findById(trimmed)
            .or(() -> shiftRepository.findByShiftCode(trimmed))
            .orElseThrow(() -> new ResourceNotFoundException("Shift not found: " + trimmed));
    }

    private WorkerVerificationChallenge resolveChallenge(String challengeIdOrCode) {
        String trimmed = challengeIdOrCode.trim();
        return challengeRepository.findById(trimmed)
            .or(() -> challengeRepository.findByChallengeCode(trimmed))
            .orElseThrow(() -> new BadRequestException("Unknown or invalid liveness challenge ID: " + trimmed));
    }

    private WorkerTrustPolicy getPolicy() {
        return policyRepository.findByPolicyKey("DEFAULT").orElseGet(WorkerTrustPolicy::new);
    }

    private String generateSessionReference() {
        long seq = sessionRepository.getNextKycSequence();
        return String.format("INF-KYC-%d-%06d", Year.now().getValue(), seq);
    }

    private String sanitizeMaskedRef(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.length() <= 4) {
            return "XXXX";
        }
        if (trimmed.contains("X") || trimmed.contains("*")) {
            return trimmed;
        }
        return "XXXX-XXXX-" + trimmed.substring(trimmed.length() - 4);
    }

    private void addCheck(
        List<KycEligibilityCheckDto> checks,
        List<String> blocking,
        String code,
        String label,
        boolean passed,
        String detail
    ) {
        checks.add(new KycEligibilityCheckDto(code, label, passed, detail));
        if (!passed) {
            blocking.add(detail);
        }
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private void dispatchManualReviewAlert(Worker worker, Project project, WorkZone workZone, WorkerKycSession session) {
        if (notificationService == null) {
            return;
        }
        notificationService.notifyRoles(
            List.of(UserRole.PROJECT_MANAGER, UserRole.FIELD_ENGINEER),
            "WORKER_KYC_MANUAL_REVIEW_REQUIRED",
            String.format("Pre-shift KYC session %s for worker %s (%s / %s) requires supervisor review (%s).",
                session.getSessionReference(), worker.getWorkerCode(), project.getProjectCode(), workZone.getZoneCode(), session.getStatus()),
            "WORKER_KYC_SESSION",
            session.getId()
        );
    }

    private KycConsentResponse toConsentDto(WorkerVerificationConsent c) {
        return new KycConsentResponse(
            c.getId(),
            c.getWorker().getId(),
            c.getWorker().getWorkerCode(),
            c.getPolicyVersion(),
            c.getConsentStatus(),
            c.getPurposeNotice(),
            c.getProcessingService(),
            c.getRetentionDisclosure(),
            c.getAlternativeMethodNotice(),
            c.getConsentedAt(),
            c.getWithdrawalAt(),
            c.getRecordedBy() != null ? c.getRecordedBy().getFullName() : "System"
        );
    }

    private WorkerShiftDto toShiftDto(WorkerShift s, Instant now) {
        return new WorkerShiftDto(
            s.getId(),
            s.getShiftCode(),
            s.getProject().getId(),
            s.getProject().getProjectCode(),
            s.getProject().getProjectName(),
            s.getWorkZone().getId(),
            s.getWorkZone().getZoneCode(),
            s.getWorkZone().getZoneName(),
            s.getVendor() != null ? s.getVendor().getId() : null,
            s.getVendor() != null ? s.getVendor().getCompanyName() : null,
            s.getWorkerAssignment() != null ? s.getWorkerAssignment().getId() : null,
            s.getShiftName(),
            s.getShiftDate(),
            s.getStartTime(),
            s.getEndTime(),
            s.getShiftStatus(),
            s.isEligibleAt(now),
            s.getCreatedAt()
        );
    }

    private WorkerVerifyResponse toSessionResponse(WorkerKycSession s) {
        Optional<WorkerKycResult> resultOpt = resultRepository.findFirstBySessionIdOrderByCreatedAtDesc(s.getId());
        List<WorkerKycAttempt> attempts = attemptRepository.findBySessionIdOrderByAttemptNumberAsc(s.getId());
        WorkerKycAttempt latestAttempt = attempts.isEmpty() ? null : attempts.get(attempts.size() - 1);

        List<String> reasons = new ArrayList<>();
        if (latestAttempt != null && latestAttempt.getNotes() != null && !latestAttempt.getNotes().isBlank()) {
            reasons.addAll(Arrays.asList(latestAttempt.getNotes().split(" \\| ")));
        }

        GeofenceVerificationService.DetailedGeofenceResult syntheticGeo = new GeofenceVerificationService.DetailedGeofenceResult(
            s.getGeofenceStatus(),
            s.getDistanceMeters() != null ? BigDecimal.valueOf(s.getDistanceMeters()) : null,
            s.getGeofenceMessage(),
            s.getWorkZone().getBoundaryPolygonJson() != null && !s.getWorkZone().getBoundaryPolygonJson().isBlank()
                ? "POLYGON_EPSG_4326" : "RADIUS_FALLBACK",
            "EPSG:4326",
            s.getGeofenceStatus() == GeofenceStatus.VERIFIED,
            0
        );

        String publicAuthRef = null;
        VerificationReceiptDto receipt = null;
        if (authorizationRepository != null) {
            Optional<WorkerShiftAuthorization> authOpt = authorizationRepository.findFirstBySessionIdOrderByIssuedAtDesc(s.getId());
            if (authOpt.isPresent()) {
                WorkerShiftAuthorization auth = authOpt.get();
                publicAuthRef = auth.getPublicReference();
                if (verificationAuditRepository != null && verificationAuditService != null) {
                    WorkerVerificationAuditEvent ev = verificationAuditRepository.findFirstByAuthorizationIdOrderByCreatedAtDesc(auth.getId()).orElse(null);
                    receipt = verificationAuditService.buildReceipt(auth, ev);
                }
            }
        }

        return buildVerifyResponse(
            s,
            resultOpt.orElse(null),
            syntheticGeo,
            latestAttempt != null ? latestAttempt.getProcessingDurationMs() : null,
            reasons,
            publicAuthRef,
            receipt
        );
    }

    private WorkerVerifyResponse buildVerifyResponse(
        WorkerKycSession s,
        WorkerKycResult r,
        GeofenceVerificationService.DetailedGeofenceResult geo,
        Long durationMs,
        List<String> reasons,
        String publicAuthorizationReference,
        VerificationReceiptDto verificationReceipt
    ) {
        String authHint = (s.getStatus() == KycAuthorizationStatus.AUTHORIZED || publicAuthorizationReference != null)
            ? "SHIFT_AUTHORIZATION_ISSUED_AND_LEDGER_SIGNED"
            : (s.getStatus() == KycAuthorizationStatus.VERIFIED
                ? "PRE_SHIFT_BIOMETRIC_AND_GEOFENCE_VERIFIED"
                : "MANUAL_VERIFICATION_OR_REVERIFY_REQUIRED");

        List<String> disclaimers = List.of(
            "Browser GPS coordinates indicate device-reported location and do not cryptographically prove physical presence.",
            "OCR extraction reads visible document text for review and does not query government identity databases.",
            "Frame-sequence liveness checks reduce static replay risk but cannot guarantee full immunity against advanced spoofing."
        );

        return new WorkerVerifyResponse(
            s.getId(),
            s.getSessionReference(),
            s.getWorker().getId(),
            s.getWorker().getWorkerCode(),
            s.getWorker().getFullName(),
            s.getProject().getId(),
            s.getProject().getProjectCode(),
            s.getWorkZone().getId(),
            s.getWorkZone().getZoneCode(),
            s.getShift().getId(),
            s.getShift().getShiftCode(),
            s.getStatus(),
            s.getGeofenceStatus(),
            s.getDistanceMeters(),
            geo.evaluationMode(),
            geo.coordinateReferenceSystem(),
            s.getGeofenceMessage(),
            s.getGpsLat(),
            s.getGpsLng(),
            s.getGpsAccuracy(),
            r != null ? r.getDocumentType() : null,
            r != null ? r.getMaskedDocumentReference() : null,
            r != null ? r.getOcrStatus() : KycStageStatus.INCONCLUSIVE,
            r != null ? r.getOcrConfidence() : null,
            r != null ? r.getFaceMatchStatus() : KycStageStatus.INCONCLUSIVE,
            r != null ? r.getFaceMatchTier() : null,
            r != null ? r.getFaceMatchScore() : null,
            r != null ? r.getLivenessStatus() : KycStageStatus.INCONCLUSIVE,
            r != null ? r.getLivenessScore() : null,
            r != null ? r.getLivenessMethod() : null,
            r != null ? r.getEnhancementBackend() : null,
            r != null ? r.getModelVersion() : null,
            r != null ? r.getPolicyVersion() : null,
            r != null ? r.getReviewStatus() : KycReviewDecisionStatus.PENDING_REVIEW,
            true,
            s.isManualReviewRequested(),
            authHint,
            publicAuthorizationReference,
            verificationReceipt,
            s.getFailureSummary(),
            reasons != null ? reasons : List.of(),
            disclaimers,
            durationMs,
            s.getCreatedAt(),
            s.getCompletedAt()
        );
    }

    private record EligibilityEvaluation(
        boolean eligible,
        List<String> blockingReasons,
        List<KycEligibilityCheckDto> checks,
        boolean hasActiveBiometricConsent
    ) {
        KycEligibilityResponse toResponse(Worker w, Project p, WorkZone z, WorkerShift s) {
            return new KycEligibilityResponse(
                w.getId(),
                w.getWorkerCode(),
                w.getFullName(),
                w.getCurrentStatus().name(),
                eligible,
                blockingReasons,
                checks,
                p.getId(),
                p.getProjectCode(),
                z.getId(),
                z.getZoneCode(),
                s.getId(),
                s.getShiftCode(),
                hasActiveBiometricConsent,
                true
            );
        }
    }

    private record PolicyDecisionOutcome(
        KycAuthorizationStatus overallStatus,
        KycStageStatus effectiveFaceMatchStatus,
        KycStageStatus effectiveLivenessStatus,
        KycReviewDecisionStatus reviewStatus,
        boolean manualReviewRequired,
        String failureSummary,
        List<String> reasons
    ) {}
}
