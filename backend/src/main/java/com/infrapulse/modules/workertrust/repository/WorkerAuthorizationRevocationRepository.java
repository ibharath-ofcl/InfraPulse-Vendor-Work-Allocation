package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerAuthorizationRevocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkerAuthorizationRevocationRepository extends JpaRepository<WorkerAuthorizationRevocation, String> {

    List<WorkerAuthorizationRevocation> findByAuthorizationIdOrderByRevokedAtDesc(String authorizationId);
}
