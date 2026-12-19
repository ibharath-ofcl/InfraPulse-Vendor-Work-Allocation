package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidDocument;
import com.infrapulse.modules.smartbid.enums.EnvelopeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BidDocumentRepository extends JpaRepository<BidDocument, String> {
    List<BidDocument> findByBidIdOrderByCreatedAtDesc(String bidId);
    List<BidDocument> findByBidIdAndEnvelopeType(String bidId, EnvelopeType envelopeType);
}
