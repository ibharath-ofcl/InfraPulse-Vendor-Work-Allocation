package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerShiftAuthorization;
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
public interface WorkerShiftAuthorizationRepository extends JpaRepository<WorkerShiftAuthorization, String>, JpaSpecificationExecutor<WorkerShiftAuthorization> {

    Optional<WorkerShiftAuthorization> findByPublicReference(String publicReference);

    Optional<WorkerShiftAuthorization> findByJwtJti(String jwtJti);

    Optional<WorkerShiftAuthorization> findFirstBySessionIdOrderByIssuedAtDesc(String sessionId);

    List<WorkerShiftAuthorization> findByWorkerIdOrderByIssuedAtDesc(String workerId);

    List<WorkerShiftAuthorization> findByWorkerIdAndProjectIdAndWorkZoneIdAndShiftIdAndStatusOrderByIssuedAtDesc(
        String workerId, String projectId, String workZoneId, String shiftId, KycAuthorizationStatus status
    );

    List<WorkerShiftAuthorization> findByProjectIdAndWorkZoneIdOrderByIssuedAtDesc(String projectId, String workZoneId);

    List<WorkerShiftAuthorization> findByWorkerIdAndProjectIdAndWorkZoneIdOrderByIssuedAtDesc(
        String workerId, String projectId, String workZoneId
    );

    Page<WorkerShiftAuthorization> findByProjectIdOrderByIssuedAtDesc(String projectId, Pageable pageable);

    Page<WorkerShiftAuthorization> findByStatusOrderByIssuedAtDesc(KycAuthorizationStatus status, Pageable pageable);

    Page<WorkerShiftAuthorization> findAllByOrderByIssuedAtDesc(Pageable pageable);

    @Query(value = "SELECT nextval('worker_auth_seq')", nativeQuery = true)
    Long getNextAuthSequence();
}
