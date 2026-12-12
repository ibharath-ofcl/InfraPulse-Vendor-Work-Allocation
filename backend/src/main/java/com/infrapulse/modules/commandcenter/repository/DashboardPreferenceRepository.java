package com.infrapulse.modules.commandcenter.repository;

import com.infrapulse.modules.commandcenter.entity.DashboardPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DashboardPreferenceRepository extends JpaRepository<DashboardPreference, String> {
    Optional<DashboardPreference> findByUserId(String userId);
}
