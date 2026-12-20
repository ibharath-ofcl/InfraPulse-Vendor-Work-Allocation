package com.infrapulse.modules.smartbid.repository;

import com.infrapulse.modules.smartbid.entity.VendorEquipmentAsset;
import com.infrapulse.modules.smartbid.enums.EquipmentAvailabilityStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VendorEquipmentAssetRepository extends JpaRepository<VendorEquipmentAsset, String> {
    List<VendorEquipmentAsset> findByVendorId(String vendorId);
    List<VendorEquipmentAsset> findByVendorIdAndAvailabilityStatus(String vendorId, EquipmentAvailabilityStatus status);
    Optional<VendorEquipmentAsset> findByEquipmentCode(String equipmentCode);
    List<VendorEquipmentAsset> findByCurrentProjectId(String projectId);
    List<VendorEquipmentAsset> findByDemoTrue();
}
