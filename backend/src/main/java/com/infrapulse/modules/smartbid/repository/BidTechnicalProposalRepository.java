package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidTechnicalProposal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface BidTechnicalProposalRepository extends JpaRepository<BidTechnicalProposal, String> {
    Optional<BidTechnicalProposal> findByBidId(String bidId);
}
