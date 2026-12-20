package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderEvaluationCriterion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderEvaluationCriterionRepository extends JpaRepository<TenderEvaluationCriterion, String> {
    List<TenderEvaluationCriterion> findByTenderId(String tenderId);
    void deleteByTenderId(String tenderId);
}
