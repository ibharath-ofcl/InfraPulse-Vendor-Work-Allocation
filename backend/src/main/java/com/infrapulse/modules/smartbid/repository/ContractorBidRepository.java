package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.ContractorBid;
import com.infrapulse.modules.smartbid.enums.BidStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ContractorBidRepository extends JpaRepository<ContractorBid, String> {

    Optional<ContractorBid> findByBidNumber(String bidNumber);

    Optional<ContractorBid> findByTenderIdAndContractorId(String tenderId, String contractorId);

    List<ContractorBid> findByTenderIdOrderByCreatedAtDesc(String tenderId);

    List<ContractorBid> findByTenderIdAndStatusNotIn(String tenderId, Collection<BidStatus> excludedStatuses);

    List<ContractorBid> findByContractorIdOrderByUpdatedAtDesc(String contractorId);

    List<ContractorBid> findByContractorIdAndStatusIn(String contractorId, Collection<BidStatus> statuses);

    List<ContractorBid> findByDemoTrue();

    long countByTenderIdAndStatusNot(String tenderId, BidStatus excludedStatus);

    long countByStatusIn(Collection<BidStatus> statuses);

    @Query("SELECT b FROM ContractorBid b WHERE b.contractor.id = :contractorId AND b.id <> :bidId AND b.status IN :activeStatuses")
    List<ContractorBid> findOtherActiveBidsByContractor(
        @Param("contractorId") String contractorId,
        @Param("bidId") String bidId,
        @Param("activeStatuses") Collection<BidStatus> activeStatuses
    );

    @Query(value = "SELECT nextval('smartbid_bid_seq')", nativeQuery = true)
    Long getNextBidSequence();
}
