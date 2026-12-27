package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerAccessSuspension;
import com.infrapulse.modules.workertrust.enums.SuspensionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.Set;

@Repository
public interface WorkerAccessSuspensionRepository extends JpaRepository<WorkerAccessSuspension, String> {

    List<WorkerAccessSuspension> findByWorkerIdOrderByStartTimeDesc(String workerId);

    Optional<WorkerAccessSuspension> findFirstByWorkerIdAndSuspensionStatus(String workerId, SuspensionStatus suspensionStatus);

    boolean existsByWorkerIdAndSuspensionStatus(String workerId, SuspensionStatus suspensionStatus);

    @Query("SELECT DISTINCT s.worker.id FROM WorkerAccessSuspension s WHERE s.suspensionStatus = :status")
    Set<String> findWorkerIdsBySuspensionStatus(@Param("status") SuspensionStatus status);

    long countBySuspensionStatus(SuspensionStatus suspensionStatus);
}

