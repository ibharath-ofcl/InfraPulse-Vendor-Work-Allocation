package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerTrustPolicy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WorkerTrustPolicyRepository extends JpaRepository<WorkerTrustPolicy, String> {
    Optional<WorkerTrustPolicy> findByPolicyKey(String policyKey);
}
