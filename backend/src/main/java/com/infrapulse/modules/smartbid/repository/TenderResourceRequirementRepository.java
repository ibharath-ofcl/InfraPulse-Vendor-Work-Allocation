package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderResourceRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderResourceRequirementRepository extends JpaRepository<TenderResourceRequirement, String> {
    List<TenderResourceRequirement> findByTenderId(String tenderId);
    void deleteByTenderId(String tenderId);
}
