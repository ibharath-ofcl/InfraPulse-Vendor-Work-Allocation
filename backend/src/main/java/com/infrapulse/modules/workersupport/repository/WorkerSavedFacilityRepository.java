package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorkerSavedFacility;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerSavedFacilityRepository extends JpaRepository<WorkerSavedFacility, String> {

    @EntityGraph(attributePaths = {"facility"})
    List<WorkerSavedFacility> findByWorkerIdOrderBySavedAtDesc(String workerId);

    @EntityGraph(attributePaths = {"facility"})
    Optional<WorkerSavedFacility> findByWorkerIdAndFacilityId(String workerId, String facilityId);

    boolean existsByWorkerIdAndFacilityId(String workerId, String facilityId);

    long countByWorkerId(String workerId);

    void deleteByWorkerIdAndFacilityId(String workerId, String facilityId);
}
