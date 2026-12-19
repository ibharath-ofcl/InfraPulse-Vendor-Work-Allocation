package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidFinancialProposal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface BidFinancialProposalRepository extends JpaRepository<BidFinancialProposal, String> {
    Optional<BidFinancialProposal> findByBidId(String bidId);
}
