package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.BidCriterionScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BidCriterionScoreRepository extends JpaRepository<BidCriterionScore, String> {
    List<BidCriterionScore> findByEvaluationId(String evaluationId);
    void deleteByEvaluationId(String evaluationId);
}
