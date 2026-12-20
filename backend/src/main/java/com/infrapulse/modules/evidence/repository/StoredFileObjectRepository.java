package com.infrapulse.modules.evidence.repository;

import com.infrapulse.modules.evidence.entity.StoredFileObject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StoredFileObjectRepository extends JpaRepository<StoredFileObject, String> {

    Optional<StoredFileObject> findByStorageKey(String storageKey);

    List<StoredFileObject> findByRelatedModuleAndRelatedEntityIdOrderByCreatedAtDesc(String relatedModule, String relatedEntityId);

    @Query(value = "SELECT nextval('file_object_seq')", nativeQuery = true)
    Long getNextFileObjectSequence();
}
