package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidResourceCommitment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BidResourceCommitmentRepository extends JpaRepository<BidResourceCommitment, String> {
    List<BidResourceCommitment> findByBidId(String bidId);
    List<BidResourceCommitment> findByEquipmentAssetId(String equipmentAssetId);
    void deleteByBidId(String bidId);
}
