package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.GovernmentScheme;
import com.infrapulse.modules.workersupport.enums.GovernmentLevel;
import com.infrapulse.modules.workersupport.enums.SchemeCategory;
import com.infrapulse.modules.workersupport.enums.SchemeStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GovernmentSchemeRepository extends JpaRepository<GovernmentScheme, String>, JpaSpecificationExecutor<GovernmentScheme> {

    Optional<GovernmentScheme> findBySchemeCode(String schemeCode);

    @Query(value = "SELECT nextval('scheme_seq')", nativeQuery = true)
    Long getNextSchemeSequence();

    List<GovernmentScheme> findBySchemeStatusOrderBySchemeNameAsc(SchemeStatus status);

    Page<GovernmentScheme> findBySchemeStatusAndGovernmentLevel(
        SchemeStatus status,
        GovernmentLevel governmentLevel,
        Pageable pageable
    );

    Page<GovernmentScheme> findBySchemeStatusAndCategory(
        SchemeStatus status,
        SchemeCategory category,
        Pageable pageable
    );

    long countBySchemeStatus(SchemeStatus status);
}
