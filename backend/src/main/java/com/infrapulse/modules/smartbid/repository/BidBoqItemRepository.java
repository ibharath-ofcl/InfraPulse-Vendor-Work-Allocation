package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidBoqItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BidBoqItemRepository extends JpaRepository<BidBoqItem, String> {
    List<BidBoqItem> findByBidId(String bidId);
    void deleteByBidId(String bidId);
}
