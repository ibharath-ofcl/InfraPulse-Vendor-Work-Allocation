package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorkerWelfareNotification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WorkerWelfareNotificationRepository extends JpaRepository<WorkerWelfareNotification, String> {

    @Query(value = "SELECT nextval('welfare_notif_seq')", nativeQuery = true)
    Long getNextNotificationSequence();

    Page<WorkerWelfareNotification> findByWorkerIdOrderByCreatedAtDesc(String workerId, Pageable pageable);

    long countByWorkerIdAndReadAtIsNull(String workerId);

    Optional<WorkerWelfareNotification> findByWorkerIdAndDedupeKey(String workerId, String dedupeKey);
}
