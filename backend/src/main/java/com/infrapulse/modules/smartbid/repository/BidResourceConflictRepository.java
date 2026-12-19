package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidResourceConflict;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BidResourceConflictRepository extends JpaRepository<BidResourceConflict, String> {
    List<BidResourceConflict> findByBidId(String bidId);
    List<BidResourceConflict> findByBidTenderId(String tenderId);
    void deleteByBidId(String bidId);
    long countByStatus(String status);
}
