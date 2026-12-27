package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorkerSchemeRecommendation;
import com.infrapulse.modules.workersupport.enums.EligibilityTier;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerSchemeRecommendationRepository extends JpaRepository<WorkerSchemeRecommendation, String> {

    @EntityGraph(attributePaths = {"scheme"})
    List<WorkerSchemeRecommendation> findByWorkerIdOrderByEvaluatedAtDesc(String workerId);

    Optional<WorkerSchemeRecommendation> findByWorkerIdAndSchemeId(String workerId, String schemeId);

    long countByWorkerId(String workerId);

    long countByWorkerIdAndEligibilityTier(String workerId, EligibilityTier eligibilityTier);

    void deleteByWorkerId(String workerId);
}
