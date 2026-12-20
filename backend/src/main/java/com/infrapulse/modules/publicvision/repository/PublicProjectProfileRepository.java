package com.infrapulse.modules.publicvision.repository;

import com.infrapulse.modules.publicvision.entity.PublicProjectProfile;
import com.infrapulse.modules.publicvision.enums.PublicPublicationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PublicProjectProfileRepository
    extends JpaRepository<PublicProjectProfile, String>, JpaSpecificationExecutor<PublicProjectProfile> {

    Optional<PublicProjectProfile> findByPublicCode(String publicCode);

    boolean existsByPublicCode(String publicCode);

    Optional<PublicProjectProfile> findByPublicCodeAndPublicationStatus(
        String publicCode,
        PublicPublicationStatus publicationStatus
    );

    Optional<PublicProjectProfile> findByProjectId(String projectId);

    List<PublicProjectProfile> findByPublicationStatusOrderByFeaturedRankAscUpdatedAtDesc(
        PublicPublicationStatus publicationStatus
    );

    long countByPublicationStatus(PublicPublicationStatus publicationStatus);

    @Query(value = "SELECT nextval('public_project_seq')", nativeQuery = true)
    Long getNextPublicProjectSequence();
}
