package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorkerSupportProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerSupportProfileRepository extends JpaRepository<WorkerSupportProfile, String> {

    Optional<WorkerSupportProfile> findByWorkerId(String workerId);

    List<WorkerSupportProfile> findByWorkerIdIn(Collection<String> workerIds);
}
