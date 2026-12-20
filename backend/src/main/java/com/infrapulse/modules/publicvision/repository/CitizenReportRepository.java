package com.infrapulse.modules.publicvision.repository;

import com.infrapulse.modules.publicvision.entity.CitizenReport;
import com.infrapulse.modules.publicvision.enums.CitizenReportCategory;
import com.infrapulse.modules.publicvision.enums.CitizenReportStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface CitizenReportRepository extends JpaRepository<CitizenReport, String>, JpaSpecificationExecutor<CitizenReport> {

    Optional<CitizenReport> findByReportCode(String reportCode);

    Page<CitizenReport> findByStatusOrderByCreatedAtDesc(CitizenReportStatus status, Pageable pageable);

    Page<CitizenReport> findByCategoryOrderByCreatedAtDesc(CitizenReportCategory category, Pageable pageable);

    long countByStatus(CitizenReportStatus status);

    @Query(value = "SELECT nextval('citizen_report_seq')", nativeQuery = true)
    Long getNextReportSequence();
}
