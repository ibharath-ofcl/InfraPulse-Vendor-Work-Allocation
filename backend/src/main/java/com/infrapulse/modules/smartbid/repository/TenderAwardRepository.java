package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderAward;
import com.infrapulse.modules.smartbid.enums.AwardDecisionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TenderAwardRepository extends JpaRepository<TenderAward, String> {
    Optional<TenderAward> findByTenderId(String tenderId);
    Optional<TenderAward> findByAwardNumber(String awardNumber);
    List<TenderAward> findByStatusOrderByAwardedAtDesc(AwardDecisionStatus status);
    List<TenderAward> findByContractorId(String contractorId);

    @Query(value = "SELECT nextval('smartbid_award_seq')", nativeQuery = true)
    Long getNextAwardSequence();
}
