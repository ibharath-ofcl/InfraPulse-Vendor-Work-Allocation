package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.Tender;
import com.infrapulse.modules.smartbid.enums.InfrastructureCategory;
import com.infrapulse.modules.smartbid.enums.TenderStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface TenderRepository extends JpaRepository<Tender, String> {

    Optional<Tender> findByTenderNumber(String tenderNumber);

    List<Tender> findByStatusOrderByCreatedAtDesc(TenderStatus status);

    List<Tender> findByStatusInOrderByPublicationDateDesc(Collection<TenderStatus> statuses);

    List<Tender> findAllByOrderByCreatedAtDesc();

    List<Tender> findByDemoTrue();

    long countByStatus(TenderStatus status);

    long countByStatusIn(Collection<TenderStatus> statuses);

    @Query("SELECT t FROM Tender t WHERE " +
           "(:status IS NULL OR t.status = :status) AND " +
           "(:category IS NULL OR t.category = :category) AND " +
           "(:search IS NULL OR LOWER(t.title) LIKE LOWER(CONCAT('%', :search, '%')) " +
           " OR LOWER(t.tenderNumber) LIKE LOWER(CONCAT('%', :search, '%')) " +
           " OR LOWER(t.projectName) LIKE LOWER(CONCAT('%', :search, '%')) " +
           " OR LOWER(t.location) LIKE LOWER(CONCAT('%', :search, '%')) " +
           " OR t.pinCode LIKE CONCAT('%', :search, '%')) " +
           "ORDER BY t.createdAt DESC")
    List<Tender> searchTenders(
        @Param("status") TenderStatus status,
        @Param("category") InfrastructureCategory category,
        @Param("search") String search
    );

    @Query(value = "SELECT nextval('smartbid_tender_seq')", nativeQuery = true)
    Long getNextTenderSequence();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Tender t WHERE t.id = :id")
    Optional<Tender> findByIdWithLock(@Param("id") String id);
}
