package com.infrapulse.modules.humanreview.repository;

import com.infrapulse.modules.humanreview.entity.HumanInspectionDecision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface HumanInspectionDecisionRepository extends JpaRepository<HumanInspectionDecision, String> {

    List<HumanInspectionDecision> findByReviewIdOrderByDecidedAtDesc(String reviewId);

    List<HumanInspectionDecision> findByReviewIdInOrderByDecidedAtDesc(Collection<String> reviewIds);

    List<HumanInspectionDecision> findByAssessmentIdOrderByDecidedAtDesc(String assessmentId);

    List<HumanInspectionDecision> findByAssignmentIdOrderByDecidedAtDesc(String assignmentId);

    List<HumanInspectionDecision> findByAssignmentIdInOrderByDecidedAtDesc(Collection<String> assignmentIds);

    Optional<HumanInspectionDecision> findFirstByReviewIdOrderByDecidedAtDesc(String reviewId);

    Optional<HumanInspectionDecision> findFirstByAssignmentIdOrderByDecidedAtDesc(String assignmentId);

    @Query("SELECT d.decisionType, COUNT(d) FROM HumanInspectionDecision d GROUP BY d.decisionType")
    List<Object[]> countGroupedByDecisionType();
}
