package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.FacilityIssueReport;
import com.infrapulse.modules.workersupport.enums.FacilityIssueStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface FacilityIssueReportRepository extends JpaRepository<FacilityIssueReport, String> {

    Optional<FacilityIssueReport> findByIssueCode(String issueCode);

    @Query(value = "SELECT nextval('facility_issue_seq')", nativeQuery = true)
    Long getNextIssueSequence();

    List<FacilityIssueReport> findByFacilityIdOrderByCreatedAtDesc(String facilityId);

    @EntityGraph(attributePaths = {"facility", "reportedByWorker", "reportedByUser", "resolvedBy", "project", "workZone"})
    List<FacilityIssueReport> findByReportedByWorkerIdOrderByCreatedAtDesc(String workerId);

    @EntityGraph(attributePaths = {"facility", "reportedByWorker", "reportedByUser", "resolvedBy", "project", "workZone"})
    Page<FacilityIssueReport> findByProjectIdOrderByCreatedAtDesc(String projectId, Pageable pageable);

    @EntityGraph(attributePaths = {"facility", "reportedByWorker", "reportedByUser", "resolvedBy", "project", "workZone"})
    Page<FacilityIssueReport> findByStatusOrderByCreatedAtDesc(FacilityIssueStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"facility", "reportedByWorker", "reportedByUser", "resolvedBy", "project", "workZone"})
    Page<FacilityIssueReport> findAllByOrderByCreatedAtDesc(Pageable pageable);

    long countByReportedByWorkerIdAndStatusIn(String workerId, Collection<FacilityIssueStatus> statuses);

    long countByStatusIn(Collection<FacilityIssueStatus> statuses);

    @Query("SELECT r.facility.id, COUNT(r) FROM FacilityIssueReport r WHERE r.facility.id IN :facilityIds AND r.status IN :statuses GROUP BY r.facility.id")
    List<Object[]> countOpenIssuesGroupedByFacility(
        @org.springframework.data.repository.query.Param("facilityIds") Collection<String> facilityIds,
        @org.springframework.data.repository.query.Param("statuses") Collection<FacilityIssueStatus> statuses
    );
}
