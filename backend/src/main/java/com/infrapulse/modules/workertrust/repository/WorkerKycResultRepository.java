package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerKycResult;
import com.infrapulse.modules.workertrust.enums.KycReviewDecisionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerKycResultRepository extends JpaRepository<WorkerKycResult, String> {

    Optional<WorkerKycResult> findFirstBySessionIdOrderByCreatedAtDesc(String sessionId);

    List<WorkerKycResult> findBySessionIdOrderByCreatedAtDesc(String sessionId);

    List<WorkerKycResult> findByReviewStatusOrderByCreatedAtDesc(KycReviewDecisionStatus reviewStatus);
}
