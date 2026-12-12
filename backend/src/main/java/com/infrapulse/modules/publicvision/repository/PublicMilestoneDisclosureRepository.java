package com.infrapulse.modules.publicvision.repository;

import com.infrapulse.modules.publicvision.entity.PublicMilestoneDisclosure;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PublicMilestoneDisclosureRepository extends JpaRepository<PublicMilestoneDisclosure, String> {

    List<PublicMilestoneDisclosure> findByPublicProfileIdOrderByDisplayOrderAscCreatedAtAsc(String publicProfileId);

    List<PublicMilestoneDisclosure> findByPublicProfileIdAndPublishedTrueOrderByDisplayOrderAscCreatedAtAsc(
        String publicProfileId
    );

    Optional<PublicMilestoneDisclosure> findByPublicProfileIdAndMilestoneId(String publicProfileId, String milestoneId);

    Optional<PublicMilestoneDisclosure> findByMilestoneId(String milestoneId);

    long countByPublishedTrueAndPublicProfilePublicationStatus(
        com.infrapulse.modules.publicvision.enums.PublicPublicationStatus status
    );
}
