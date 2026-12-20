package com.infrapulse.modules.workassignment.repository;

import com.infrapulse.modules.workassignment.entity.WorkAssignment;
import com.infrapulse.modules.workassignment.enums.AssignmentStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface WorkAssignmentRepository extends JpaRepository<WorkAssignment, String>, JpaSpecificationExecutor<WorkAssignment> {

    Optional<WorkAssignment> findByAssignmentCode(String assignmentCode);

    boolean existsByAssignmentCode(String assignmentCode);

    List<WorkAssignment> findByVendorId(String vendorId);

    List<WorkAssignment> findByProjectId(String projectId);

    List<WorkAssignment> findByWorkZoneId(String workZoneId);

    long countByWorkZoneIdAndStatusIn(String workZoneId, Collection<AssignmentStatus> statuses);

    long countByVendorIdAndStatus(String vendorId, AssignmentStatus status);

    long countByProjectId(String projectId);

    List<WorkAssignment> findByProjectIdAndWorkZoneIdAndWorkType(
        String projectId, 
        String workZoneId, 
        com.infrapulse.modules.workassignment.enums.WorkType workType
    );

    List<WorkAssignment> findByProjectIdAndWorkZoneId(String projectId, String workZoneId);

    @Query("""
        SELECT a FROM WorkAssignment a 
        WHERE a.project.id = :projectId 
          AND a.workZone.id = :workZoneId 
          AND a.status IN :activeStatuses
    """)
    List<WorkAssignment> findActiveInZone(
        @org.springframework.data.repository.query.Param("projectId") String projectId,
        @org.springframework.data.repository.query.Param("workZoneId") String workZoneId,
        @org.springframework.data.repository.query.Param("activeStatuses") Collection<AssignmentStatus> activeStatuses
    );

    long countByStatus(AssignmentStatus status);

    long countByStatusIn(Collection<AssignmentStatus> statuses);

    long countByProjectIdAndStatus(String projectId, AssignmentStatus status);

    long countByProjectIdAndStatusIn(String projectId, Collection<AssignmentStatus> statuses);

    long countByWorkZoneId(String workZoneId);

    long countByWorkZoneIdAndStatus(String workZoneId, AssignmentStatus status);

    List<WorkAssignment> findByProjectIdOrderByCreatedAtDesc(String projectId);

    List<WorkAssignment> findByWorkZoneIdOrderByCreatedAtDesc(String workZoneId);

    List<WorkAssignment> findByVendorIdOrderByCreatedAtDesc(String vendorId);

    @Query(value = "SELECT nextval('work_assignment_seq')", nativeQuery = true)
    Long getNextAssignmentSequence();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM WorkAssignment a WHERE a.id = :id")
    Optional<WorkAssignment> findByIdWithLock(@Param("id") String id);

    @Query("""
        SELECT a.project.id, a.status, COUNT(a) FROM WorkAssignment a
        WHERE a.project.id IN :projectIds
        GROUP BY a.project.id, a.status
    """)
    List<Object[]> countStatusesByProjectIds(@Param("projectIds") Collection<String> projectIds);

    @Query("""
        SELECT a.workZone.id, COUNT(a) FROM WorkAssignment a
        WHERE a.workZone.id IN :zoneIds AND a.status IN :statuses
        GROUP BY a.workZone.id
    """)
    List<Object[]> countActiveAssignmentsByWorkZoneIds(
        @Param("zoneIds") Collection<String> zoneIds,
        @Param("statuses") Collection<AssignmentStatus> statuses
    );

    @Query("""
        SELECT a.status, COUNT(a) FROM WorkAssignment a
        WHERE (:projectId IS NULL OR a.project.id = :projectId)
        GROUP BY a.status
    """)
    List<Object[]> countGroupedByStatus(@Param("projectId") String projectId);
}
