package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidValidationResult;
import com.infrapulse.modules.smartbid.enums.ValidationResultStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BidValidationResultRepository extends JpaRepository<BidValidationResult, String> {
    List<BidValidationResult> findByBidIdOrderByCreatedAtAsc(String bidId);
    void deleteByBidId(String bidId);
    long countByBidIdAndStatus(String bidId, ValidationResultStatus status);

    @Query(value = "SELECT nextval('smartbid_validation_seq')", nativeQuery = true)
    Long getNextValidationSequence();
}
