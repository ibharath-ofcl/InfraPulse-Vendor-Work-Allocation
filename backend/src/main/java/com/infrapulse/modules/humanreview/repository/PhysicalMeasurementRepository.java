package com.infrapulse.modules.humanreview.repository;

import com.infrapulse.modules.humanreview.entity.PhysicalMeasurement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PhysicalMeasurementRepository extends JpaRepository<PhysicalMeasurement, String> {

    Optional<PhysicalMeasurement> findByMeasurementCode(String measurementCode);

    List<PhysicalMeasurement> findByAssessmentIdOrderByMeasuredAtDesc(String assessmentId);

    List<PhysicalMeasurement> findByFindingId(String findingId);

    @Query("SELECT pm.assessment.id, pm.verificationStatus, COUNT(pm) FROM PhysicalMeasurement pm WHERE pm.assessment.id IN :assessmentIds GROUP BY pm.assessment.id, pm.verificationStatus")
    List<Object[]> countStatusByAssessmentIds(@Param("assessmentIds") Collection<String> assessmentIds);

    @Query(value = "SELECT nextval('measurement_seq')", nativeQuery = true)
    Long getNextMeasurementSequence();
}
