package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.GovernmentSchemeTranslation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GovernmentSchemeTranslationRepository extends JpaRepository<GovernmentSchemeTranslation, String> {

    Optional<GovernmentSchemeTranslation> findBySchemeIdAndLanguageCode(String schemeId, String languageCode);

    List<GovernmentSchemeTranslation> findBySchemeId(String schemeId);

    List<GovernmentSchemeTranslation> findByLanguageCode(String languageCode);
}
