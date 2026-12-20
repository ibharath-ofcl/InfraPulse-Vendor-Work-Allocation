package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderAuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TenderAuditEventRepository extends JpaRepository<TenderAuditEvent, String> {
    List<TenderAuditEvent> findByTenderIdOrderBySequenceNumberAsc(String tenderId);
    Optional<TenderAuditEvent> findTopByTenderIdOrderBySequenceNumberDesc(String tenderId);
    List<TenderAuditEvent> findTop50ByOrderByCreatedAtDesc();
}
