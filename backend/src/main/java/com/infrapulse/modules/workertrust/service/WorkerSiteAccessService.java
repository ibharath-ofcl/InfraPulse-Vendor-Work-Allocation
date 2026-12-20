package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.HashUtil;
import com.infrapulse.security.TenantAccessGuard;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkerSiteAccessService {

    private static final Logger log = LoggerFactory.getLogger(WorkerSiteAccessService.class);

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerCertificationRepository certificationRepository;
    private final WorkerQrCredentialRepository qrCredentialRepository;
    private final WorkerSiteAccessRepository siteAccessRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final WorkerService workerService;
    private final AuditService auditService;

    private WorkerTrustPolicyRepository policyRepository;
    private WorkerNotificationService notificationService;
    private WorkerAuthorizationService authorizationService;
    private VendorRepository vendorRepository;
    private TenantAccessGuard tenantAccessGuard;

    public WorkerSiteAccessService(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerCertificationRepository certificationRepository,
        WorkerQrCredentialRepository qrCredentialRepository,
        WorkerSiteAccessRepository siteAccessRepository,
        WorkerAccessSuspensionRepository suspensionRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        WorkerService workerService,
        AuditService auditService
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.assignmentRepository = assignmentRepository;
        this.certificationRepository = certificationRepository;
        this.qrCredentialRepository = qrCredentialRepository;
        this.siteAccessRepository = siteAccessRepository;
        this.suspensionRepository = suspensionRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.workerService = workerService;
        this.auditService = auditService;
    }

    @Autowired(required = false)
    public void setPolicyRepository(WorkerTrustPolicyRepository policyRepository) {
        this.policyRepository = policyRepository;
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
    public void setVendorRepository(VendorRepository vendorRepository) {
        this.vendorRepository = vendorRepository;
    }

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Transactional
    public WorkerQrBadgeResponse generateOrGetQrBadge(String workerId, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));

        workerService.assertVendorOwnershipIfVendor(worker, currentUser);

        if (worker.getCurrentStatus() != WorkerStatus.APPROVED &&
            worker.getCurrentStatus() != WorkerStatus.ASSIGNED &&
            worker.getCurrentStatus() != WorkerStatus.ACTIVE_ON_SITE) {
            throw new BadRequestException("Worker must be in APPROVED or ASSIGNED status to have an active QR badge. Current status: " + worker.getCurrentStatus());
        }

        if (suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)) {
            throw new BadRequestException("Cannot generate badge for SUSPENDED worker");
        }

        int validityDays = getValidityDays();
        WorkerQrCredential credential = qrCredentialRepository
            .findFirstByWorkerIdAndCredentialStatusOrderByIssuedAtDesc(worker.getId(), CredentialStatus.ACTIVE)
            .filter(WorkerQrCredential::isValid)
            .orElseGet(() -> issueNewCredential(worker, currentUser, validityDays));

        return toBadgeResponse(worker, credential);
    }

    @Transactional
    public WorkerQrBadgeResponse revokeQrBadge(String workerId, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));

        WorkerQrCredential cred = qrCredentialRepository
            .findFirstByWorkerIdAndCredentialStatusOrderByIssuedAtDesc(worker.getId(), CredentialStatus.ACTIVE)
            .orElseThrow(() -> new BadRequestException("Worker does not hold an active QR credential"));

        cred.setCredentialStatus(CredentialStatus.REVOKED);
        cred.setRevokedAt(Instant.now());
        WorkerQrCredential saved = qrCredentialRepository.save(cred);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_QR_REVOKED",
            "WORKER_QR",
            worker.getId(),
            "QR access credential revoked for worker " + worker.getWorkerCode(),
            "QR_CREDENTIAL_REVOCATION"
        );

        return toBadgeResponse(worker, saved);
    }

    @Transactional
    public WorkerQrBadgeResponse regenerateQrBadge(String workerId, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));

        if (worker.getCurrentStatus() != WorkerStatus.APPROVED &&
            worker.getCurrentStatus() != WorkerStatus.ASSIGNED &&
            worker.getCurrentStatus() != WorkerStatus.ACTIVE_ON_SITE) {
            throw new BadRequestException("Only APPROVED workers can rotate QR credentials");
        }

        if (suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)) {
            throw new BadRequestException("Cannot regenerate QR credential for a SUSPENDED worker");
        }

        qrCredentialRepository.findFirstByWorkerIdAndCredentialStatusOrderByIssuedAtDesc(
            worker.getId(), CredentialStatus.ACTIVE
        ).ifPresent(oldCred -> {
            oldCred.setCredentialStatus(CredentialStatus.REVOKED);
            oldCred.setRevokedAt(Instant.now());
            qrCredentialRepository.save(oldCred);
        });

        WorkerQrCredential cred = issueNewCredential(worker, currentUser, getValidityDays());

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_QR_REGENERATED",
            "WORKER_QR",
            worker.getId(),
            "QR access credential rotated/regenerated for worker " + worker.getWorkerCode(),
            "QR_CREDENTIAL_ROTATION"
        );

        return toBadgeResponse(worker, cred);
    }

    @Transactional(readOnly = true)
    public SiteAccessScanResult validateQrAccess(SiteCheckInRequest request) {
        ResolutionOutcome resolved = resolveWorkerStrictly(request.tokenOrWorkerCode().trim());
        Project project = projectRepository.findById(request.projectId())
            .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + request.projectId()));

        WorkZone workZone = null;
        if (request.workZoneId() != null && !request.workZoneId().isBlank()) {
            workZone = workZoneRepository.findById(request.workZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Work Zone not found with ID: " + request.workZoneId()));
        }

        GateValidationDecision decision = evaluateGateAccess(resolved, project, workZone, true, request.shiftAuthorizationRef());
        if (!decision.allowed()) {
            return buildBlockedResult(decision.blockingReason(), decision.reason(), decision.worker(), project, decision.effectiveZone());
        }

        Worker worker = decision.worker();
        WorkZone zone = decision.effectiveZone();
        String vendorName = associationRepository.findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE")
            .map(a -> a.getVendor().getCompanyName()).orElse("Unassigned");

        return new SiteAccessScanResult(
            true,
            SiteAccessStatus.ALLOW_ENTRY,
            null,
            decision.shiftAuthorization() != null
                ? "QR & Shift Authorization Validated (" + decision.shiftAuthorization().getPublicReference() + "). Ready to record site entry."
                : "QR Validated: Worker approved and authorized for this site and zone. Ready to record site entry.",
            null,
            worker.getId(),
            worker.getWorkerCode(),
            worker.getFullName(),
            worker.getJobRole(),
            vendorName,
            project.getId(),
            project.getProjectName(),
            zone != null ? zone.getId() : null,
            zone != null ? zone.getZoneName() : null,
            worker.getPhotoReference(),
            Instant.now(),
            decision.shiftAuthorization() != null ? decision.shiftAuthorization().getPublicReference() : null
        );
    }

    @Transactional
    public SiteAccessScanResult checkIn(SiteCheckInRequest request, User recordingOfficer) {
        log.info("Processing site check-in attempt for project={}", request.projectId());

        ResolutionOutcome resolved = resolveWorkerStrictly(request.tokenOrWorkerCode().trim());
        Project project = projectRepository.findById(request.projectId())
            .orElseThrow(() -> new ResourceNotFoundException("Project not found with ID: " + request.projectId()));

        WorkZone workZone = null;
        if (request.workZoneId() != null && !request.workZoneId().isBlank()) {
            workZone = workZoneRepository.findById(request.workZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Work Zone not found with ID: " + request.workZoneId()));
        }

        GateValidationDecision decision = evaluateGateAccess(resolved, project, workZone, false, request.shiftAuthorizationRef());
        Worker worker = decision.worker();
        WorkZone effectiveZone = decision.effectiveZone();

        if (!decision.allowed()) {
            recordSiteAccess(worker, project, effectiveZone, SiteAccessStatus.BLOCK_ENTRY, "DENIED",
                recordingOfficer, decision.blockingReason().name(), request);

            if (notificationService != null && worker != null) {
                notificationService.notifyRoles(
                    List.of(UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
                    "SITE_ACCESS_DENIED",
                    String.format("Site entry DENIED for %s (%s) on Project %s: %s",
                        worker.getFullName(), worker.getWorkerCode(), project.getProjectCode(), decision.blockingReason()),
                    "SITE_ACCESS",
                    worker.getId()
                );
            }

            return buildBlockedResult(decision.blockingReason(), decision.reason(), worker, project, effectiveZone);
        }

        Optional<WorkerVendorAssociation> assocOpt = associationRepository.findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE");
        String vendorName = assocOpt.map(a -> a.getVendor().getCompanyName()).orElse("Unassigned");

        WorkerSiteAccess access = new WorkerSiteAccess(
            worker,
            project,
            effectiveZone,
            Instant.now(),
            SiteAccessStatus.ALLOW_ENTRY,
            recordingOfficer,
            null
        );
        access.setDeviceReference(request.deviceReference());
        access.setActionType("ENTRY");
        if (decision.shiftAuthorization() != null) {
            access.setShiftAuthorizationRef(decision.shiftAuthorization().getPublicReference());
            access.setShift(decision.shiftAuthorization().getShift());
        }
        applyGpsMetadata(access, request);
        WorkerSiteAccess savedAccess = siteAccessRepository.save(access);

        worker.setCurrentStatus(WorkerStatus.ACTIVE_ON_SITE);
        workerRepository.save(worker);

        auditService.recordEvent(
            recordingOfficer.getId(),
            "WORKER_SITE_ENTRY_ALLOWED",
            "SITE_ACCESS",
            worker.getId(),
            String.format("Site entry ALLOWED for worker %s (%s) at Project %s / Zone %s%s",
                worker.getWorkerCode(), worker.getFullName(), project.getProjectCode(), effectiveZone.getZoneCode(),
                decision.shiftAuthorization() != null ? " [ShiftAuth: " + decision.shiftAuthorization().getPublicReference() + "]" : ""),
            "GATE_ENTRY"
        );

        return new SiteAccessScanResult(
            true,
            SiteAccessStatus.ALLOW_ENTRY,
            null,
            decision.shiftAuthorization() != null
                ? "Access Granted: Pre-shift KYC (" + decision.shiftAuthorization().getPublicReference() + "), active allocation, and certifications verified."
                : "Access Granted: Worker identity, active project allocation, and safety certifications verified.",
            savedAccess.getId(),
            worker.getId(),
            worker.getWorkerCode(),
            worker.getFullName(),
            worker.getJobRole(),
            vendorName,
            project.getId(),
            project.getProjectName(),
            effectiveZone.getId(),
            effectiveZone.getZoneName(),
            worker.getPhotoReference(),
            savedAccess.getEntryTime(),
            decision.shiftAuthorization() != null ? decision.shiftAuthorization().getPublicReference() : null
        );
    }

    @Transactional
    public SiteAccessScanResult checkOut(SiteCheckOutRequest request, User recordingOfficer) {
        String input = request.identifier().trim();
        WorkerSiteAccess activeAccess = null;

        Optional<WorkerSiteAccess> byId = siteAccessRepository.findById(input);
        if (byId.isPresent()) {
            activeAccess = byId.get();
        } else {
            ResolutionOutcome resolved = resolveWorkerStrictly(input);
            if (resolved.worker() != null) {
                activeAccess = siteAccessRepository.findFirstByWorkerIdAndExitTimeIsNullAndAccessStatus(
                    resolved.worker().getId(), SiteAccessStatus.ALLOW_ENTRY
                ).orElse(null);
            }
        }

        if (activeAccess == null || activeAccess.getExitTime() != null) {
            throw new BadRequestException("No active on-site check-in session found for identifier: " + input);
        }

        activeAccess.setExitTime(Instant.now());
        activeAccess.setActionType("EXIT");
        WorkerSiteAccess updated = siteAccessRepository.save(activeAccess);

        Worker worker = activeAccess.getWorker();
        boolean hasAssignment = assignmentRepository.findActiveAssignmentForWorker(worker.getId(), LocalDate.now()).isPresent();
        worker.setCurrentStatus(hasAssignment ? WorkerStatus.ASSIGNED : WorkerStatus.APPROVED);
        workerRepository.save(worker);

        auditService.recordEvent(
            recordingOfficer.getId(),
            "WORKER_SITE_EXIT_RECORDED",
            "SITE_ACCESS",
            worker.getId(),
            String.format("Site exit recorded for worker %s (%s) at Project %s",
                worker.getWorkerCode(), worker.getFullName(),
                activeAccess.getProject() != null ? activeAccess.getProject().getProjectCode() : "N/A"),
            "GATE_EXIT"
        );

        Optional<WorkerVendorAssociation> assocOpt = associationRepository.findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE");
        String vendorName = assocOpt.map(a -> a.getVendor().getCompanyName()).orElse("Unassigned");

        return new SiteAccessScanResult(
            true,
            SiteAccessStatus.ALLOW_ENTRY,
            null,
            "Check-out successful. Site exit timestamp recorded.",
            updated.getId(),
            worker.getId(),
            worker.getWorkerCode(),
            worker.getFullName(),
            worker.getJobRole(),
            vendorName,
            activeAccess.getProject() != null ? activeAccess.getProject().getId() : null,
            activeAccess.getProject() != null ? activeAccess.getProject().getProjectName() : null,
            activeAccess.getWorkZone() != null ? activeAccess.getWorkZone().getId() : null,
            activeAccess.getWorkZone() != null ? activeAccess.getWorkZone().getZoneName() : null,
            worker.getPhotoReference(),
            updated.getExitTime()
        );
    }

    @Transactional(readOnly = true)
    public EmergencyHeadcountResponse getEmergencyHeadcount(String projectId, String workZoneId, User currentUser) {
        List<WorkerSiteAccess> onSite = siteAccessRepository.findCurrentlyOnSiteByProjectAndZone(projectId, workZoneId);

        Map<String, Long> byProject = onSite.stream()
            .filter(sa -> sa.getProject() != null)
            .collect(Collectors.groupingBy(sa -> sa.getProject().getProjectName(), Collectors.counting()));

        Map<String, Long> byZone = onSite.stream()
            .filter(sa -> sa.getWorkZone() != null)
            .collect(Collectors.groupingBy(sa -> sa.getWorkZone().getZoneName(), Collectors.counting()));

        Map<String, Long> byVendor = new HashMap<>();
        for (WorkerSiteAccess sa : onSite) {
            String vName = associationRepository.findFirstByWorkerIdAndAssociationStatus(sa.getWorker().getId(), "ACTIVE")
                .map(a -> a.getVendor().getCompanyName())
                .orElse("Independent / Unassigned");
            byVendor.put(vName, byVendor.getOrDefault(vName, 0L) + 1L);
        }

        List<WorkerSiteAccessDto> personnel = onSite.stream()
            .map(workerService::toSiteAccessDto)
            .toList();

        auditService.recordEvent(
            currentUser.getId(),
            "EMERGENCY_HEADCOUNT_VIEWED",
            "SITE_ACCESS",
            projectId != null ? projectId : "SYSTEM",
            "Emergency headcount requested. Total active personnel: " + onSite.size(),
            "EMERGENCY_HEADCOUNT"
        );

        return new EmergencyHeadcountResponse(
            onSite.size(),
            byProject,
            byZone,
            byVendor,
            personnel,
            Instant.now()
        );
    }

    @Transactional(readOnly = true)
    public Page<WorkerSiteAccessDto> getAttendanceHistory(String vendorId, int page, int size, User currentUser) {
        Pageable pageable = PageRequest.of(page, size);
        if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            Vendor vendor = vendorRepository != null
                ? vendorRepository.findByUserId(currentUser.getId()).orElse(null)
                : associationRepository.findAll().stream()
                    .filter(a -> a.getVendor().getUser() != null && a.getVendor().getUser().getId().equals(currentUser.getId()))
                    .map(WorkerVendorAssociation::getVendor)
                    .findFirst()
                    .orElse(null);
            if (vendor == null) {
                return Page.empty(pageable);
            }
            if (vendorId != null && !vendorId.isBlank() && !vendorId.equals(vendor.getId())) {
                throw new ForbiddenException("Vendors are only permitted to access their own attendance history.");
            }
            return siteAccessRepository.findByVendorId(vendor.getId(), pageable).map(workerService::toSiteAccessDto);
        } else if (vendorId != null && !vendorId.isBlank()) {
            if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
                tenantAccessGuard.assertCanAccessVendor(vendorId, currentUser);
            }
            return siteAccessRepository.findByVendorId(vendorId, pageable).map(workerService::toSiteAccessDto);
        } else if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            Set<String> managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(currentUser);
            if (managedProjectIds.isEmpty()) {
                return Page.empty(pageable);
            }
            return siteAccessRepository.findByProjectIdIn(managedProjectIds, pageable).map(workerService::toSiteAccessDto);
        }

        return siteAccessRepository.findAll(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "entryTime")))
            .map(workerService::toSiteAccessDto);
    }

    private GateValidationDecision evaluateGateAccess(
        ResolutionOutcome resolved,
        Project project,
        WorkZone requestedZone,
        boolean validationOnly,
        String explicitShiftAuthorizationRef
    ) {
        if (resolved.revokedOrInvalidToken()) {
            return GateValidationDecision.blocked(
                SiteBlockingReason.INVALID_OR_REVOKED_QR,
                "QR credential has been REVOKED, EXPIRED, or is invalid. Re-issue active badge before entry.",
                resolved.worker(),
                requestedZone
            );
        }

        Worker worker = resolved.worker();
        if (worker == null) {
            return GateValidationDecision.blocked(
                SiteBlockingReason.INVALID_OR_REVOKED_QR,
                "Invalid or unrecognized Worker QR credential / Worker ID",
                null,
                requestedZone
            );
        }

        if (suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)) {
            return GateValidationDecision.blocked(
                SiteBlockingReason.WORKER_SUSPENDED,
                "Worker site access is currently SUSPENDED due to an active safety or compliance hold",
                worker,
                requestedZone
            );
        }

        if (worker.getCurrentStatus() != WorkerStatus.APPROVED &&
            worker.getCurrentStatus() != WorkerStatus.ASSIGNED &&
            worker.getCurrentStatus() != WorkerStatus.ACTIVE_ON_SITE) {
            return GateValidationDecision.blocked(
                SiteBlockingReason.WORKER_NOT_APPROVED,
                "Worker has not been APPROVED by a Project Manager. Current status: " + worker.getCurrentStatus(),
                worker,
                requestedZone
            );
        }

        Optional<WorkerProjectAssignment> assignmentOpt = assignmentRepository.findActiveAssignmentForWorkerAndProject(
            worker.getId(), project.getId(), LocalDate.now()
        );
        if (assignmentOpt.isEmpty()) {
            return GateValidationDecision.blocked(
                SiteBlockingReason.NO_ACTIVE_ASSIGNMENT,
                "Worker does not have an active authorized assignment on Project: " + project.getProjectName(),
                worker,
                requestedZone
            );
        }

        WorkerProjectAssignment assignment = assignmentOpt.get();
        WorkZone effectiveZone = requestedZone != null ? requestedZone : assignment.getWorkZone();
        if (requestedZone != null && !requestedZone.getId().equals(assignment.getWorkZone().getId())) {
            return GateValidationDecision.blocked(
                SiteBlockingReason.WRONG_WORK_ZONE,
                "Worker is assigned to Zone " + assignment.getWorkZone().getZoneCode() + " (" + assignment.getWorkZone().getZoneName() + "), but attempted entry at Zone " + requestedZone.getZoneCode(),
                worker,
                effectiveZone
            );
        }

        List<WorkerCertification> certs = certificationRepository.findByWorkerId(worker.getId());
        boolean hasExpiredMandatory = certs.stream().anyMatch(c ->
            c.getVerificationStatus() == CertificationStatus.VERIFIED && c.isExpired()
        );
        if (hasExpiredMandatory) {
            return GateValidationDecision.blocked(
                SiteBlockingReason.CERTIFICATION_EXPIRED,
                "Worker possesses one or more EXPIRED mandatory safety certifications. Recertification required before site entry.",
                worker,
                effectiveZone
            );
        }

        if (!validationOnly) {
            Optional<WorkerSiteAccess> openSessionOpt = siteAccessRepository.findFirstByWorkerIdAndExitTimeIsNullAndAccessStatus(
                worker.getId(), SiteAccessStatus.ALLOW_ENTRY
            );
            if (openSessionOpt.isPresent()) {
                return GateValidationDecision.blocked(
                    SiteBlockingReason.ALREADY_CHECKED_IN,
                    "Worker is already checked in on-site (Active session since " + openSessionOpt.get().getEntryTime() + "). Check out previous session first.",
                    worker,
                    effectiveZone
                );
            }
        }

        WorkerShiftAuthorization verifiedAuth = null;
        if (authorizationService != null) {
            WorkerAuthorizationService.SiteGatePermitResult kycPermit =
                authorizationService.evaluateSiteEntryPreShiftPermit(worker, project, effectiveZone, explicitShiftAuthorizationRef);
            if (!kycPermit.permitted()) {
                return GateValidationDecision.blocked(
                    kycPermit.blockingReason(),
                    kycPermit.blockingDetail(),
                    worker,
                    effectiveZone
                );
            }
            verifiedAuth = kycPermit.authorization();
        }

        return GateValidationDecision.allowedDecision(worker, effectiveZone, verifiedAuth);
    }

    /**
     * Strictly resolves a worker without allowing revoked/expired QR tokens to bypass validation via workerCode fallback.
     */
    private ResolutionOutcome resolveWorkerStrictly(String input) {
        if (input.startsWith("INFRAPULSE:WRK:")) {
            String[] parts = input.split(":");
            if (parts.length < 4) {
                return new ResolutionOutcome(null, true);
            }
            String token = parts[2];
            String tokenHash = HashUtil.sha256(token);
            Optional<WorkerQrCredential> credOpt = qrCredentialRepository.findByTokenHash(tokenHash);
            if (credOpt.isEmpty()) {
                return new ResolutionOutcome(null, true);
            }
            WorkerQrCredential cred = credOpt.get();
            if (!cred.isValid()) {
                return new ResolutionOutcome(cred.getWorker(), true);
            }
            return new ResolutionOutcome(cred.getWorker(), false);
        }

        String hash = HashUtil.sha256(input);
        Optional<WorkerQrCredential> credByHash = qrCredentialRepository.findByTokenHash(hash);
        if (credByHash.isPresent()) {
            WorkerQrCredential cred = credByHash.get();
            if (!cred.isValid()) {
                return new ResolutionOutcome(cred.getWorker(), true);
            }
            return new ResolutionOutcome(cred.getWorker(), false);
        }

        if (policyRepository != null) {
            boolean strictQr = policyRepository.findByPolicyKey("DEFAULT")
                .map(WorkerTrustPolicy::isEnforceStrictQrOnly)
                .orElse(false);
            if (strictQr) {
                return new ResolutionOutcome(null, true);
            }
        }

        Optional<Worker> byCode = workerRepository.findByWorkerCode(input);
        if (byCode.isPresent()) {
            return new ResolutionOutcome(byCode.get(), false);
        }

        return new ResolutionOutcome(workerRepository.findById(input).orElse(null), false);
    }

    private WorkerQrCredential issueNewCredential(Worker worker, User issuer, int validityDays) {
        String opaqueToken = "WRK-SEC-" + UUID.randomUUID().toString().replace("-", "") + "-" + HashUtil.generateSecureRandomToken(16);
        String tokenHash = HashUtil.sha256(opaqueToken);
        String payload = "INFRAPULSE:WRK:" + opaqueToken + ":" + worker.getWorkerCode();
        WorkerQrCredential cred = new WorkerQrCredential(
            worker,
            tokenHash,
            payload,
            Instant.now().plus(validityDays, ChronoUnit.DAYS),
            issuer
        );
        return qrCredentialRepository.save(cred);
    }

    private WorkerQrBadgeResponse toBadgeResponse(Worker worker, WorkerQrCredential credential) {
        WorkerSummaryResponse summary = workerService.toSummaryResponse(worker);
        return new WorkerQrBadgeResponse(
            credential.getId(),
            worker.getId(),
            worker.getWorkerCode(),
            worker.getFullName(),
            worker.getJobRole(),
            worker.getPhotoReference(),
            summary.vendorName(),
            summary.vendorCode(),
            summary.activeProjectName(),
            summary.activeWorkZoneName(),
            credential.getTokenHash(),
            credential.getCredentialPayload(),
            credential.getCredentialStatus(),
            credential.getIssuedAt(),
            credential.getExpiresAt(),
            credential.isValid()
        );
    }

    private int getValidityDays() {
        if (policyRepository == null) return 180;
        return policyRepository.findByPolicyKey("DEFAULT")
            .map(p -> Math.max(7, p.getQrValidityDays()))
            .orElse(180);
    }

    private void applyGpsMetadata(WorkerSiteAccess access, SiteCheckInRequest request) {
        if (request.gpsLatitude() != null && request.gpsLongitude() != null) {
            access.setGpsLatitude(request.gpsLatitude());
            access.setGpsLongitude(request.gpsLongitude());
            String src = request.locationSource() != null && !request.locationSource().isBlank()
                ? request.locationSource().toUpperCase(Locale.ROOT)
                : "DEVICE_REPORTED";
            if (!src.equals("DEVICE_REPORTED") && !src.equals("INDEPENDENTLY_VERIFIED")) {
                src = "DEVICE_REPORTED";
            }
            access.setLocationSource(src);
        } else {
            access.setLocationSource("NOT_PROVIDED");
        }
    }

    private void recordSiteAccess(
        Worker worker,
        Project project,
        WorkZone workZone,
        SiteAccessStatus status,
        String actionType,
        User officer,
        String reason,
        SiteCheckInRequest request
    ) {
        if (worker == null) return;
        WorkerSiteAccess sa = new WorkerSiteAccess(
            worker,
            project,
            workZone,
            Instant.now(),
            status,
            officer,
            reason
        );
        sa.setDeviceReference(request.deviceReference());
        sa.setActionType(actionType);
        applyGpsMetadata(sa, request);
        siteAccessRepository.save(sa);
    }

    private SiteAccessScanResult buildBlockedResult(
        SiteBlockingReason reason,
        String humanReason,
        Worker worker,
        Project project,
        WorkZone workZone
    ) {
        String vendorName = "Unknown";
        if (worker != null) {
            vendorName = associationRepository.findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE")
                .map(a -> a.getVendor().getCompanyName())
                .orElse("Unassigned");
        }

        return new SiteAccessScanResult(
            false,
            SiteAccessStatus.BLOCK_ENTRY,
            reason,
            humanReason,
            null,
            worker != null ? worker.getId() : null,
            worker != null ? worker.getWorkerCode() : "N/A",
            worker != null ? worker.getFullName() : "Unverified Worker",
            worker != null ? worker.getJobRole() : "N/A",
            vendorName,
            project != null ? project.getId() : null,
            project != null ? project.getProjectName() : null,
            workZone != null ? workZone.getId() : null,
            workZone != null ? workZone.getZoneName() : null,
            worker != null ? worker.getPhotoReference() : null,
            Instant.now()
        );
    }

    private record ResolutionOutcome(Worker worker, boolean revokedOrInvalidToken) {}

    private record GateValidationDecision(
        boolean allowed,
        SiteBlockingReason blockingReason,
        String reason,
        Worker worker,
        WorkZone effectiveZone,
        WorkerShiftAuthorization shiftAuthorization
    ) {
        static GateValidationDecision allowedDecision(Worker worker, WorkZone effectiveZone, WorkerShiftAuthorization shiftAuthorization) {
            return new GateValidationDecision(true, null, null, worker, effectiveZone, shiftAuthorization);
        }

        static GateValidationDecision blocked(SiteBlockingReason code, String reason, Worker worker, WorkZone zone) {
            return new GateValidationDecision(false, code, reason, worker, zone, null);
        }
    }
}
