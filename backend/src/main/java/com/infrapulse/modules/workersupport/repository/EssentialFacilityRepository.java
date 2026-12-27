package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.EssentialFacility;
import com.infrapulse.modules.workersupport.enums.FacilityCategory;
import com.infrapulse.modules.workersupport.enums.FacilityDataProvider;
import com.infrapulse.modules.workersupport.enums.FacilityVerificationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface EssentialFacilityRepository extends JpaRepository<EssentialFacility, String>, JpaSpecificationExecutor<EssentialFacility> {

    Optional<EssentialFacility> findByFacilityCode(String facilityCode);

    Optional<EssentialFacility> findByDataProviderAndProviderPlaceId(FacilityDataProvider dataProvider, String providerPlaceId);

    @Query(value = "SELECT nextval('facility_seq')", nativeQuery = true)
    Long getNextFacilitySequence();

    @Query("""
        SELECT f FROM EssentialFacility f
        WHERE f.latitude BETWEEN :minLat AND :maxLat
          AND f.longitude BETWEEN :minLng AND :maxLng
          AND (:category IS NULL OR f.category = :category)
          AND f.verificationStatus <> com.infrapulse.modules.workersupport.enums.FacilityVerificationStatus.OUT_OF_SERVICE
        ORDER BY f.verificationStatus ASC, f.name ASC
    """)
    List<EssentialFacility> findWithinBoundingBox(
        @Param("minLat") BigDecimal minLat,
        @Param("maxLat") BigDecimal maxLat,
        @Param("minLng") BigDecimal minLng,
        @Param("maxLng") BigDecimal maxLng,
        @Param("category") FacilityCategory category
    );

    Page<EssentialFacility> findByCategoryAndVerificationStatusNot(
        FacilityCategory category,
        FacilityVerificationStatus excludedStatus,
        Pageable pageable
    );

    long countByVerificationStatusIn(Collection<FacilityVerificationStatus> statuses);
}
