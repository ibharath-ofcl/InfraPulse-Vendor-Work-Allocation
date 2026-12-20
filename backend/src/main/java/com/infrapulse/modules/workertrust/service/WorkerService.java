package com.infrapulse.modules.workertrust.service;

import com.infrapulse.common.audit.AuditEvent;
import com.infrapulse.common.audit.AuditEventRepository;
import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.dto.AuditEventDto;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ForbiddenException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.vendor.repository.VendorRepository;
import com.infrapulse.modules.workertrust.dto.*;
import com.infrapulse.modules.workertrust.entity.*;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.security.HashUtil;
import com.infrapulse.security.TenantAccessGuard;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkerService {

    private static final Logger log = LoggerFactory.getLogger(WorkerService.class);

    private static final List<String> WORKERTRUST_AUDIT_TYPES = List.of(
        "WORKER",
        "WORKER_DOCUMENT",
        "WORKER_VERIFICATION",
        "WORKER_CERTIFICATION",
        "WORKER_ASSIGNMENT",
        "SITE_ACCESS",
        "WORKER_INCIDENT",
        "WORKER_POLICY",
        "WORKER_QR"
    );

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerConsentRepository consentRepository;
    private final WorkerDocumentRepository documentRepository;
    private final WorkerIdentityVerificationRepository verificationRepository;
    private final WorkerCertificationRepository certificationRepository;
    private final WorkerApprovalRepository approvalRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerQrCredentialRepository qrCredentialRepository;
    private final WorkerSiteAccessRepository siteAccessRepository;
    private final WorkerIncidentRepository incidentRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;
    private final WorkerNotificationRepository notificationRepository;
    private final VendorRepository vendorRepository;
    private final AuditService auditService;

    private WorkerDocumentStorageService storageService;
    private WorkerNotificationService notificationService;
    private WorkerTrustPolicyRepository policyRepository;
    private AuditEventRepository auditEventRepository;
    private TenantAccessGuard tenantAccessGuard;

    public WorkerService(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerConsentRepository consentRepository,
        WorkerDocumentRepository documentRepository,
        WorkerIdentityVerificationRepository verificationRepository,
        WorkerCertificationRepository certificationRepository,
        WorkerApprovalRepository approvalRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerQrCredentialRepository qrCredentialRepository,
        WorkerSiteAccessRepository siteAccessRepository,
        WorkerIncidentRepository incidentRepository,
        WorkerAccessSuspensionRepository suspensionRepository,
        WorkerNotificationRepository notificationRepository,
        VendorRepository vendorRepository,
        AuditService auditService
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.consentRepository = consentRepository;
        this.documentRepository = documentRepository;
        this.verificationRepository = verificationRepository;
        this.certificationRepository = certificationRepository;
        this.approvalRepository = approvalRepository;
        this.assignmentRepository = assignmentRepository;
        this.qrCredentialRepository = qrCredentialRepository;
        this.siteAccessRepository = siteAccessRepository;
        this.incidentRepository = incidentRepository;
        this.suspensionRepository = suspensionRepository;
        this.notificationRepository = notificationRepository;
        this.vendorRepository = vendorRepository;
        this.auditService = auditService;
    }

    @Autowired(required = false)
    public void setStorageService(WorkerDocumentStorageService storageService) {
        this.storageService = storageService;
    }

    @Autowired(required = false)
    public void setNotificationService(WorkerNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Autowired(required = false)
    public void setPolicyRepository(WorkerTrustPolicyRepository policyRepository) {
        this.policyRepository = policyRepository;
    }

    @Autowired(required = false)
    public void setAuditEventRepository(AuditEventRepository auditEventRepository) {
        this.auditEventRepository = auditEventRepository;
    }

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Transactional
    public WorkerSummaryResponse registerWorker(RegisterWorkerRequest request, User currentUser) {
        log.info("Registering worker initiated by user={}", currentUser.getEmail());

        WorkerTrustPolicy policy = getOrDefaultPolicy();
        if (policy.isRequireInformedConsent() && !Boolean.TRUE.equals(request.consentGranted())) {
            throw new BadRequestException("Explicit worker privacy consent must be acknowledged before registration");
        }

        String normalizedMobile = request.mobileNumber().trim();
        if (workerRepository.existsByMobileNumberAndArchivedFalse(normalizedMobile)) {
            throw new BadRequestException("Duplicate worker registration: a worker with mobile number " + normalizedMobile + " already exists");
        }

        VerificationMethod method = request.verificationMethod() != null ? request.verificationMethod() : VerificationMethod.MANUAL_REVIEW;
        validateVerificationMethodAgainstPolicy(method, policy);

        Vendor vendor = resolveVendorForUserOrRequest(currentUser, request.vendorId());

        Long seq = workerRepository.getNextWorkerSequence();
        int year = LocalDate.now().getYear();
        String workerCode = String.format("INF-WRK-%d-%06d", year, seq);

        Worker worker = new Worker();
        worker.setWorkerCode(workerCode);
        worker.setFullName(request.fullName().trim());
        worker.setMobileNumber(normalizedMobile);
        worker.setEmail(request.email() != null && !request.email().isBlank() ? request.email().trim() : null);
        worker.setDateOfBirth(request.dateOfBirth());
        worker.setJobRole(request.jobRole() != null && !request.jobRole().isBlank() ? request.jobRole().trim() : "GENERAL_WORKER");
        worker.setSkillsExperience(request.skillsExperience());
        worker.setAddressSummary(request.addressSummary());
        worker.setExperienceYears(request.experienceYears() != null ? request.experienceYears() : 0);
        worker.setQualifications(request.qualifications());
        worker.setSafetyTrainingDetails(request.safetyTrainingDetails());
        worker.setEmergencyContactName(request.emergencyContactName());
        worker.setEmergencyContactPhone(request.emergencyContactPhone());
        worker.setCurrentStatus(WorkerStatus.PENDING_REVIEW);
        worker.setCreatedBy(currentUser);
        Worker savedWorker = workerRepository.save(worker);

        associationRepository.save(new WorkerVendorAssociation(savedWorker, vendor, LocalDate.now()));

        WorkerConsent consent = new WorkerConsent(
            savedWorker,
            "WORKER_IDENTITY_AND_SITE_SAFETY",
            "Informed consent for infrastructure worker eligibility verification, qualification tracking, and worksite safety authorization.",
            currentUser
        );
        consentRepository.save(consent);

        String rawRef = request.verificationReference() != null ? request.verificationReference().trim() : "";
        String maskedRef = !rawRef.isBlank() ? maskReference(rawRef) : "REF-PENDING-" + seq;
        WorkerIdentityVerification verif = new WorkerIdentityVerification(savedWorker, method, maskedRef);
        verif.setConsent(consent);
        verif.setPurposeExplanation(method == VerificationMethod.PAN_TAX_VERIFICATION
            ? "Tax/statutory payment verification only"
            : "Infrastructure worker identity & worksite safety clearance");
        verif.setVerificationStatus(rawRef.isBlank() ? VerificationStatus.NOT_SUBMITTED : VerificationStatus.PENDING);
        if (!rawRef.isBlank() && storageService != null) {
            verif.setEncryptedReference(storageService.encryptSensitiveReference(rawRef));
        }
        verificationRepository.save(verif);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_REGISTERED",
            "WORKER",
            savedWorker.getId(),
            "Worker registered: " + workerCode + " (" + savedWorker.getFullName() + ") under vendor " + vendor.getCompanyName(),
            "REGISTRATION"
        );

        dispatchRoleNotification(
            List.of(UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
            "WORKER_REGISTERED",
            String.format("New worker %s (%s) registered by %s — awaiting document review and PM approval.",
                savedWorker.getFullName(), workerCode, vendor.getCompanyName()),
            "WORKER",
            savedWorker.getId()
        );

        return toSummaryResponse(savedWorker, currentUser);
    }

    @Transactional
    public WorkerDetailResponse updateWorker(String workerId, UpdateWorkerRequest request, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));

        assertVendorOwnershipIfVendor(worker, currentUser);

        String normalizedMobile = request.mobileNumber().trim();
        if (!normalizedMobile.equals(worker.getMobileNumber()) && workerRepository.existsByMobileNumberAndArchivedFalse(normalizedMobile)) {
            throw new BadRequestException("Duplicate mobile number: another worker already uses " + normalizedMobile);
        }

        worker.setFullName(request.fullName().trim());
        worker.setMobileNumber(normalizedMobile);
        worker.setEmail(request.email() != null && !request.email().isBlank() ? request.email().trim() : null);
        worker.setDateOfBirth(request.dateOfBirth());
        if (request.jobRole() != null && !request.jobRole().isBlank()) {
            worker.setJobRole(request.jobRole().trim());
        }
        worker.setSkillsExperience(request.skillsExperience());
        worker.setAddressSummary(request.addressSummary());
        if (request.experienceYears() != null) {
            worker.setExperienceYears(request.experienceYears());
        }
        worker.setQualifications(request.qualifications());
        worker.setSafetyTrainingDetails(request.safetyTrainingDetails());
        worker.setEmergencyContactName(request.emergencyContactName());
        worker.setEmergencyContactPhone(request.emergencyContactPhone());

        if (worker.getCurrentStatus() == WorkerStatus.REQUIRES_CORRECTION) {
            worker.setCurrentStatus(WorkerStatus.PENDING_REVIEW);
        }

        Worker updated = workerRepository.save(worker);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_PROFILE_UPDATED",
            "WORKER",
            updated.getId(),
            "Updated profile details for worker " + updated.getWorkerCode(),
            "PROFILE_UPDATE"
        );

        dispatchRoleNotification(
            List.of(UserRole.PROJECT_MANAGER),
            "WORKER_APPROVAL_REQUESTED",
            String.format("Worker profile %s (%s) updated and ready for Project Manager review.",
                updated.getFullName(), updated.getWorkerCode()),
            "WORKER",
            updated.getId()
        );

        return toDetailResponse(updated, currentUser);
    }

    @Transactional(readOnly = true)
    public Page<WorkerSummaryResponse> listWorkers(
        WorkerStatus status,
        String search,
        String vendorId,
        int page,
        int size,
        User currentUser
    ) {
        Pageable pageable = PageRequest.of(page, size);
        String activeSearch = (search != null && !search.isBlank()) ? search.trim() : null;

        if (currentUser.getRole() == UserRole.VENDOR) {
            Vendor vendor = vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found"));
            return workerRepository.findByVendorIdWithFilters(vendor.getId(), status, activeSearch, pageable)
                .map(w -> toSummaryResponse(w, currentUser));
        }

        if (vendorId != null && !vendorId.isBlank()) {
            return workerRepository.findByVendorIdWithFilters(vendorId, status, activeSearch, pageable)
                .map(w -> toSummaryResponse(w, currentUser));
        }

        return workerRepository.findAllWithFilters(status, activeSearch, pageable)
            .map(w -> toSummaryResponse(w, currentUser));
    }

    @Transactional(readOnly = true)
    public WorkerDetailResponse getWorkerDetail(String workerId, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));

        assertVendorOwnershipIfVendor(worker, currentUser);
        return toDetailResponse(worker, currentUser);
    }

    @Transactional
    public WorkerDocumentDto uploadDocumentFile(
        String workerId,
        DocumentType documentType,
        MultipartFile file,
        User currentUser
    ) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));
        assertVendorOwnershipIfVendor(worker, currentUser);

        WorkerTrustPolicy policy = getOrDefaultPolicy();
        int maxMb = Math.max(1, policy.getMaxDocumentSizeMb());

        if (storageService == null) {
            throw new IllegalStateException("Document vault storage service is not initialized");
        }
        WorkerDocumentStorageService.StoredDocument stored = storageService.storeDocument(
            file, worker.getWorkerCode(), documentType == DocumentType.PHOTO_ID && isImageType(file.getContentType()), maxMb
        );

        WorkerDocument doc = new WorkerDocument(
            worker,
            documentType,
            "/api/v1/workertrust/documents/" + "PENDING_ID" + "/file",
            stored.originalFilename(),
            stored.contentType(),
            stored.fileSize(),
            currentUser
        );
        doc.setSha256Checksum(stored.sha256Checksum());
        doc.setStorageKey(stored.storageKey());
        doc.setSecureStorageReference("vault://workertrust/" + stored.storageKey());
        WorkerDocument saved = documentRepository.save(doc);

        if (documentType == DocumentType.PHOTO_ID && isImageType(stored.contentType())) {
            worker.setPhotoReference("/api/v1/workertrust/workers/" + worker.getId() + "/photo");
            workerRepository.save(worker);
        }

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_DOCUMENT_UPLOADED",
            "WORKER_DOCUMENT",
            worker.getId(),
            "Document " + documentType.name() + " uploaded for worker " + worker.getWorkerCode() + " (" + stored.originalFilename() + ")",
            "DOCUMENT_UPLOAD"
        );

        dispatchRoleNotification(
            List.of(UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
            "DOCUMENTS_SUBMITTED",
            String.format("%s document submitted for %s (%s) — awaiting verification review.",
                documentType.name().replace('_', ' '), worker.getFullName(), worker.getWorkerCode()),
            "WORKER",
            worker.getId()
        );

        return toDocumentDto(saved);
    }

    @Transactional
    public WorkerDocumentDto uploadDocument(
        String workerId,
        DocumentType documentType,
        String originalFilename,
        String contentType,
        Long fileSize,
        String secureStorageReference,
        User currentUser
    ) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));

        assertVendorOwnershipIfVendor(worker, currentUser);

        WorkerDocument doc = new WorkerDocument(
            worker,
            documentType,
            secureStorageReference != null ? secureStorageReference : "vault://workers/" + worker.getWorkerCode() + "/" + UUID.randomUUID(),
            originalFilename != null ? originalFilename : "document.pdf",
            contentType != null ? contentType : "application/pdf",
            fileSize != null ? fileSize : 1024L,
            currentUser
        );
        WorkerDocument saved = documentRepository.save(doc);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_DOCUMENT_UPLOADED",
            "WORKER_DOCUMENT",
            worker.getId(),
            "Document " + documentType.name() + " uploaded for worker " + worker.getWorkerCode(),
            "DOCUMENT_UPLOAD"
        );

        dispatchRoleNotification(
            List.of(UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
            "DOCUMENTS_SUBMITTED",
            String.format("%s document submitted for %s (%s).",
                documentType.name().replace('_', ' '), worker.getFullName(), worker.getWorkerCode()),
            "WORKER",
            worker.getId()
        );

        return toDocumentDto(saved);
    }

    @Transactional(readOnly = true)
    public DocumentFilePayload loadDocumentFile(String documentId, User currentUser) {
        if (currentUser.getRole() == UserRole.FINANCE_OFFICER || currentUser.getRole() == UserRole.FIELD_ENGINEER) {
            throw new ForbiddenException("Sensitive worker documents are restricted to authorized reviewers and the owning vendor");
        }

        WorkerDocument doc = documentRepository.findById(documentId)
            .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + documentId));

        assertVendorOwnershipIfVendor(doc.getWorker(), currentUser);

        if (storageService == null) {
            throw new ResourceNotFoundException("Storage service unavailable");
        }
        Resource resource = storageService.loadAsResource(doc.getStorageKey());
        return new DocumentFilePayload(doc.getOriginalFilename(), doc.getContentType(), resource);
    }

    @Transactional
    public WorkerDetailResponse uploadWorkerPhoto(String workerId, MultipartFile file, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));
        assertVendorOwnershipIfVendor(worker, currentUser);

        WorkerTrustPolicy policy = getOrDefaultPolicy();
        WorkerDocumentStorageService.StoredDocument stored = storageService.storeDocument(
            file, worker.getWorkerCode(), true, Math.max(1, policy.getMaxDocumentSizeMb())
        );

        WorkerDocument photoDoc = new WorkerDocument(
            worker,
            DocumentType.PHOTO_ID,
            "vault://workertrust/" + stored.storageKey(),
            stored.originalFilename(),
            stored.contentType(),
            stored.fileSize(),
            currentUser
        );
        photoDoc.setSha256Checksum(stored.sha256Checksum());
        photoDoc.setStorageKey(stored.storageKey());
        documentRepository.save(photoDoc);

        worker.setPhotoReference("/api/v1/workertrust/workers/" + worker.getId() + "/photo");
        Worker saved = workerRepository.save(worker);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_PHOTO_UPDATED",
            "WORKER",
            worker.getId(),
            "Profile photograph uploaded for worker " + worker.getWorkerCode(),
            "PHOTO_UPLOAD"
        );

        return toDetailResponse(saved, currentUser);
    }

    @Transactional(readOnly = true)
    public DocumentFilePayload loadWorkerPhoto(String workerId, User currentUser) {
        if (currentUser.getRole() == UserRole.FINANCE_OFFICER) {
            throw new ForbiddenException("Finance role cannot access worker identity photographs");
        }
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));
        assertVendorOwnershipIfVendor(worker, currentUser);

        WorkerDocument latestPhoto = documentRepository.findByWorkerId(workerId).stream()
            .filter(d -> d.getDocumentType() == DocumentType.PHOTO_ID && d.getStorageKey() != null && isImageType(d.getContentType()))
            .max(Comparator.comparing(WorkerDocument::getUploadedAt))
            .orElseThrow(() -> new ResourceNotFoundException("Profile photograph not found for worker: " + worker.getWorkerCode()));

        Resource resource = storageService.loadAsResource(latestPhoto.getStorageKey());
        return new DocumentFilePayload(latestPhoto.getOriginalFilename(), latestPhoto.getContentType(), resource);
    }

    @Transactional
    public WorkerVerificationDto submitVerification(String workerId, SubmitVerificationRequest request, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found with ID: " + workerId));
        assertVendorOwnershipIfVendor(worker, currentUser);

        WorkerTrustPolicy policy = getOrDefaultPolicy();
        if (policy.isRequireInformedConsent() && !Boolean.TRUE.equals(request.consentGranted())) {
            throw new BadRequestException("Informed consent must be granted before submitting identity verification");
        }

        validateVerificationMethodAgainstPolicy(request.verificationMethod(), policy);

        String purpose = request.purposeExplanation() != null && !request.purposeExplanation().isBlank()
            ? request.purposeExplanation().trim()
            : (request.verificationMethod() == VerificationMethod.PAN_TAX_VERIFICATION
                ? "Statutory tax compliance & vendor payout verification only"
                : "Offline / manual document verification for site safety clearance");

        WorkerConsent consent = new WorkerConsent(worker, "IDENTITY_VERIFICATION_" + request.verificationMethod().name(), purpose, currentUser);
        consentRepository.save(consent);

        WorkerIdentityVerification verif = new WorkerIdentityVerification(
            worker,
            request.verificationMethod(),
            maskReference(request.verificationReference())
        );
        verif.setConsent(consent);
        verif.setPurposeExplanation(purpose);
        verif.setExpiryDate(request.expiryDate());
        verif.setVerificationStatus(VerificationStatus.UNDER_REVIEW);
        verif.setReviewNotes("Submitted for authorized manual verification review (no external UIDAI/PAN API integration active).");
        if (storageService != null) {
            verif.setEncryptedReference(storageService.encryptSensitiveReference(request.verificationReference()));
        }
        WorkerIdentityVerification saved = verificationRepository.save(verif);

        if (worker.getCurrentStatus() == WorkerStatus.REGISTERED || worker.getCurrentStatus() == WorkerStatus.REQUIRES_CORRECTION) {
            worker.setCurrentStatus(WorkerStatus.UNDER_VERIFICATION);
            workerRepository.save(worker);
        }

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_VERIFICATION_SUBMITTED",
            "WORKER_VERIFICATION",
            worker.getId(),
            "Identity verification submitted via " + request.verificationMethod().name() + " (" + verif.getVerificationReference() + ")",
            "IDENTITY_VERIFICATION"
        );

        dispatchRoleNotification(
            List.of(UserRole.PROJECT_MANAGER, UserRole.PLATFORM_ADMIN),
            "IDENTITY_VERIFICATION_SUBMITTED",
            String.format("Identity verification (%s) submitted for %s (%s) — ready for review.",
                request.verificationMethod().name().replace('_', ' '), worker.getFullName(), worker.getWorkerCode()),
            "WORKER",
            worker.getId()
        );

        return toVerificationDto(saved);
    }

    @Transactional
    public WorkerDocumentDto reviewDocument(String documentId, ReviewDocumentRequest request, User reviewer) {
        WorkerDocument doc = documentRepository.findById(documentId)
            .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + documentId));

        doc.setDocumentStatus(request.documentStatus());
        doc.setReviewNotes(request.reviewNotes());
        WorkerDocument updated = documentRepository.save(doc);

        auditService.recordEvent(
            reviewer.getId(),
            "WORKER_DOCUMENT_REVIEWED",
            "WORKER_DOCUMENT",
            doc.getWorker().getId(),
            "Document " + doc.getDocumentType().name() + " reviewed with status " + request.documentStatus().name(),
            "DOCUMENT_REVIEW"
        );

        dispatchVendorNotification(
            doc.getWorker(),
            "DOCUMENT_REVIEWED",
            String.format("Document %s for worker %s (%s) was marked %s.",
                doc.getDocumentType().name().replace('_', ' '),
                doc.getWorker().getFullName(),
                doc.getWorker().getWorkerCode(),
                request.documentStatus().name()),
            "WORKER",
            doc.getWorker().getId()
        );

        return toDocumentDto(updated);
    }

    @Transactional
    public WorkerVerificationDto reviewVerification(String verificationId, UpdateVerificationRequest request, User reviewer) {
        WorkerIdentityVerification verif = verificationRepository.findById(verificationId)
            .orElseThrow(() -> new ResourceNotFoundException("Verification record not found: " + verificationId));

        verif.setVerificationStatus(request.verificationStatus());
        verif.setReviewNotes(request.reviewNotes());
        verif.setVerifiedBy(reviewer);
        verif.setVerifiedAt(Instant.now());
        WorkerIdentityVerification updated = verificationRepository.save(verif);

        auditService.recordEvent(
            reviewer.getId(),
            "WORKER_IDENTITY_VERIFIED",
            "WORKER_VERIFICATION",
            verif.getWorker().getId(),
            "Identity verification updated to " + request.verificationStatus().name() + " for worker " + verif.getWorker().getWorkerCode(),
            "IDENTITY_VERIFICATION"
        );

        dispatchVendorNotification(
            verif.getWorker(),
            "IDENTITY_VERIFICATION_COMPLETED",
            String.format("Identity verification for %s (%s) updated to %s.",
                verif.getWorker().getFullName(), verif.getWorker().getWorkerCode(), request.verificationStatus().name()),
            "WORKER",
            verif.getWorker().getId()
        );

        return toVerificationDto(updated);
    }

    @Transactional
    public WorkerCertificationDto addCertification(String workerId, AddCertificationRequest request, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));

        assertVendorOwnershipIfVendor(worker, currentUser);

        WorkerCertification cert = new WorkerCertification(
            worker,
            request.certificationType(),
            request.issuingAuthority().trim(),
            request.issueDate(),
            request.expiryDate()
        );
        cert.setCertificateNumber(request.certificateNumber());
        cert.setDocumentReference(request.documentReference());
        cert.setVerificationStatus(CertificationStatus.PENDING);
        WorkerCertification saved = certificationRepository.save(cert);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_CERTIFICATION_ADDED",
            "WORKER_CERTIFICATION",
            worker.getId(),
            "Certification " + request.certificationType().name() + " added for worker " + worker.getWorkerCode(),
            "CERTIFICATION_SUBMISSION"
        );

        if (saved.isExpired()) {
            dispatchRoleNotification(
                List.of(UserRole.PROJECT_MANAGER),
                "CERTIFICATION_EXPIRED",
                String.format("Safety certification %s submitted for %s (%s) is already expired.",
                    request.certificationType().name(), worker.getFullName(), worker.getWorkerCode()),
                "WORKER",
                worker.getId()
            );
        }

        return toCertificationDto(saved);
    }

    @Transactional
    public WorkerCertificationDto verifyCertification(String certId, CertificationStatus status, User reviewer) {
        WorkerCertification cert = certificationRepository.findById(certId)
            .orElseThrow(() -> new ResourceNotFoundException("Certification not found: " + certId));

        cert.setVerificationStatus(status);
        cert.setVerifiedBy(reviewer);
        cert.setVerifiedAt(Instant.now());
        WorkerCertification updated = certificationRepository.save(cert);

        auditService.recordEvent(
            reviewer.getId(),
            "WORKER_CERTIFICATION_VERIFIED",
            "WORKER_CERTIFICATION",
            cert.getWorker().getId(),
            "Certification " + cert.getCertificationType().name() + " status set to " + status.name(),
            "CERTIFICATION_VERIFICATION"
        );

        return toCertificationDto(updated);
    }

    @Transactional
    public WorkerDetailResponse approveOrRejectWorker(String workerId, WorkerApprovalRequest request, User reviewer) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));

        if (suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)) {
            throw new BadRequestException("Cannot approve worker with an active suspension");
        }

        if (request.decision() == ApprovalDecision.APPROVED) {
            List<WorkerIdentityVerification> verifs = verificationRepository.findByWorkerId(worker.getId());
            if (!verifs.isEmpty()) {
                boolean hasRejectedOrExpired = verifs.stream().anyMatch(v ->
                    v.getVerificationStatus() == VerificationStatus.REJECTED ||
                    v.getVerificationStatus() == VerificationStatus.EXPIRED
                );
                boolean hasVerified = verifs.stream().anyMatch(v -> v.getVerificationStatus() == VerificationStatus.VERIFIED);
                if (!hasVerified && hasRejectedOrExpired) {
                    throw new BadRequestException("Cannot approve worker whose identity verification is REJECTED or EXPIRED");
                }
                // Auto-mark latest pending/in-review verification verified by approving authority ONLY if not explicitly blocked
                verifs.stream()
                    .filter(v -> v.getVerificationStatus() == VerificationStatus.PENDING ||
                                 v.getVerificationStatus() == VerificationStatus.UNDER_REVIEW ||
                                 v.getVerificationStatus() == VerificationStatus.IN_REVIEW)
                    .forEach(v -> {
                        v.setVerificationStatus(VerificationStatus.VERIFIED);
                        v.setVerifiedBy(reviewer);
                        v.setVerifiedAt(Instant.now());
                        if (v.getReviewNotes() == null || v.getReviewNotes().isBlank()) {
                            v.setReviewNotes("Verified by Project Manager during worker approval decision");
                        }
                        verificationRepository.save(v);
                    });
            }
        }

        WorkerApproval approval = new WorkerApproval(worker, reviewer, request.decision(), request.reason().trim());
        approvalRepository.save(approval);

        if (request.decision() == ApprovalDecision.APPROVED) {
            worker.setCurrentStatus(WorkerStatus.APPROVED);
            generateOrUpdateQrCredential(worker, reviewer);
        } else if (request.decision() == ApprovalDecision.REJECTED) {
            worker.setCurrentStatus(WorkerStatus.REJECTED);
        } else if (request.decision() == ApprovalDecision.CORRECTION_REQUESTED) {
            worker.setCurrentStatus(WorkerStatus.REQUIRES_CORRECTION);
        }

        workerRepository.save(worker);

        auditService.recordEvent(
            reviewer.getId(),
            "WORKER_APPROVAL_DECISION",
            "WORKER",
            worker.getId(),
            "Worker " + worker.getWorkerCode() + " decision: " + request.decision().name() + ". Reason: " + request.reason(),
            "APPROVAL_DECISION"
        );

        String notifType = switch (request.decision()) {
            case APPROVED -> "WORKER_APPROVED";
            case REJECTED -> "WORKER_REJECTED";
            case CORRECTION_REQUESTED -> "ADDITIONAL_INFO_REQUESTED";
        };
        dispatchVendorNotification(
            worker,
            notifType,
            String.format("Manager decision for %s (%s): %s — %s",
                worker.getFullName(), worker.getWorkerCode(), request.decision().name(), request.reason()),
            "WORKER",
            worker.getId()
        );

        return toDetailResponse(worker, reviewer);
    }

    @Transactional
    public WorkerDetailResponse suspendWorker(String workerId, SuspendWorkerRequest request, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));

        worker.setCurrentStatus(WorkerStatus.SUSPENDED);
        workerRepository.save(worker);

        WorkerAccessSuspension susp = new WorkerAccessSuspension(
            worker,
            request.reason().trim(),
            currentUser,
            request.reviewDate()
        );
        suspensionRepository.save(susp);

        qrCredentialRepository.findFirstByWorkerIdAndCredentialStatusOrderByIssuedAtDesc(
            worker.getId(), CredentialStatus.ACTIVE
        ).ifPresent(cred -> {
            cred.setCredentialStatus(CredentialStatus.REVOKED);
            cred.setRevokedAt(Instant.now());
            qrCredentialRepository.save(cred);
        });

        siteAccessRepository.findFirstByWorkerIdAndExitTimeIsNullAndAccessStatus(worker.getId(), SiteAccessStatus.ALLOW_ENTRY)
            .ifPresent(activeSession -> {
                activeSession.setExitTime(Instant.now());
                activeSession.setActionType("EXIT");
                activeSession.setBlockingReason("AUTOMATIC_EXIT_UPON_SUSPENSION");
                siteAccessRepository.save(activeSession);
            });

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_SUSPENDED",
            "WORKER",
            worker.getId(),
            "Worker " + worker.getWorkerCode() + " suspended. Reason: " + request.reason(),
            "SAFETY_SUSPENSION"
        );

        dispatchRoleNotification(
            List.of(UserRole.PROJECT_MANAGER, UserRole.FIELD_ENGINEER, UserRole.PLATFORM_ADMIN),
            "WORKER_SUSPENDED",
            String.format("Worker %s (%s) site access SUSPENDED: %s",
                worker.getFullName(), worker.getWorkerCode(), request.reason()),
            "WORKER",
            worker.getId()
        );
        dispatchVendorNotification(
            worker,
            "WORKER_SUSPENDED",
            String.format("Your worker %s (%s) has been suspended: %s",
                worker.getFullName(), worker.getWorkerCode(), request.reason()),
            "WORKER",
            worker.getId()
        );

        return toDetailResponse(worker, currentUser);
    }

    @Transactional
    public WorkerDetailResponse reactivateWorker(String workerId, ReactivateWorkerRequest request, User currentUser) {
        Worker worker = workerRepository.findById(workerId)
            .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));

        suspensionRepository.findFirstByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE)
            .ifPresent(susp -> {
                susp.setSuspensionStatus(SuspensionStatus.LIFTED);
                susp.setEndTime(Instant.now());
                susp.setResolutionNotes(request.resolutionNotes().trim());
                suspensionRepository.save(susp);
            });

        boolean hasActiveAssignment = assignmentRepository.findActiveAssignmentForWorker(worker.getId(), LocalDate.now()).isPresent();
        worker.setCurrentStatus(hasActiveAssignment ? WorkerStatus.ASSIGNED : WorkerStatus.APPROVED);
        workerRepository.save(worker);

        generateOrUpdateQrCredential(worker, currentUser);

        auditService.recordEvent(
            currentUser.getId(),
            "WORKER_REACTIVATED",
            "WORKER",
            worker.getId(),
            "Worker " + worker.getWorkerCode() + " reactivated. Justification: " + request.resolutionNotes(),
            "SAFETY_REACTIVATION"
        );

        dispatchVendorNotification(
            worker,
            "WORKER_REACTIVATED",
            String.format("Suspension lifted for %s (%s). Cleared for site allocation.",
                worker.getFullName(), worker.getWorkerCode()),
            "WORKER",
            worker.getId()
        );

        return toDetailResponse(worker, currentUser);
    }

    @Transactional(readOnly = true)
    public WorkerTrustPolicyDto getDefaultPolicy() {
        WorkerTrustPolicy policy = getOrDefaultPolicy();
        return toPolicyDto(policy);
    }

    @Transactional
    public WorkerTrustPolicyDto updateDefaultPolicy(UpdateWorkerTrustPolicyRequest request, User adminUser) {
        WorkerTrustPolicy policy = getOrDefaultPolicy();
        policy.setRequireInformedConsent(request.requireInformedConsent());
        policy.setRequireIdentityVerification(request.requireIdentityVerification());
        policy.setAllowAadhaarOffline(request.allowAadhaarOffline());
        policy.setAllowPanTaxOnly(request.allowPanTaxOnly());
        policy.setRequireValidSafetyTraining(request.requireValidSafetyTraining());
        policy.setEnforceStrictQrOnly(request.enforceStrictQrOnly());
        policy.setQrValidityDays(request.qrValidityDays());
        policy.setQrRotationDays(request.qrRotationDays());
        policy.setMaxDocumentSizeMb(request.maxDocumentSizeMb());
        policy.setUpdatedBy(adminUser);

        WorkerTrustPolicy saved = policyRepository != null ? policyRepository.save(policy) : policy;

        auditService.recordEvent(
            adminUser.getId(),
            "WORKERTRUST_POLICY_UPDATED",
            "WORKER_POLICY",
            saved.getId(),
            String.format("Updated WorkerTrust policies: consent=%s, idVerify=%s, strictQR=%s, qrValidity=%dd",
                saved.isRequireInformedConsent(), saved.isRequireIdentityVerification(), saved.isEnforceStrictQrOnly(), saved.getQrValidityDays()),
            "POLICY_CONFIGURATION"
        );

        return toPolicyDto(saved);
    }

    @Transactional(readOnly = true)
    public Page<AuditEventDto> listAuditEvents(String workerId, int page, int size, User currentUser) {
        if (auditEventRepository == null) {
            return Page.empty(PageRequest.of(page, size));
        }
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<AuditEvent> events;

        if (workerId != null && !workerId.isBlank()) {
            Worker worker = workerRepository.findById(workerId)
                .orElseThrow(() -> new ResourceNotFoundException("Worker not found: " + workerId));
            assertVendorOwnershipIfVendor(worker, currentUser);
            if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
                boolean allowed = assignmentRepository.findByWorkerId(worker.getId()).stream()
                    .anyMatch(a -> a.getProject() != null && tenantAccessGuard.isProjectManagedBy(a.getProject(), currentUser))
                    || associationRepository.findByWorkerId(worker.getId()).stream()
                    .anyMatch(assoc -> assoc.getVendor() != null
                        && tenantAccessGuard.canAccessVendor(assoc.getVendor().getId(), currentUser));
                if (!allowed) {
                    throw new ForbiddenException("Access denied: Worker is outside your managed project scope.");
                }
            }
            events = auditEventRepository.findByEntityIdInOrderByCreatedAtDesc(List.of(workerId), PageRequest.of(page, size));
        } else if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            Optional<Vendor> callerVendor = vendorRepository.findByUserId(currentUser.getId());
            if (callerVendor.isEmpty()) {
                return Page.empty(pageable);
            }
            String vendorId = callerVendor.get().getId();
            Set<String> workerIds = associationRepository.findByVendorId(vendorId).stream()
                .filter(a -> "ACTIVE".equalsIgnoreCase(a.getAssociationStatus()))
                .map(a -> a.getWorker().getId())
                .collect(Collectors.toSet());
            Set<String> projectIds = tenantAccessGuard != null
                ? tenantAccessGuard.resolveVendorAssociatedProjectIds(currentUser)
                : Set.of();

            Specification<AuditEvent> spec = (root, query, cb) -> {
                List<Predicate> scopeOrs = new ArrayList<>();
                scopeOrs.add(cb.equal(root.get("vendorId"), vendorId));
                scopeOrs.add(cb.equal(root.get("actorId"), currentUser.getId()));
                if (!workerIds.isEmpty()) {
                    scopeOrs.add(root.get("entityId").in(workerIds));
                }
                if (!projectIds.isEmpty()) {
                    scopeOrs.add(root.get("projectId").in(projectIds));
                }
                return cb.and(
                    root.get("entityType").in(WORKERTRUST_AUDIT_TYPES),
                    cb.or(scopeOrs.toArray(new Predicate[0]))
                );
            };
            events = auditEventRepository.findAll(spec, pageable);
        } else if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            Set<String> managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(currentUser);
            Set<String> managedWorkerIds = managedProjectIds.isEmpty() ? Set.of() :
                assignmentRepository.findAll().stream()
                    .filter(a -> a.getProject() != null && managedProjectIds.contains(a.getProject().getId()))
                    .map(a -> a.getWorker().getId())
                    .collect(Collectors.toSet());
            Specification<AuditEvent> spec = (root, query, cb) -> {
                List<Predicate> scopeOrs = new ArrayList<>();
                scopeOrs.add(cb.equal(root.get("actorId"), currentUser.getId()));
                if (!managedProjectIds.isEmpty()) {
                    scopeOrs.add(root.get("projectId").in(managedProjectIds));
                }
                if (!managedWorkerIds.isEmpty()) {
                    scopeOrs.add(root.get("entityId").in(managedWorkerIds));
                }
                return cb.and(
                    root.get("entityType").in(WORKERTRUST_AUDIT_TYPES),
                    cb.or(scopeOrs.toArray(new Predicate[0]))
                );
            };
            events = auditEventRepository.findAll(spec, pageable);
        } else {
            events = auditEventRepository.findByEntityTypeInOrderByCreatedAtDesc(WORKERTRUST_AUDIT_TYPES, PageRequest.of(page, size));
        }

        return events.map(this::toAuditDto);
    }

    public WorkerQrCredential generateOrUpdateQrCredential(Worker worker, User issuer) {
        WorkerTrustPolicy policy = getOrDefaultPolicy();
        int validityDays = Math.max(7, policy.getQrValidityDays());

        String opaqueToken = "WRK-SEC-" + UUID.randomUUID().toString().replace("-", "") + "-" + HashUtil.generateSecureRandomToken(16);
        String tokenHash = HashUtil.sha256(opaqueToken);
        String payload = "INFRAPULSE:WRK:" + opaqueToken + ":" + worker.getWorkerCode();

        qrCredentialRepository.findFirstByWorkerIdAndCredentialStatusOrderByIssuedAtDesc(
            worker.getId(), CredentialStatus.ACTIVE
        ).ifPresent(oldCred -> {
            oldCred.setCredentialStatus(CredentialStatus.REVOKED);
            oldCred.setRevokedAt(Instant.now());
            qrCredentialRepository.save(oldCred);
        });

        WorkerQrCredential cred = new WorkerQrCredential(
            worker,
            tokenHash,
            payload,
            Instant.now().plus(validityDays, ChronoUnit.DAYS),
            issuer
        );
        return qrCredentialRepository.save(cred);
    }

    public WorkerSummaryResponse toSummaryResponse(Worker worker) {
        return toSummaryResponse(worker, null);
    }

    public WorkerSummaryResponse toSummaryResponse(Worker worker, User currentUser) {
        boolean isFinance = currentUser != null && currentUser.getRole() == UserRole.FINANCE_OFFICER;

        Optional<WorkerVendorAssociation> assoc = associationRepository.findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE");
        String vendorId = assoc.map(a -> a.getVendor().getId()).orElse(null);
        String vendorName = assoc.map(a -> a.getVendor().getCompanyName()).orElse("Unassigned");
        String vendorCode = assoc.map(a -> a.getVendor().getVendorCode()).orElse(null);

        Optional<WorkerProjectAssignment> assign = assignmentRepository.findActiveAssignmentForWorker(worker.getId(), LocalDate.now());
        String projectId = assign.map(a -> a.getProject().getId()).orElse(null);
        String projectName = assign.map(a -> a.getProject().getProjectName()).orElse(null);
        String workZoneId = assign.map(a -> a.getWorkZone().getId()).orElse(null);
        String workZoneName = assign.map(a -> a.getWorkZone().getZoneName()).orElse(null);

        List<WorkerCertification> certs = certificationRepository.findByWorkerId(worker.getId());
        int activeCerts = (int) certs.stream().filter(c -> !c.isExpired() && c.getVerificationStatus() == CertificationStatus.VERIFIED).count();
        int expiredCerts = (int) certs.stream().filter(WorkerCertification::isExpired).count();

        String trainingStatus = expiredCerts > 0 ? "EXPIRED" : (activeCerts > 0 ? "VALID" : (!certs.isEmpty() ? "PENDING" : "NONE"));

        VerificationStatus verifStatus = resolveIdentityVerificationStatus(worker.getId());

        List<WorkerDocument> docs = documentRepository.findByWorkerId(worker.getId());
        int docsCount = isFinance ? 0 : docs.size();
        int pendingDocsCount = isFinance ? 0 : (int) docs.stream().filter(d -> d.getDocumentStatus() == DocumentStatus.PENDING).count();

        boolean onSite = siteAccessRepository.findFirstByWorkerIdAndExitTimeIsNullAndAccessStatus(
            worker.getId(), SiteAccessStatus.ALLOW_ENTRY
        ).isPresent();

        boolean suspended = suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE);

        return new WorkerSummaryResponse(
            worker.getId(),
            worker.getWorkerCode(),
            worker.getFullName(),
            isFinance ? null : worker.getPhotoReference(),
            isFinance ? "RESTRICTED" : worker.getMobileNumber(),
            isFinance ? null : worker.getEmail(),
            isFinance ? null : worker.getDateOfBirth(),
            worker.getJobRole(),
            worker.getCurrentStatus(),
            vendorId,
            vendorName,
            vendorCode,
            projectId,
            projectName,
            workZoneId,
            workZoneName,
            activeCerts,
            expiredCerts,
            isFinance ? null : verifStatus,
            trainingStatus,
            docsCount,
            pendingDocsCount,
            onSite,
            suspended,
            worker.getCreatedAt()
        );
    }

    public WorkerDetailResponse toDetailResponse(Worker worker, User currentUser) {
        WorkerSummaryResponse summary = toSummaryResponse(worker, currentUser);

        boolean isFinance = currentUser != null && currentUser.getRole() == UserRole.FINANCE_OFFICER;
        boolean hideSensitiveDocs = isFinance || (currentUser != null && currentUser.getRole() == UserRole.FIELD_ENGINEER);

        List<WorkerConsentDto> consents = isFinance ? List.of() : consentRepository.findByWorkerId(worker.getId())
            .stream().map(this::toConsentDto).toList();

        List<WorkerDocumentDto> docs = hideSensitiveDocs ? List.of() : documentRepository.findByWorkerId(worker.getId())
            .stream().map(this::toDocumentDto).toList();

        List<WorkerVerificationDto> verifs = isFinance ? List.of() : verificationRepository.findByWorkerId(worker.getId())
            .stream().map(this::toVerificationDto).toList();

        List<WorkerCertificationDto> certs = certificationRepository.findByWorkerId(worker.getId())
            .stream().map(this::toCertificationDto).toList();

        List<WorkerApprovalDto> approvals = isFinance ? List.of() : approvalRepository.findByWorkerIdOrderByDecidedAtDesc(worker.getId())
            .stream().map(this::toApprovalDto).toList();

        List<WorkerAssignmentDto> assigns = assignmentRepository.findByWorkerId(worker.getId())
            .stream().map(this::toAssignmentDto).toList();

        List<WorkerSiteAccessDto> siteAccess = siteAccessRepository.findByWorkerIdOrderByEntryTimeDesc(worker.getId())
            .stream().limit(25).map(this::toSiteAccessDto).toList();

        List<WorkerIncidentDto> incidents = isFinance ? List.of() : incidentRepository.findByWorkerId(worker.getId())
            .stream().map(this::toIncidentDto).toList();

        List<WorkerSuspensionDto> suspensions = isFinance ? List.of() : suspensionRepository.findByWorkerIdOrderByStartTimeDesc(worker.getId())
            .stream().map(this::toSuspensionDto).toList();

        WorkerQrBadgeResponse qrBadge = null;
        if (!isFinance) {
            Optional<WorkerQrCredential> credOpt = qrCredentialRepository.findFirstByWorkerIdAndCredentialStatusOrderByIssuedAtDesc(
                worker.getId(), CredentialStatus.ACTIVE
            );
            if (credOpt.isPresent()) {
                WorkerQrCredential cred = credOpt.get();
                qrBadge = new WorkerQrBadgeResponse(
                    cred.getId(),
                    worker.getId(),
                    worker.getWorkerCode(),
                    worker.getFullName(),
                    worker.getJobRole(),
                    worker.getPhotoReference(),
                    summary.vendorName(),
                    summary.vendorCode(),
                    summary.activeProjectName(),
                    summary.activeWorkZoneName(),
                    cred.getTokenHash(),
                    cred.getCredentialPayload(),
                    cred.getCredentialStatus(),
                    cred.getIssuedAt(),
                    cred.getExpiresAt(),
                    cred.isValid()
                );
            }
        }

        return new WorkerDetailResponse(
            worker.getId(),
            worker.getWorkerCode(),
            worker.getFullName(),
            isFinance ? null : worker.getPhotoReference(),
            isFinance ? "RESTRICTED" : worker.getMobileNumber(),
            isFinance ? null : worker.getEmail(),
            isFinance ? null : worker.getDateOfBirth(),
            worker.getJobRole(),
            worker.getSkillsExperience(),
            isFinance ? null : worker.getAddressSummary(),
            worker.getExperienceYears(),
            worker.getQualifications(),
            worker.getSafetyTrainingDetails(),
            isFinance ? null : worker.getEmergencyContactName(),
            isFinance ? null : worker.getEmergencyContactPhone(),
            worker.getCurrentStatus(),
            summary.identityVerificationStatus(),
            summary.vendorId(),
            summary.vendorName(),
            summary.vendorCode(),
            summary.activeProjectId(),
            summary.activeProjectName(),
            summary.activeWorkZoneId(),
            summary.activeWorkZoneName(),
            summary.isCurrentlyOnSite(),
            summary.isSuspended(),
            worker.isArchived(),
            consents,
            docs,
            verifs,
            certs,
            approvals,
            assigns,
            siteAccess,
            incidents,
            suspensions,
            qrBadge,
            worker.getCreatedAt(),
            worker.getUpdatedAt()
        );
    }

    public VerificationStatus resolveIdentityVerificationStatus(String workerId) {
        List<WorkerIdentityVerification> verifs = verificationRepository.findByWorkerId(workerId);
        if (verifs.isEmpty()) return VerificationStatus.NOT_SUBMITTED;
        return verifs.stream()
            .max(Comparator.comparing(WorkerIdentityVerification::getCreatedAt))
            .map(WorkerIdentityVerification::getVerificationStatus)
            .orElse(VerificationStatus.PENDING);
    }

    public void assertVendorOwnershipIfVendor(Worker worker, User currentUser) {
        if (currentUser == null || currentUser.getRole() != UserRole.VENDOR) {
            return;
        }
        Vendor vendor = vendorRepository.findByUserId(currentUser.getId())
            .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found for user"));
        boolean belongs = associationRepository.existsByWorkerIdAndVendorIdAndAssociationStatus(
            worker.getId(), vendor.getId(), "ACTIVE"
        );
        if (!belongs) {
            throw new ForbiddenException("Access denied: Worker does not belong to your vendor organization");
        }
    }

    private Vendor resolveVendorForUserOrRequest(User currentUser, String requestedVendorId) {
        if (currentUser.getRole() == UserRole.VENDOR) {
            return vendorRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ForbiddenException("No authorized vendor entity found for vendor user: " + currentUser.getEmail()));
        }
        if (requestedVendorId == null || requestedVendorId.isBlank()) {
            return vendorRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new BadRequestException("No vendors configured in system to associate worker"));
        }
        return vendorRepository.findById(requestedVendorId)
            .orElseThrow(() -> new ResourceNotFoundException("Vendor not found with ID: " + requestedVendorId));
    }

    private WorkerTrustPolicy getOrDefaultPolicy() {
        if (policyRepository == null) {
            return new WorkerTrustPolicy();
        }
        return policyRepository.findByPolicyKey("DEFAULT").orElseGet(WorkerTrustPolicy::new);
    }

    private void validateVerificationMethodAgainstPolicy(VerificationMethod method, WorkerTrustPolicy policy) {
        if (method == VerificationMethod.OFFLINE_UIDAI_XML_CONSENT && !policy.isAllowAadhaarOffline()) {
            throw new BadRequestException("Policy restriction: Aadhaar offline verification is currently disabled by administrator policy");
        }
        if (method == VerificationMethod.PAN_TAX_VERIFICATION && !policy.isAllowPanTaxOnly()) {
            throw new BadRequestException("Policy restriction: PAN verification is disabled unless explicitly enabled for tax/payment workflows");
        }
    }

    private void dispatchRoleNotification(List<UserRole> roles, String type, String message, String refType, String refId) {
        if (notificationService != null) {
            notificationService.notifyRoles(roles, type, message, refType, refId);
        }
    }

    private void dispatchVendorNotification(Worker worker, String type, String message, String refType, String refId) {
        if (notificationService != null) {
            notificationService.notifyVendorOwner(worker, type, message, refType, refId);
        }
    }

    private String maskReference(String ref) {
        if (ref == null || ref.isBlank() || ref.length() <= 4) {
            return "XXXX-****";
        }
        String clean = ref.trim();
        String lastFour = clean.substring(clean.length() - 4);
        return "XXXX-XXXX-" + lastFour;
    }

    private boolean isImageType(String contentType) {
        return contentType != null && contentType.toLowerCase(Locale.ROOT).startsWith("image/");
    }

    public WorkerConsentDto toConsentDto(WorkerConsent c) {
        return new WorkerConsentDto(
            c.getId(),
            c.getConsentType(),
            c.getPurpose(),
            c.getConsentVersion(),
            c.getGrantedAt(),
            c.getRecordedBy() != null ? c.getRecordedBy().getFullName() : "System"
        );
    }

    public WorkerApprovalDto toApprovalDto(WorkerApproval a) {
        return new WorkerApprovalDto(
            a.getId(),
            a.getReviewer() != null ? a.getReviewer().getFullName() : "Reviewer",
            a.getDecision(),
            a.getReason(),
            a.getDecidedAt()
        );
    }

    public WorkerDocumentDto toDocumentDto(WorkerDocument doc) {
        String downloadRef = doc.getStorageKey() != null
            ? "/api/v1/workertrust/documents/" + doc.getId() + "/file"
            : doc.getSecureStorageReference();
        return new WorkerDocumentDto(
            doc.getId(),
            doc.getDocumentType(),
            downloadRef,
            doc.getOriginalFilename(),
            doc.getContentType(),
            doc.getFileSize(),
            doc.getDocumentStatus(),
            doc.getReviewNotes(),
            doc.getUploadedAt(),
            doc.getUploadedBy() != null ? doc.getUploadedBy().getFullName() : "System"
        );
    }

    public WorkerVerificationDto toVerificationDto(WorkerIdentityVerification v) {
        return new WorkerVerificationDto(
            v.getId(),
            v.getVerificationMethod(),
            v.getVerificationReference(),
            v.getVerificationStatus(),
            v.getPurposeExplanation(),
            v.getExpiryDate(),
            v.getVerifiedBy() != null ? v.getVerifiedBy().getFullName() : null,
            v.getVerifiedAt(),
            v.getReviewNotes(),
            v.getCreatedAt()
        );
    }

    public WorkerCertificationDto toCertificationDto(WorkerCertification c) {
        return new WorkerCertificationDto(
            c.getId(),
            c.getCertificationType(),
            c.getIssuingAuthority(),
            c.getCertificateNumber(),
            c.getIssueDate(),
            c.getExpiryDate(),
            c.getVerificationStatus(),
            c.getDocumentReference(),
            c.isExpired(),
            c.getVerifiedAt(),
            c.getVerifiedBy() != null ? c.getVerifiedBy().getFullName() : null
        );
    }

    public WorkerAssignmentDto toAssignmentDto(WorkerProjectAssignment a) {
        return new WorkerAssignmentDto(
            a.getId(),
            a.getProject().getId(),
            a.getProject().getProjectCode(),
            a.getProject().getProjectName(),
            a.getWorkZone().getId(),
            a.getWorkZone().getZoneCode(),
            a.getWorkZone().getZoneName(),
            a.getVendor().getId(),
            a.getVendor().getCompanyName(),
            a.getStartDate(),
            a.getEndDate(),
            a.getAssignmentStatus(),
            a.getRequiredRole(),
            a.getAssignedBy().getFullName(),
            a.getCreatedAt()
        );
    }

    public WorkerSiteAccessDto toSiteAccessDto(WorkerSiteAccess sa) {
        Optional<WorkerVendorAssociation> assoc = associationRepository.findFirstByWorkerIdAndAssociationStatus(sa.getWorker().getId(), "ACTIVE");
        String vName = assoc.map(a -> a.getVendor().getCompanyName()).orElse("Unassigned");

        return new WorkerSiteAccessDto(
            sa.getId(),
            sa.getWorker().getId(),
            sa.getWorker().getWorkerCode(),
            sa.getWorker().getFullName(),
            sa.getWorker().getJobRole(),
            vName,
            sa.getProject() != null ? sa.getProject().getId() : null,
            sa.getProject() != null ? sa.getProject().getProjectCode() : null,
            sa.getProject() != null ? sa.getProject().getProjectName() : null,
            sa.getWorkZone() != null ? sa.getWorkZone().getId() : null,
            sa.getWorkZone() != null ? sa.getWorkZone().getZoneName() : null,
            sa.getEntryTime(),
            sa.getExitTime(),
            sa.getAccessStatus(),
            sa.getActionType(),
            sa.getBlockingReason(),
            sa.getRecordingOfficer() != null ? sa.getRecordingOfficer().getFullName() : "Gate Terminal",
            sa.getGpsLatitude(),
            sa.getGpsLongitude(),
            sa.getLocationSource(),
            sa.isCurrentlyOnSite()
        );
    }

    public WorkerIncidentDto toIncidentDto(WorkerIncident i) {
        return new WorkerIncidentDto(
            i.getId(),
            i.getIncidentReference(),
            i.getProject() != null ? i.getProject().getId() : null,
            i.getProject() != null ? i.getProject().getProjectCode() : null,
            i.getProject() != null ? i.getProject().getProjectName() : null,
            i.getWorkZone() != null ? i.getWorkZone().getId() : null,
            i.getWorkZone() != null ? i.getWorkZone().getZoneName() : null,
            i.getWorker() != null ? i.getWorker().getId() : null,
            i.getWorker() != null ? i.getWorker().getWorkerCode() : null,
            i.getWorker() != null ? i.getWorker().getFullName() : null,
            i.getIncidentType(),
            i.getSeverity(),
            i.getDescription(),
            i.getImmediateActionTaken(),
            i.getEvidenceReference(),
            i.getInvolvedWorkerIds(),
            i.getIncidentStatus(),
            i.getReportedBy().getFullName(),
            i.getAssignedInvestigator() != null ? i.getAssignedInvestigator().getFullName() : null,
            i.getResolution(),
            i.getReportedAt(),
            i.getResolvedAt()
        );
    }

    public WorkerSuspensionDto toSuspensionDto(WorkerAccessSuspension s) {
        return new WorkerSuspensionDto(
            s.getId(),
            s.getReason(),
            s.getImposedBy().getFullName(),
            s.getStartTime(),
            s.getReviewDate(),
            s.getEndTime(),
            s.getSuspensionStatus(),
            s.getResolutionNotes(),
            s.isActive()
        );
    }

    private WorkerTrustPolicyDto toPolicyDto(WorkerTrustPolicy p) {
        return new WorkerTrustPolicyDto(
            p.getId(),
            p.getPolicyKey(),
            p.isRequireInformedConsent(),
            p.isRequireIdentityVerification(),
            p.isAllowAadhaarOffline(),
            p.isAllowPanTaxOnly(),
            p.isRequireValidSafetyTraining(),
            p.isEnforceStrictQrOnly(),
            p.getQrValidityDays(),
            p.getQrRotationDays(),
            p.getMaxDocumentSizeMb(),
            p.getUpdatedBy() != null ? p.getUpdatedBy().getFullName() : "System",
            p.getUpdatedAt()
        );
    }

    private AuditEventDto toAuditDto(AuditEvent e) {
        return new AuditEventDto(
            e.getId(),
            e.getActorId(),
            e.getEventType(),
            e.getEntityType(),
            e.getEntityId(),
            e.getSummary(),
            e.getReason(),
            e.getCreatedAt()
        );
    }

    public record DocumentFilePayload(String originalFilename, String contentType, Resource resource) {}
}
