package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.audit.AuditOutcome;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.evidence.model.GeofenceStatus;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;
import com.infrapulse.modules.workertrust.enums.KycReviewDecisionStatus;
import com.infrapulse.modules.workertrust.enums.SuspensionStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.HashUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class WorkerAuthorizationService {

    public record IssuedAuthorizationBundle(
        WorkerShiftAuthorization authorization,
        WorkerVerificationAuditEvent auditEvent,
        VerificationReceiptDto receipt
    ) {}

    private final WorkerShiftAuthorizationRepository authorizationRepository;
    private final WorkerAuthorizationRevocationRepository revocationRepository;
    private final WorkerVerificationAuditEventRepository auditEventRepository;
    private final WorkerKycSessionRepository sessionRepository;
    private final WorkerKycResultRepository resultRepository;
    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerTrustPolicyRepository policyRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final VendorRepository vendorRepository;
    private final WorkerService workerService;
    private final WorkerShiftJwtProvider jwtProvider;
    private final WorkerVerificationAuditService verificationAuditService;

    private WorkerNotificationService notificationService;

    public WorkerAuthorizationService(
        WorkerShiftAuthorizationRepository authorizationRepository,
        WorkerAuthorizationRevocationRepository revocationRepository,
        WorkerVerificationAuditEventRepository auditEventRepository,
        WorkerKycSessionRepository sessionRepository,
        WorkerKycResultRepository resultRepository,
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerAccessSuspensionRepository suspensionRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerTrustPolicyRepository policyRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        VendorRepository vendorRepository,
        WorkerService workerService,
        WorkerShiftJwtProvider jwtProvider,
        WorkerVerificationAuditService verificationAuditService
    ) {
        this.authorizationRepository = authorizationRepository;
        this.revocationRepository = revocationRepository;
        this.auditEventRepository = auditEventRepository;
        this.sessionRepository = sessionRepository;
        this.resultRepository = resultRepository;
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.suspensionRepository = suspensionRepository;
        this.assignmentRepository = assignmentRepository;
        this.policyRepository = policyRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.vendorRepository = vendorRepository;
        this.workerService = workerService;
        this.jwtProvider = jwtProvider;
        this.verificationAuditService = verificationAuditService;
    }

    @Autowired(required = false)
    public void setNotificationService(WorkerNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Transactional
    public IssuedAuthorizationBundle issueForVerifiedSession(
        WorkerKycSession session,
        WorkerKycResult result,
        User actor
    ) {
        if (session == null) {
            throw new BadRequestException("KYC session is required to issue shift authorization.");
        }
        if (session.getStatus() != KycAuthorizationStatus.VERIFIED && session.getStatus() != KycAuthorizationStatus.AUTHORIZED) {
            throw new BadRequestException("Cannot issue shift authorization unless session is VERIFIED. Current status: " + session.getStatus());
        }

        Optional<WorkerShiftAuthorization> existingOpt = authorizationRepository.findFirstBySessionIdOrderByIssuedAtDesc(session.getId());
        if (existingOpt.isPresent() && existingOpt.get().getStatus() == KycAuthorizationStatus.AUTHORIZED) {
            WorkerShiftAuthorization existing = existingOpt.get();
            WorkerVerificationAuditEvent ev = auditEventRepository.findFirstByAuthorizationIdOrderByCreatedAtDesc(existing.getId()).orElse(null);
            return new IssuedAuthorizationBundle(existing, ev, verificationAuditService.buildReceipt(existing, ev));
        }

        WorkerTrustPolicy policy = getPolicy();
        Instant issuedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Instant maxPolicyExpiry = issuedAt.plus(Math.max(15, policy.getKycAuthExpiryMinutes()), ChronoUnit.MINUTES);
        Instant shiftEnd = session.getShift().getEndTime() != null
            ? session.getShift().getEndTime().truncatedTo(ChronoUnit.SECONDS)
            : null;
        if (shiftEnd != null && !shiftEnd.isAfter(issuedAt)) {
            throw new BadRequestException("Cannot issue shift authorization because shift " + session.getShift().getShiftCode() + " has already ended.");
        }
        Instant expiresAt = (shiftEnd != null && shiftEnd.isBefore(maxPolicyExpiry)) ? shiftEnd : maxPolicyExpiry;

        long seq = authorizationRepository.getNextAuthSequence();
        String publicReference = String.format("WORKER-AUTH-%d-%06d", Year.now().getValue(), seq);
        String authId = UUID.randomUUID().toString();
        String jti = UUID.randomUUID().toString();

        WorkerShiftJwtProvider.MintedShiftToken minted = jwtProvider.mintShiftToken(
            authId,
            publicReference,
            jti,
            session.getWorker(),
            session.getProject(),
            session.getWorkZone(),
            session.getShift(),
            result != null ? result.getPolicyVersion() : policy.getKycPolicyVersion(),
            policy.getActiveSigningKeyVersion(),
            issuedAt,
            expiresAt
        );

        WorkerShiftAuthorization auth = new WorkerShiftAuthorization();
        auth.setId(authId);
        auth.setPublicReference(publicReference);
        auth.setWorker(session.getWorker());
        auth.setProject(session.getProject());
        auth.setWorkZone(session.getWorkZone());
        auth.setShift(session.getShift());
        auth.setSession(session);
        auth.setJwtJti(minted.jti());
        auth.setTokenHash(HashUtil.sha256(minted.compactJwt()));
        auth.setIssuedAt(issuedAt);
        auth.setExpiresAt(expiresAt);
        auth.setStatus(KycAuthorizationStatus.AUTHORIZED);
        auth.setSigningKeyVersion(minted.keyVersion());

        WorkerShiftAuthorization savedAuth = authorizationRepository.save(auth);
        session.setStatus(KycAuthorizationStatus.AUTHORIZED);
        sessionRepository.save(session);

        WorkerVerificationAuditEvent auditEvent = verificationAuditService.appendVerificationEvent(
            "WORKER_PRE_SHIFT_VERIFICATION",
            AuditOutcome.SUCCESS,
            session,
            result,
            savedAuth,
            actor,
            String.format("Issued shift authorization %s for worker %s on project %s zone %s shift %s",
                publicReference, session.getWorker().getWorkerCode(), session.getProject().getProjectCode(),
                session.getWorkZone().getZoneCode(), session.getShift().getShiftCode())
        );

        savedAuth.setAuditEventHash(auditEvent.getEventHash());
        savedAuth = authorizationRepository.save(savedAuth);

        VerificationReceiptDto receipt = verificationAuditService.buildReceipt(savedAuth, auditEvent);
        return new IssuedAuthorizationBundle(savedAuth, auditEvent, receipt);
    }

    /**
     * Internal test/service helper allowing deterministic inspection of asymmetric JWT claims & cryptographic signature verification
     * while keeping raw JWTs strictly excluded from REST receipts and logs.
     */
    @Transactional(readOnly = true)
    public String mintDiagnosticShiftJwtForSession(String authorizationId) {
        WorkerShiftAuthorization auth = authorizationRepository.findById(authorizationId)
            .orElseThrow(() -> new ResourceNotFoundException("Shift authorization not found: " + authorizationId));
        return jwtProvider.mintShiftToken(
            auth.getId(),
            auth.getPublicReference(),
            auth.getJwtJti(),
            auth.getWorker(),
            auth.getProject(),
            auth.getWorkZone(),
            auth.getShift(),
            getPolicy().getKycPolicyVersion(),
            auth.getSigningKeyVersion(),
            auth.getIssuedAt().truncatedTo(ChronoUnit.SECONDS),
            auth.getExpiresAt().truncatedTo(ChronoUnit.SECONDS)
        ).compactJwt();
    }

    @Transactional
    public WorkerShiftAuthorizationDto processManualReviewDecision(
        String sessionIdOrRef,
        ManualKycReviewRequest request,
        User reviewer
    ) {
        assertSupervisorRole(reviewer, "Only authorized supervisors (Admin, Project Manager, Field Engineer) can finalize manual KYC decisions.");

        if (request.decision() != KycReviewDecisionStatus.APPROVED && request.decision() != KycReviewDecisionStatus.REJECTED) {
            throw new BadRequestException("Manual decision must be either APPROVED or REJECTED.");
        }

        WorkerKycSession session = sessionRepository.findById(sessionIdOrRef)
            .or(() -> sessionRepository.findBySessionReference(sessionIdOrRef))
            .orElseThrow(() -> new ResourceNotFoundException("KYC session not found: " + sessionIdOrRef));

        if (session.getStatus() == KycAuthorizationStatus.AUTHORIZED) {
            throw new BadRequestException("Session " + session.getSessionReference() + " is already AUTHORIZED.");
        }
        if (session.getStatus() == KycAuthorizationStatus.REVOKED) {
            throw new BadRequestException("Session " + session.getSessionReference() + " was REVOKED and cannot be manually re-approved.");
        }

        Worker worker = session.getWorker();
        if (worker.isArchived() || worker.getCurrentStatus() == WorkerStatus.SUSPENDED
            || suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)) {
            throw new BadRequestException("Manual approval blocked: Worker is suspended or archived.");
        }
        if (worker.getCurrentStatus() != WorkerStatus.APPROVED
            && worker.getCurrentStatus() != WorkerStatus.ASSIGNED
            && worker.getCurrentStatus() != WorkerStatus.ACTIVE_ON_SITE) {
            throw new BadRequestException("Manual approval blocked: Worker has not been approved by Project Manager.");
        }
        if (assignmentRepository.findActiveAssignmentForWorkerAndProjectAndZone(
                worker.getId(), session.getProject().getId(), session.getWorkZone().getId(), LocalDate.now()).isEmpty()) {
            throw new BadRequestException("Manual approval blocked: Worker no longer holds an active zone assignment.");
        }
        if (!session.getShift().isEligibleAt(Instant.now())) {
            throw new BadRequestException("Manual approval blocked: Shift " + session.getShift().getShiftCode() + " is no longer active.");
        }

        if (request.decision() == KycReviewDecisionStatus.APPROVED
            && session.getGeofenceStatus() == GeofenceStatus.OUT_OF_BOUNDS
            && !Boolean.TRUE.equals(request.confirmPhysicalGatePresence())) {
            throw new BadRequestException("Geofence status was OUT_OF_BOUNDS; supervisor must explicitly confirm physical gate presence to override.");
        }

        WorkerKycResult result = resultRepository.findFirstBySessionIdOrderByCreatedAtDesc(session.getId())
            .orElseThrow(() -> new BadRequestException("No KYC verification result record found for session."));

        result.setReviewStatus(request.decision());
        result.setReviewedBy(reviewer);
        result.setReviewNotes(request.notes().trim());
        result.setReviewedAt(Instant.now());
        resultRepository.save(result);

        if (request.decision() == KycReviewDecisionStatus.APPROVED) {
            session.setStatus(KycAuthorizationStatus.VERIFIED);
            session.setManualReviewRequested(false);
            session.setFailureSummary(null);
            session.setCompletedAt(Instant.now());
            sessionRepository.save(session);

            IssuedAuthorizationBundle issued = issueForVerifiedSession(session, result, reviewer);
            notifyVendor(worker, "WORKER_KYC_MANUAL_APPROVED",
                String.format("Supervisor approved manual pre-shift verification (%s) for worker %s.",
                    issued.authorization().getPublicReference(), worker.getWorkerCode()),
                issued.authorization().getId());

            return toAuthorizationDto(issued.authorization());
        }

        session.setStatus(KycAuthorizationStatus.FAILED);
        session.setManualReviewRequested(false);
        session.setFailureSummary("Rejected by supervisor: " + request.notes().trim());
        session.setCompletedAt(Instant.now());
        sessionRepository.save(session);

        verificationAuditService.appendVerificationEvent(
            "WORKER_PRE_SHIFT_KYC_MANUAL_REJECTED",
            AuditOutcome.FAILURE,
            session,
            result,
            null,
            reviewer,
            String.format("Supervisor rejected pre-shift verification session %s for worker %s: %s",
                session.getSessionReference(), worker.getWorkerCode(), request.notes().trim())
        );

        notifyVendor(worker, "WORKER_KYC_MANUAL_REJECTED",
            String.format("Supervisor rejected pre-shift verification %s for worker %s: %s",
                session.getSessionReference(), worker.getWorkerCode(), request.notes().trim()),
            session.getId());

        return null;
    }

    @Transactional
    public WorkerShiftAuthorizationDto revokeAuthorization(
        String referenceOrId,
        RevokeAuthorizationRequest request,
        User actor
    ) {
        assertSupervisorRole(actor, "Only authorized supervisors (Admin, Project Manager, Field Engineer) may revoke shift authorizations.");

        WorkerShiftAuthorization auth = resolveAuthorization(referenceOrId);
        if (auth.getStatus() == KycAuthorizationStatus.REVOKED) {
            throw new BadRequestException("Shift authorization " + auth.getPublicReference() + " is already REVOKED.");
        }

        auth.setStatus(KycAuthorizationStatus.REVOKED);
        WorkerShiftAuthorization saved = authorizationRepository.save(auth);

        WorkerAuthorizationRevocation revocation = new WorkerAuthorizationRevocation(saved, request.reason().trim(), actor);
        revocationRepository.save(revocation);

        WorkerKycSession session = saved.getSession();
        session.setStatus(KycAuthorizationStatus.REVOKED);
        session.setFailureSummary("Shift authorization revoked: " + request.reason().trim());
        sessionRepository.save(session);

        WorkerKycResult result = resultRepository.findFirstBySessionIdOrderByCreatedAtDesc(session.getId()).orElse(null);
        verificationAuditService.appendVerificationEvent(
            "WORKER_SHIFT_AUTH_REVOKED",
            AuditOutcome.SUCCESS,
            session,
            result,
            saved,
            actor,
            String.format("Revoked shift authorization %s for worker %s: %s",
                saved.getPublicReference(), saved.getWorker().getWorkerCode(), request.reason().trim())
        );

        notifyVendor(saved.getWorker(), "WORKER_SHIFT_AUTH_REVOKED",
            String.format("Shift authorization %s for worker %s was revoked: %s",
                saved.getPublicReference(), saved.getWorker().getWorkerCode(), request.reason().trim()),
            saved.getId());

        return toAuthorizationDto(saved);
    }

    @Transactional(readOnly = true)
    public ShiftAuthorizationValidationResponse validateShiftAuthorization(
        ValidateShiftAuthorizationRequest request,
        User currentUser
    ) {
        Worker worker = resolveWorker(request.workerId());
        workerService.assertVendorOwnershipIfVendor(worker, currentUser);

        Project project = projectRepository.findById(request.projectId())
            .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + request.projectId()));
        WorkZone workZone = workZoneRepository.findById(request.workZoneId())
            .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + request.workZoneId()));

        if (worker.isArchived() || worker.getCurrentStatus() == WorkerStatus.SUSPENDED
            || suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)) {
            return invalidValidation("WORKER_SUSPENDED_OR_ARCHIVED", KycAuthorizationStatus.REVOKED, null, worker, project, workZone, null);
        }

        if (assignmentRepository.findActiveAssignmentForWorkerAndProjectAndZone(
                worker.getId(), project.getId(), workZone.getId(), LocalDate.now()).isEmpty()) {
            return invalidValidation("NO_ACTIVE_ZONE_ASSIGNMENT", KycAuthorizationStatus.FAILED, null, worker, project, workZone, null);
        }

        // If raw JWT was submitted server-side, cryptographically verify signature & claims first
        Optional<WorkerShiftAuthorization> authOpt;
        if (request.signedShiftJwt() != null && !request.signedShiftJwt().isBlank()) {
            WorkerShiftJwtProvider.VerificationOutcome jwtOutcome = jwtProvider.parseAndValidate(request.signedShiftJwt());
            if (!jwtOutcome.valid()) {
                return invalidValidation("INVALID_OR_EXPIRED_JWT", KycAuthorizationStatus.FAILED, null, worker, project, workZone, null);
            }
            authOpt = authorizationRepository.findByJwtJti(jwtOutcome.jti());
            if (authOpt.isEmpty() || !HashUtil.sha256(request.signedShiftJwt().trim()).equals(authOpt.get().getTokenHash())) {
                return invalidValidation("JWT_TOKEN_HASH_MISMATCH", KycAuthorizationStatus.REVOKED, null, worker, project, workZone, null);
            }
        } else if (request.authorizationReference() != null && !request.authorizationReference().isBlank()) {
            String ref = request.authorizationReference().trim();
            authOpt = authorizationRepository.findByPublicReference(ref)
                .or(() -> authorizationRepository.findById(ref));
        } else if (request.shiftId() != null && !request.shiftId().isBlank()) {
            authOpt = authorizationRepository.findByWorkerIdAndProjectIdAndWorkZoneIdAndShiftIdAndStatusOrderByIssuedAtDesc(
                worker.getId(), project.getId(), workZone.getId(), request.shiftId(), KycAuthorizationStatus.AUTHORIZED
            ).stream().findFirst();
        } else {
            authOpt = authorizationRepository.findByWorkerIdOrderByIssuedAtDesc(worker.getId()).stream()
                .filter(a -> a.getProject().getId().equals(project.getId()) && a.getWorkZone().getId().equals(workZone.getId()))
                .findFirst();
        }

        if (authOpt.isEmpty()) {
            return invalidValidation("NO_SHIFT_AUTHORIZATION", KycAuthorizationStatus.PENDING, null, worker, project, workZone, null);
        }

        WorkerShiftAuthorization auth = authOpt.get();
        VerificationReceiptDto receipt = buildReceiptForAuth(auth);

        if (!auth.getWorker().getId().equals(worker.getId())) {
            return invalidValidation("WORKER_MISMATCH", KycAuthorizationStatus.FAILED, auth, worker, project, workZone, receipt);
        }
        if (!auth.getProject().getId().equals(project.getId())) {
            return invalidValidation("PROJECT_MISMATCH", KycAuthorizationStatus.FAILED, auth, worker, project, workZone, receipt);
        }
        if (!auth.getWorkZone().getId().equals(workZone.getId())) {
            return invalidValidation("ZONE_MISMATCH", KycAuthorizationStatus.FAILED, auth, worker, project, workZone, receipt);
        }
        if (request.shiftId() != null && !request.shiftId().isBlank() && !auth.getShift().getId().equals(request.shiftId())) {
            return invalidValidation("SHIFT_MISMATCH", KycAuthorizationStatus.FAILED, auth, worker, project, workZone, receipt);
        }
        if (auth.getStatus() == KycAuthorizationStatus.REVOKED) {
            return invalidValidation("AUTHORIZATION_REVOKED", KycAuthorizationStatus.REVOKED, auth, worker, project, workZone, receipt);
        }
        Instant now = Instant.now();
        if (auth.getStatus() != KycAuthorizationStatus.AUTHORIZED) {
            return invalidValidation("AUTHORIZATION_STATUS_" + auth.getStatus().name(), auth.getStatus(), auth, worker, project, workZone, receipt);
        }
        if (auth.isEffectivelyExpired(now) || !auth.getShift().isEligibleAt(now)) {
            return invalidValidation("AUTHORIZATION_OR_SHIFT_EXPIRED", KycAuthorizationStatus.EXPIRED, auth, worker, project, workZone, receipt);
        }

        return new ShiftAuthorizationValidationResponse(
            true,
            KycAuthorizationStatus.AUTHORIZED,
            null,
            auth.getPublicReference(),
            worker.getWorkerCode(),
            project.getProjectCode(),
            workZone.getZoneCode(),
            auth.getShift().getShiftCode(),
            receipt
        );
    }

    @Transactional(readOnly = true)
    public WorkerShiftAuthorizationDto getAuthorization(String referenceOrId, User currentUser) {
        WorkerShiftAuthorization auth = resolveAuthorization(referenceOrId);
        workerService.assertVendorOwnershipIfVendor(auth.getWorker(), currentUser);
        return toAuthorizationDto(auth);
    }

    @Transactional(readOnly = true)
    public List<WorkerShiftAuthorizationDto> listWorkerAuthorizations(String workerIdOrCode, User currentUser) {
        Worker worker = resolveWorker(workerIdOrCode);
        workerService.assertVendorOwnershipIfVendor(worker, currentUser);
        return authorizationRepository.findByWorkerIdOrderByIssuedAtDesc(worker.getId()).stream()
            .map(this::toAuthorizationDto)
            .toList();
    }

    @Transactional(readOnly = true)
    public Page<WorkerShiftAuthorizationDto> listAuthorizations(
        String projectId,
        KycAuthorizationStatus status,
        int page,
        int size,
        User currentUser
    ) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)));
        Page<WorkerShiftAuthorization> rawPage;
        if (projectId != null && !projectId.isBlank()) {
            rawPage = authorizationRepository.findByProjectIdOrderByIssuedAtDesc(projectId, pageable);
        } else if (status != null) {
            rawPage = authorizationRepository.findByStatusOrderByIssuedAtDesc(status, pageable);
        } else {
            rawPage = authorizationRepository.findAllByOrderByIssuedAtDesc(pageable);
        }

        if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            Vendor callerVendor = vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found"));
            List<WorkerShiftAuthorizationDto> filtered = rawPage.getContent().stream()
                .filter(a -> associationRepository.existsByWorkerIdAndVendorIdAndAssociationStatus(
                    a.getWorker().getId(), callerVendor.getId(), "ACTIVE"))
                .map(this::toAuthorizationDto)
                .toList();
            return new PageImpl<>(filtered, pageable, filtered.size());
        }

        return rawPage.map(this::toAuthorizationDto);
    }

    @Transactional(readOnly = true)
    public VerificationReceiptDto getVerificationReceipt(String sessionOrAuthRef, User currentUser) {
        WorkerShiftAuthorization auth = authorizationRepository.findByPublicReference(sessionOrAuthRef)
            .or(() -> authorizationRepository.findById(sessionOrAuthRef))
            .or(() -> authorizationRepository.findFirstBySessionIdOrderByIssuedAtDesc(sessionOrAuthRef))
            .or(() -> sessionRepository.findBySessionReference(sessionOrAuthRef)
                .flatMap(s -> authorizationRepository.findFirstBySessionIdOrderByIssuedAtDesc(s.getId())))
            .orElseThrow(() -> new ResourceNotFoundException("Verification receipt not available or authorization not yet issued for: " + sessionOrAuthRef));

        workerService.assertVendorOwnershipIfVendor(auth.getWorker(), currentUser);
        return buildReceiptForAuth(auth);
    }

    @Transactional(readOnly = true)
    public WorkerKycPolicyDto getKycPolicy() {
        WorkerTrustPolicy p = getPolicy();
        return toPolicyDto(p);
    }

    @Transactional
    public WorkerKycPolicyDto updateKycPolicy(UpdateKycPolicyRequest request, User admin) {
        if (admin == null || admin.getRole() != UserRole.PLATFORM_ADMIN) {
            throw new ForbiddenException("Only Platform Administrators can modify Worker KYC thresholds or signing key policies.");
        }

        WorkerTrustPolicy policy = policyRepository.findByPolicyKey("DEFAULT").orElseGet(() -> {
            WorkerTrustPolicy np = new WorkerTrustPolicy();
            np.setPolicyKey("DEFAULT");
            return np;
        });

        if (request.kycEnabled() != null) policy.setKycEnabled(request.kycEnabled());
        if (request.kycFaceMatchThreshold() != null) policy.setKycFaceMatchThreshold(request.kycFaceMatchThreshold());
        if (request.kycWeakMatchThreshold() != null) policy.setKycWeakMatchThreshold(request.kycWeakMatchThreshold());
        if (request.kycLivenessThreshold() != null) policy.setKycLivenessThreshold(request.kycLivenessThreshold());
        if (request.kycMaxGpsAccuracyMeters() != null) policy.setKycMaxGpsAccuracyMeters(request.kycMaxGpsAccuracyMeters());
        if (request.kycChallengeTtlSeconds() != null) policy.setKycChallengeTtlSeconds(request.kycChallengeTtlSeconds());
        if (request.kycAuthExpiryMinutes() != null) policy.setKycAuthExpiryMinutes(request.kycAuthExpiryMinutes());
        if (request.kycTempRetentionSeconds() != null) policy.setKycTempRetentionSeconds(request.kycTempRetentionSeconds());
        if (request.activeSigningKeyVersion() != null && !request.activeSigningKeyVersion().isBlank()) {
            policy.setActiveSigningKeyVersion(request.activeSigningKeyVersion().trim());
        }

        if (policy.getKycWeakMatchThreshold() > policy.getKycFaceMatchThreshold()) {
            throw new BadRequestException("Weak face match threshold cannot exceed strong face match threshold.");
        }

        policy.setUpdatedBy(admin);
        WorkerTrustPolicy saved = policyRepository.save(policy);
        return toPolicyDto(saved);
    }

    // ---- Internal Helpers ----

    private VerificationReceiptDto buildReceiptForAuth(WorkerShiftAuthorization auth) {
        WorkerVerificationAuditEvent auditEvent = auditEventRepository.findFirstByAuthorizationIdOrderByCreatedAtDesc(auth.getId())
            .or(() -> auditEventRepository.findFirstBySessionIdOrderByCreatedAtDesc(auth.getSession().getId()))
            .orElse(null);
        return verificationAuditService.buildReceipt(auth, auditEvent);
    }

    public WorkerShiftAuthorizationDto toAuthorizationDto(WorkerShiftAuthorization a) {
        KycAuthorizationStatus effectiveStatus = a.getStatus();
        if (effectiveStatus == KycAuthorizationStatus.AUTHORIZED && a.isEffectivelyExpired(Instant.now())) {
            effectiveStatus = KycAuthorizationStatus.EXPIRED;
        }
        WorkerAuthorizationRevocation revocation = revocationRepository.findByAuthorizationIdOrderByRevokedAtDesc(a.getId())
            .stream().findFirst().orElse(null);

        VerificationReceiptDto receipt = buildReceiptForAuth(a);

        return new WorkerShiftAuthorizationDto(
            a.getId(),
            a.getPublicReference(),
            a.getWorker().getId(),
            a.getWorker().getWorkerCode(),
            a.getWorker().getFullName(),
            a.getProject().getId(),
            a.getProject().getProjectCode(),
            a.getWorkZone().getId(),
            a.getWorkZone().getZoneCode(),
            a.getShift().getId(),
            a.getShift().getShiftCode(),
            a.getSession().getId(),
            a.getSession().getSessionReference(),
            a.getJwtJti(),
            a.getTokenHash(),
            effectiveStatus,
            a.getIssuedAt(),
            a.getExpiresAt(),
            a.getAuditEventHash(),
            a.getSigningKeyVersion(),
            revocation != null ? revocation.getReason() : null,
            revocation != null && revocation.getRevokedBy() != null ? revocation.getRevokedBy().getFullName() : null,
            revocation != null ? revocation.getRevokedAt() : null,
            receipt
        );
    }

    private ShiftAuthorizationValidationResponse invalidValidation(
        String blockingReason,
        KycAuthorizationStatus status,
        WorkerShiftAuthorization auth,
        Worker worker,
        Project project,
        WorkZone workZone,
        VerificationReceiptDto receipt
    ) {
        return new ShiftAuthorizationValidationResponse(
            false,
            status,
            blockingReason,
            auth != null ? auth.getPublicReference() : null,
            worker.getWorkerCode(),
            project.getProjectCode(),
            workZone.getZoneCode(),
            auth != null ? auth.getShift().getShiftCode() : null,
            receipt
        );
    }

    private WorkerShiftAuthorization resolveAuthorization(String referenceOrId) {
        if (referenceOrId == null || referenceOrId.isBlank()) {
            throw new BadRequestException("Authorization reference or ID is required.");
        }
        String trimmed = referenceOrId.trim();
        return authorizationRepository.findByPublicReference(trimmed)
            .or(() -> authorizationRepository.findById(trimmed))
            .orElseThrow(() -> new ResourceNotFoundException("Shift authorization not found: " + trimmed));
    }

    private Worker resolveWorker(String workerIdOrCode) {
        String trimmed = workerIdOrCode.trim();
        return workerRepository.findById(trimmed)
            .or(() -> workerRepository.findByWorkerCode(trimmed))
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + trimmed));
    }

    private WorkerTrustPolicy getPolicy() {
        return policyRepository.findByPolicyKey("DEFAULT").orElseGet(WorkerTrustPolicy::new);
    }

    private WorkerKycPolicyDto toPolicyDto(WorkerTrustPolicy p) {
        return new WorkerKycPolicyDto(
            p.getPolicyKey(),
            p.isKycEnabled(),
            p.getKycFaceMatchThreshold(),
            p.getKycWeakMatchThreshold(),
            p.getKycLivenessThreshold(),
            p.getKycMaxGpsAccuracyMeters(),
            p.getKycChallengeTtlSeconds(),
            p.getKycAuthExpiryMinutes(),
            p.getKycTempRetentionSeconds(),
            p.getKycPolicyVersion(),
            p.getActiveSigningKeyVersion(),
            jwtProvider.getPublicKeySha256Fingerprint(),
            p.getUpdatedAt()
        );
    }

    private void assertSupervisorRole(User user, String msg) {
        if (user == null || (user.getRole() != UserRole.PLATFORM_ADMIN
            && user.getRole() != UserRole.PROJECT_MANAGER
            && user.getRole() != UserRole.FIELD_ENGINEER)) {
            throw new ForbiddenException(msg);
        }
    }

    private void notifyVendor(Worker worker, String type, String message, String refId) {
        if (notificationService != null) {
            notificationService.notifyVendorOwner(worker, type, message, "WORKER_SHIFT_AUTHORIZATION", refId);
        }
    }
}
