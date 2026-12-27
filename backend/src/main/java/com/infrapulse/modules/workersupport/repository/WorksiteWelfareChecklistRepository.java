package com.infrapulse.modules.workersupport.repository;

import com.infrapulse.modules.workersupport.entity.WorksiteWelfareChecklist;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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

    List<WorksiteWelfareChecklist> findByProjectIdOrderByAssessedAtDesc(String projectId);

    List<WorksiteWelfareChecklist> findByWorkZoneIdOrderByAssessedAtDesc(String workZoneId);

    Page<WorksiteWelfareChecklist> findByVendorIdOrderByAssessedAtDesc(String vendorId, Pageable pageable);
}
