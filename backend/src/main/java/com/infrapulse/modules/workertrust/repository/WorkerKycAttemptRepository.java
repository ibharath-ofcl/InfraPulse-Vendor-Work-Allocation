package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerKycAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkerKycAttemptRepository extends JpaRepository<WorkerKycAttempt, String> {

    List<WorkerKycAttempt> findBySessionIdOrderByAttemptNumberAsc(String sessionId);

    long countBySessionId(String sessionId);
}
