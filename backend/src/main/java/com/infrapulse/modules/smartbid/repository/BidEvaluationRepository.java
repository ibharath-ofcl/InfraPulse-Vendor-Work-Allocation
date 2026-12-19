package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidEvaluation;
import com.infrapulse.modules.smartbid.enums.EnvelopeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BidEvaluationRepository extends JpaRepository<BidEvaluation, String> {
    List<BidEvaluation> findByBidIdOrderByEvaluatedAtDesc(String bidId);
    Optional<BidEvaluation> findByBidIdAndEvaluationStageAndEvaluatorId(String bidId, EnvelopeType stage, String evaluatorId);
    List<BidEvaluation> findByBidIdAndEvaluationStage(String bidId, EnvelopeType stage);
}
