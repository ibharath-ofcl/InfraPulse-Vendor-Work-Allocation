package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerVerificationConsent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerVerificationConsentRepository extends JpaRepository<WorkerVerificationConsent, String> {

    List<WorkerVerificationConsent> findByWorkerIdOrderByConsentedAtDesc(String workerId);

    Optional<WorkerVerificationConsent> findFirstByWorkerIdAndConsentStatusOrderByConsentedAtDesc(String workerId, String consentStatus);
}
