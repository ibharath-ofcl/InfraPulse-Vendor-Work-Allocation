package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.ExecutionCommitmentDeviation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExecutionCommitmentDeviationRepository extends JpaRepository<ExecutionCommitmentDeviation, String> {
    List<ExecutionCommitmentDeviation> findByProjectIdOrderByRecordedAtDesc(String projectId);
    List<ExecutionCommitmentDeviation> findByBaselineIdOrderByRecordedAtDesc(String baselineId);
    void deleteByBaselineId(String baselineId);
    long countByReviewStatus(String reviewStatus);

    @Query(value = "SELECT nextval('smartbid_deviation_seq')", nativeQuery = true)
    Long getNextDeviationSequence();
}
