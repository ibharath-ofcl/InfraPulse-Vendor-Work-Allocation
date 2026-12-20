package com.infrapulse.modules.ai.repository;

import com.infrapulse.modules.ai.entity.AiAsyncJob;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AiAsyncJobRepository extends JpaRepository<AiAsyncJob, String> {

    Optional<AiAsyncJob> findByJobCode(String jobCode);

    @Query(value = "SELECT nextval('ai_async_job_seq')", nativeQuery = true)
    Long getNextJobSequence();
}
