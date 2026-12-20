package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderAddendum;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderAddendumRepository extends JpaRepository<TenderAddendum, String> {
    List<TenderAddendum> findByTenderIdOrderByVersionDesc(String tenderId);
}
