package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerKycSession;
import com.infrapulse.modules.workertrust.enums.KycAuthorizationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerKycSessionRepository extends JpaRepository<WorkerKycSession, String>, JpaSpecificationExecutor<WorkerKycSession> {

    Optional<WorkerKycSession> findBySessionReference(String sessionReference);

    List<WorkerKycSession> findByWorkerIdOrderByCreatedAtDesc(String workerId);

    Page<WorkerKycSession> findByWorkerIdOrderByCreatedAtDesc(String workerId, Pageable pageable);

    Page<WorkerKycSession> findByProjectIdOrderByCreatedAtDesc(String projectId, Pageable pageable);

    Page<WorkerKycSession> findByStatusOrderByCreatedAtDesc(KycAuthorizationStatus status, Pageable pageable);

    Page<WorkerKycSession> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query(value = "SELECT nextval('worker_kyc_seq')", nativeQuery = true)
    Long getNextKycSequence();
}
