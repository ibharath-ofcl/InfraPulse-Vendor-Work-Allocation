package com.infrapulse.modules.publicvision.repository;

import com.infrapulse.modules.publicvision.entity.PublicProjectTimelineEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PublicProjectTimelineEventRepository extends JpaRepository<PublicProjectTimelineEvent, String> {

    List<PublicProjectTimelineEvent> findByPublicProfileIdOrderByEventDateAscCreatedAtAsc(String publicProfileId);

    List<PublicProjectTimelineEvent> findByPublicProfileIdAndPublishedTrueOrderByEventDateAscCreatedAtAsc(
        String publicProfileId
    );
}
