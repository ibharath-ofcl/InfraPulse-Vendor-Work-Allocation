package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderEvaluationCommittee;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TenderEvaluationCommitteeRepository extends JpaRepository<TenderEvaluationCommittee, String> {
    List<TenderEvaluationCommittee> findByTenderIdOrderByAssignedAtAsc(String tenderId);
    Optional<TenderEvaluationCommittee> findByTenderIdAndUserId(String tenderId, String userId);
}
