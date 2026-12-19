package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidAnomaly;
import com.infrapulse.modules.smartbid.enums.AnomalyReviewStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BidAnomalyRepository extends JpaRepository<BidAnomaly, String> {
    List<BidAnomaly> findByBidIdOrderByCreatedAtDesc(String bidId);
    List<BidAnomaly> findByBidTenderIdOrderByCreatedAtDesc(String tenderId);
    void deleteByBidId(String bidId);
    long countByReviewStatus(AnomalyReviewStatus status);

    @Query(value = "SELECT nextval('smartbid_anomaly_seq')", nativeQuery = true)
    Long getNextAnomalySequence();
}
