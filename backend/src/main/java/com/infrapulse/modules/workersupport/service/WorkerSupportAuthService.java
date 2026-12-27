package com.infrapulse.modules.workersupport.service;

import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workersupport.dto.WorkerIdentitySummaryDto;
import com.infrapulse.modules.workersupport.dto.WorkerSupportAuthResponse;
import com.infrapulse.modules.workersupport.dto.WorkerSupportQrSessionRequest;
import com.infrapulse.modules.workersupport.dto.WorkerSupportSessionRequest;
import com.infrapulse.modules.workersupport.entity.WorkerSupportProfile;
import com.infrapulse.modules.workersupport.repository.WorkerSupportProfileRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportAccessGuard;
import com.infrapulse.modules.workersupport.security.WorkerSupportTokenProvider;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerQrCredential;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.CredentialStatus;
import com.infrapulse.modules.workertrust.repository.WorkerQrCredentialRepository;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import com.infrapulse.modules.workertrust.repository.WorkerVendorAssociationRepository;
import com.infrapulse.security.HashUtil;
import com.infrapulse.security.UserPrincipal;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
public class WorkerSupportAuthService {

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerQrCredentialRepository qrCredentialRepository;
    private final WorkerSupportProfileRepository profileRepository;
    private final WorkerSupportAccessGuard accessGuard;
    private final WorkerSupportTokenProvider tokenProvider;

    public WorkerSupportAuthService(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerQrCredentialRepository qrCredentialRepository,
        WorkerSupportProfileRepository profileRepository,
        WorkerSupportAccessGuard accessGuard,
        WorkerSupportTokenProvider tokenProvider
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.qrCredentialRepository = qrCredentialRepository;
        this.profileRepository = profileRepository;
        this.accessGuard = accessGuard;
        this.tokenProvider = tokenProvider;
    }

    @Transactional(readOnly = true)
    public WorkerSupportAuthResponse authenticateByCodeAndPhone(WorkerSupportSessionRequest request) {
        String normalizedCode = request.workerCode() != null
            ? request.workerCode().trim().toUpperCase(Locale.ROOT)
            : "";
        Worker worker = workerRepository.findByWorkerCode(normalizedCode)
            .orElseThrow(() -> new SecurityException("Invalid worker credentials or account not eligible for Worker Support access."));

        if (!accessGuard.isEligibleForWorkerSupport(worker)) {
            throw new SecurityException("Invalid worker credentials or account not eligible for Worker Support access.");
        }

        if (!phoneNumbersMatch(worker.getMobileNumber(), request.mobileNumber())) {
            throw new SecurityException("Invalid worker credentials or account not eligible for Worker Support access.");
        }

        return issueSession(worker);
    }

    @Transactional(readOnly = true)
    public WorkerSupportAuthResponse authenticateByQr(WorkerSupportQrSessionRequest request) {
        String rawPayload = request.qrPayload() != null ? request.qrPayload().trim() : "";
        String extractedToken = extractQrToken(rawPayload);
        if (extractedToken.isEmpty()) {
            throw new SecurityException("Invalid or expired WorkerTrust QR credential.");
        }

        Optional<WorkerQrCredential> credOpt = qrCredentialRepository.findByTokenHash(HashUtil.sha256(extractedToken));
        if (credOpt.isEmpty() && !extractedToken.equals(rawPayload)) {
            credOpt = qrCredentialRepository.findByTokenHash(HashUtil.sha256(rawPayload));
        }

        WorkerQrCredential cred = credOpt
            .orElseThrow(() -> new SecurityException("Invalid or expired WorkerTrust QR credential."));

        if (cred.getCredentialStatus() != CredentialStatus.ACTIVE
            || cred.getExpiresAt() == null
            || cred.getExpiresAt().isBefore(Instant.now())) {
            throw new SecurityException("Invalid or expired WorkerTrust QR credential.");
        }

        Worker worker = cred.getWorker();
        if (!accessGuard.isEligibleForWorkerSupport(worker)) {
            throw new SecurityException("Worker account is inactive, suspended, or archived.");
        }

        return issueSession(worker);
    }

    @Transactional(readOnly = true)
    public WorkerIdentitySummaryDto getCurrentWorkerSummary(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        return toIdentitySummary(worker);
    }

