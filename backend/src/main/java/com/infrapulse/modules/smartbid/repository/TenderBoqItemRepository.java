package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.TenderBoqItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderBoqItemRepository extends JpaRepository<TenderBoqItem, String> {
    List<TenderBoqItem> findByTenderIdOrderBySortOrderAscItemNumberAsc(String tenderId);
    void deleteByTenderId(String tenderId);
}
