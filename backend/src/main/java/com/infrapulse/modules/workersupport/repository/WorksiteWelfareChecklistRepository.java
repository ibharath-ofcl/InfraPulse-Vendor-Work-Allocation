package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorksiteWelfareChecklist;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorksiteWelfareChecklistRepository extends JpaRepository<WorksiteWelfareChecklist, String> {

    Optional<WorksiteWelfareChecklist> findByChecklistCode(String checklistCode);

    @Query(value = "SELECT nextval('checklist_seq')", nativeQuery = true)
    Long getNextChecklistSequence();

    @EntityGraph(attributePaths = {"project", "workZone", "vendor", "assessedBy"})
    List<WorksiteWelfareChecklist> findByProjectIdOrderByAssessedAtDesc(String projectId);

    @EntityGraph(attributePaths = {"project", "workZone", "vendor", "assessedBy"})
    List<WorksiteWelfareChecklist> findByWorkZoneIdOrderByAssessedAtDesc(String workZoneId);

    @EntityGraph(attributePaths = {"project", "workZone", "vendor", "assessedBy"})
    Page<WorksiteWelfareChecklist> findByVendorIdOrderByAssessedAtDesc(String vendorId, Pageable pageable);

    @EntityGraph(attributePaths = {"project", "workZone", "vendor", "assessedBy"})
    Page<WorksiteWelfareChecklist> findAllByOrderByAssessedAtDesc(Pageable pageable);
}
