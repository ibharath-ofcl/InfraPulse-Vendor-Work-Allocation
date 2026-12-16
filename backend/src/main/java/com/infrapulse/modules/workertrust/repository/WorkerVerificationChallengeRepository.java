package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerVerificationChallenge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerVerificationChallengeRepository extends JpaRepository<WorkerVerificationChallenge, String> {

    Optional<WorkerVerificationChallenge> findByChallengeCode(String challengeCode);

    List<WorkerVerificationChallenge> findByWorkerIdOrderByIssuedAtDesc(String workerId);
}