    @Transactional(readOnly = true)
    public List<WorkerIdentitySummaryDto> listAccessibleWorkersForOperator(UserPrincipal principal) {
        List<Worker> eligible = accessGuard.findAccessibleEligibleWorkers(principal.getUser());
        if (eligible.isEmpty()) {
            return List.of();
        }

        List<String> workerIds = eligible.stream().map(Worker::getId).toList();
        java.util.Map<String, WorkerVendorAssociation> activeAssocByWorker = associationRepository
            .findByAssociationStatus("ACTIVE").stream()
            .filter(a -> a.getWorker() != null)
            .collect(java.util.stream.Collectors.toMap(
                a -> a.getWorker().getId(),
                a -> a,
                (first, second) -> first
            ));

        java.util.Map<String, String> langByWorker = profileRepository.findByWorkerIdIn(workerIds).stream()
            .filter(p -> p.getWorker() != null)
            .collect(java.util.stream.Collectors.toMap(
                p -> p.getWorker().getId(),
                WorkerSupportProfile::getPreferredLanguage,
                (first, second) -> first
            ));

        return eligible.stream()
            .map(w -> {
                WorkerVendorAssociation assoc = activeAssocByWorker.get(w.getId());
                String vendorId = assoc != null && assoc.getVendor() != null ? assoc.getVendor().getId() : null;
                String vendorName = assoc != null && assoc.getVendor() != null ? assoc.getVendor().getCompanyName() : null;
                String preferredLang = langByWorker.getOrDefault(w.getId(), "en");
                return new WorkerIdentitySummaryDto(
                    w.getId(),
                    w.getWorkerCode(),
                    w.getFullName(),
                    w.getJobRole(),
                    w.getCurrentStatus() != null ? w.getCurrentStatus().name() : null,
                    vendorId,
                    vendorName,
                    preferredLang
                );
            })
            .toList();
    }

    public WorkerIdentitySummaryDto toIdentitySummary(Worker worker) {
        Optional<WorkerVendorAssociation> activeAssoc = associationRepository
            .findFirstByWorkerIdAndAssociationStatus(worker.getId(), "ACTIVE");
        String vendorId = activeAssoc.map(WorkerVendorAssociation::getVendor).map(Vendor::getId).orElse(null);
        String vendorName = activeAssoc.map(WorkerVendorAssociation::getVendor).map(Vendor::getCompanyName).orElse(null);
        String preferredLang = profileRepository.findByWorkerId(worker.getId())
            .map(WorkerSupportProfile::getPreferredLanguage)
            .orElse("en");

        return new WorkerIdentitySummaryDto(
            worker.getId(),
            worker.getWorkerCode(),
            worker.getFullName(),
            worker.getJobRole(),
            worker.getCurrentStatus() != null ? worker.getCurrentStatus().name() : null,
            vendorId,
            vendorName,
            preferredLang
        );
    }

    private WorkerSupportAuthResponse issueSession(Worker worker) {
        String jwt = tokenProvider.generateWorkerSupportToken(worker);
        return new WorkerSupportAuthResponse(
            jwt,
            "Bearer",
            tokenProvider.getTokenExpirationSeconds(),
            toIdentitySummary(worker)
        );
    }

    private String extractQrToken(String rawPayload) {
        if (rawPayload.isBlank()) {
            return "";
        }
        if (rawPayload.startsWith("INFRAPULSE:WRK:")) {
            String[] parts = rawPayload.split(":");
            if (parts.length >= 3) {
                return parts[2].trim();
            }
        }
        return rawPayload;
    }

    private boolean phoneNumbersMatch(String registeredMobile, String suppliedMobile) {
        String regDigits = normalizeDigits(registeredMobile);
        String supDigits = normalizeDigits(suppliedMobile);
        if (regDigits.length() < 10 || supDigits.length() < 10) {
            return false;
        }
        if (regDigits.equals(supDigits)) {
            return true;
        }
        String regLast10 = regDigits.substring(regDigits.length() - 10);
        String supLast10 = supDigits.substring(supDigits.length() - 10);
        return regLast10.equals(supLast10);
    }

    private String normalizeDigits(String input) {
        if (input == null) {
            return "";
        }
        return input.replaceAll("[^0-9]", "");
    }
}
