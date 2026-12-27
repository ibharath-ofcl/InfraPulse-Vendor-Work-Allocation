package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorkerSchemeInteraction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkerSchemeInteractionRepository extends JpaRepository<WorkerSchemeInteraction, String> {

    List<WorkerSchemeInteraction> findByWorkerIdOrderByCreatedAtDesc(String workerId);

    List<WorkerSchemeInteraction> findByWorkerIdAndSchemeIdOrderByCreatedAtDesc(String workerId, String schemeId);
}
