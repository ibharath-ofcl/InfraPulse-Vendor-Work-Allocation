package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderAward;
import com.infrapulse.modules.smartbid.enums.AwardDecisionStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TenderAwardRepository extends JpaRepository<TenderAward, String> {
    Optional<TenderAward> findByTenderId(String tenderId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM TenderAward a WHERE a.tender.id = :tenderId")
    Optional<TenderAward> findByTenderIdWithLock(@Param("tenderId") String tenderId);
    Optional<TenderAward> findByAwardNumber(String awardNumber);
    List<TenderAward> findByStatusOrderByAwardedAtDesc(AwardDecisionStatus status);
    List<TenderAward> findByContractorId(String contractorId);

    @Query(value = "SELECT nextval('smartbid_award_seq')", nativeQuery = true)
    Long getNextAwardSequence();
}
