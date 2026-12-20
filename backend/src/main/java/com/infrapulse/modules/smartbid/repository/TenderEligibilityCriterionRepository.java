package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderEligibilityCriterion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderEligibilityCriterionRepository extends JpaRepository<TenderEligibilityCriterion, String> {
    List<TenderEligibilityCriterion> findByTenderId(String tenderId);
    void deleteByTenderId(String tenderId);
}
