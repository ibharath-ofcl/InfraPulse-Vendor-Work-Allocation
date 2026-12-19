package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderClarification;
import com.infrapulse.modules.smartbid.enums.ClarificationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderClarificationRepository extends JpaRepository<TenderClarification, String> {
    List<TenderClarification> findByTenderIdOrderByCreatedAtDesc(String tenderId);
    long countByStatus(ClarificationStatus status);
}
