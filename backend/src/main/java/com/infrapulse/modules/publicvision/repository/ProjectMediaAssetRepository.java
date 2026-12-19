package com.infrapulse.modules.publicvision.repository;

import com.infrapulse.modules.publicvision.entity.ProjectMediaAsset;
import com.infrapulse.modules.publicvision.enums.PublicMediaApprovalStatus;
import com.infrapulse.modules.publicvision.enums.PublicMediaType;
import com.infrapulse.modules.publicvision.enums.PublicPublicationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProjectMediaAssetRepository extends JpaRepository<ProjectMediaAsset, String> {

    Optional<ProjectMediaAsset> findByPublicMediaCode(String publicMediaCode);

    boolean existsByPublicMediaCode(String publicMediaCode);

    Optional<ProjectMediaAsset> findByPublicMediaCodeAndApprovalStatusAndPublicProfilePublicationStatus(
        String publicMediaCode,
        PublicMediaApprovalStatus approvalStatus,
        PublicPublicationStatus publicationStatus
    );

    List<ProjectMediaAsset> findByPublicProfileIdOrderByDisplayOrderAscCreatedAtDesc(String publicProfileId);

    List<ProjectMediaAsset> findByPublicProfileIdAndApprovalStatusOrderByDisplayOrderAscCreatedAtDesc(
        String publicProfileId,
        PublicMediaApprovalStatus approvalStatus
    );

    List<ProjectMediaAsset> findByPublicProfileIdAndApprovalStatusAndMediaTypeOrderByDisplayOrderAscCreatedAtDesc(
        String publicProfileId,
        PublicMediaApprovalStatus approvalStatus,
        PublicMediaType mediaType
    );

    boolean existsByPublicProfileIdAndApprovalStatusAndMediaType(
        String publicProfileId,
        PublicMediaApprovalStatus approvalStatus,
        PublicMediaType mediaType
    );

    List<ProjectMediaAsset> findTop12ByApprovalStatusAndPublicProfilePublicationStatusOrderByPublishedAtDescCreatedAtDesc(
        PublicMediaApprovalStatus approvalStatus,
        PublicPublicationStatus publicationStatus
    );

    @Query(value = "SELECT nextval('public_media_seq')", nativeQuery = true)
    Long getNextPublicMediaSequence();
}
