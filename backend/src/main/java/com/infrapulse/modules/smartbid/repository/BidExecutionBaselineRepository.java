package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidExecutionBaseline;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BidExecutionBaselineRepository extends JpaRepository<BidExecutionBaseline, String> {
    Optional<BidExecutionBaseline> findByAwardId(String awardId);
    Optional<BidExecutionBaseline> findByTenderId(String tenderId);
    List<BidExecutionBaseline> findByProjectId(String projectId);
    List<BidExecutionBaseline> findByContractorId(String contractorId);
}
