package com.infrapulse.modules.commandcenter.repository;

import com.infrapulse.modules.commandcenter.entity.AlertAcknowledgement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AlertAcknowledgementRepository extends JpaRepository<AlertAcknowledgement, String> {
    List<AlertAcknowledgement> findByAlertIdOrderByCreatedAtAsc(String alertId);
}
