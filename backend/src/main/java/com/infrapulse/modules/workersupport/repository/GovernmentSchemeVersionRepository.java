package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.GovernmentSchemeVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GovernmentSchemeVersionRepository extends JpaRepository<GovernmentSchemeVersion, String> {

    List<GovernmentSchemeVersion> findBySchemeIdOrderByVersionNumberDesc(String schemeId);

    Optional<GovernmentSchemeVersion> findBySchemeIdAndVersionNumber(String schemeId, int versionNumber);
}
