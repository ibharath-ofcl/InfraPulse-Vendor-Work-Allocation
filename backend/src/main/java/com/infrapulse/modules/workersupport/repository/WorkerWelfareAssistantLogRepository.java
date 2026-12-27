package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorkerWelfareAssistantLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface WorkerWelfareAssistantLogRepository extends JpaRepository<WorkerWelfareAssistantLog, String> {

    Page<WorkerWelfareAssistantLog> findByWorkerIdOrderByCreatedAtDesc(String workerId, Pageable pageable);
}
