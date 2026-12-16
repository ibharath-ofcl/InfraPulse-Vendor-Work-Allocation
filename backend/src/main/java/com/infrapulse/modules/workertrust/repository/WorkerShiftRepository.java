package com.infrapulse.modules.workertrust.repository;

import com.infrapulse.modules.workertrust.entity.WorkerShift;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkerShiftRepository extends JpaRepository<WorkerShift, String> {

    Optional<WorkerShift> findByShiftCode(String shiftCode);

    List<WorkerShift> findByProjectIdAndWorkZoneIdOrderByShiftDateDescStartTimeDesc(String projectId, String workZoneId);

    List<WorkerShift> findByProjectIdAndShiftStatusOrderByShiftDateDescStartTimeDesc(String projectId, String shiftStatus);

    List<WorkerShift> findByVendorIdAndShiftStatusOrderByShiftDateDescStartTimeDesc(String vendorId, String shiftStatus);

    List<WorkerShift> findAllByOrderByShiftDateDescStartTimeDesc();

    @Query(value = "SELECT nextval('worker_shift_seq')", nativeQuery = true)
    Long getNextShiftSequence();
}
