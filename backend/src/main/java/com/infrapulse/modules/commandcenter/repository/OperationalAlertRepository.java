package com.infrapulse.modules.commandcenter.repository;

import com.infrapulse.modules.commandcenter.entity.OperationalAlert;
import com.infrapulse.modules.commandcenter.enums.AlertCategory;
import com.infrapulse.modules.commandcenter.enums.AlertSeverity;
import com.infrapulse.modules.commandcenter.enums.AlertStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OperationalAlertRepository extends JpaRepository<OperationalAlert, String>, JpaSpecificationExecutor<OperationalAlert> {
    Optional<OperationalAlert> findByAlertCode(String alertCode);
    List<OperationalAlert> findByStatusOrderByCreatedAtDesc(AlertStatus status);
    long countByStatus(AlertStatus status);
    long countBySeverityAndStatus(AlertSeverity severity, AlertStatus status);
    long countByAlertCategoryAndStatus(AlertCategory category, AlertStatus status);
}
