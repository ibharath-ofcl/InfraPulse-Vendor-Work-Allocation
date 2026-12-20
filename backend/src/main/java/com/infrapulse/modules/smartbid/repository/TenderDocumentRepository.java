package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderDocumentRepository extends JpaRepository<TenderDocument, String> {
    List<TenderDocument> findByTenderIdOrderByCreatedAtDesc(String tenderId);
}
