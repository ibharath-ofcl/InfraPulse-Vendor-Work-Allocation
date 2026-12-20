package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerVerificationAuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerVerificationAuditEventRepository extends JpaRepository<WorkerVerificationAuditEvent, String> {

    Optional<WorkerVerificationAuditEvent> findFirstBySessionIdOrderByCreatedAtDesc(String sessionId);

    Optional<WorkerVerificationAuditEvent> findFirstByAuthorizationIdOrderByCreatedAtDesc(String authorizationId);

    Optional<WorkerVerificationAuditEvent> findByEventReference(String eventReference);

    Optional<WorkerVerificationAuditEvent> findByEventHash(String eventHash);

    List<WorkerVerificationAuditEvent> findBySessionIdOrderByCreatedAtDesc(String sessionId);

    List<WorkerVerificationAuditEvent> findAllByOrderByCreatedAtAsc();
}
