package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorkerSchemeInteraction;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkerSchemeInteractionRepository extends JpaRepository<WorkerSchemeInteraction, String> {

    @EntityGraph(attributePaths = {"scheme"})
    List<WorkerSchemeInteraction> findByWorkerIdOrderByCreatedAtDesc(String workerId);

    @EntityGraph(attributePaths = {"scheme"})
    List<WorkerSchemeInteraction> findByWorkerIdAndSchemeIdOrderByCreatedAtDesc(String workerId, String schemeId);
}
