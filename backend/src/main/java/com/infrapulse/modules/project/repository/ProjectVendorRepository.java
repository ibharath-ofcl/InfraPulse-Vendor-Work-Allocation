package com.infrapulse.modules.project.repository;

import com.infrapulse.modules.project.entity.ProjectVendor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ProjectVendorRepository extends JpaRepository<ProjectVendor, String> {

    List<ProjectVendor> findByProjectId(String projectId);

    List<ProjectVendor> findByProjectIdAndAssociationStatus(String projectId, String associationStatus);

    List<ProjectVendor> findByVendorId(String vendorId);

    List<ProjectVendor> findByVendorIdAndAssociationStatus(String vendorId, String associationStatus);

    Optional<ProjectVendor> findByProjectIdAndVendorIdAndAssociationStatus(String projectId, String vendorId, String associationStatus);

    Optional<ProjectVendor> findFirstByProjectIdAndVendorIdOrderByAssociatedAtDesc(String projectId, String vendorId);

    boolean existsByProjectIdAndVendorIdAndAssociationStatus(String projectId, String vendorId, String associationStatus);

    @Query("""
        SELECT COUNT(pv) > 0 FROM ProjectVendor pv
        WHERE pv.project.id = :projectId AND pv.vendor.id = :vendorId AND pv.associationStatus = 'ACTIVE'
    """)
    boolean hasActiveAssociation(@Param("projectId") String projectId, @Param("vendorId") String vendorId);

    @Query("""
        SELECT COUNT(pv) > 0 FROM ProjectVendor pv
        WHERE pv.vendor.id = :vendorId
          AND pv.associationStatus = 'ACTIVE'
          AND (
            pv.project.projectManager.id = :managerId
            OR EXISTS (
                SELECT 1 FROM ProjectManagerAssignment pma
                WHERE pma.project.id = pv.project.id
                  AND pma.manager.id = :managerId
                  AND pma.active = true
            )
          )
    """)
    boolean isVendorAssociatedWithManagerProjects(@Param("vendorId") String vendorId, @Param("managerId") String managerId);

    @Query("""
        SELECT pv.project.id, COUNT(pv) FROM ProjectVendor pv
        WHERE pv.project.id IN :projectIds AND pv.associationStatus = 'ACTIVE'
        GROUP BY pv.project.id
    """)
    List<Object[]> countActiveVendorsByProjectIds(@Param("projectIds") Collection<String> projectIds);

    @Query("""
        SELECT pv.vendor.id, COUNT(pv) FROM ProjectVendor pv
        WHERE pv.vendor.id IN :vendorIds AND pv.associationStatus = 'ACTIVE'
        GROUP BY pv.vendor.id
    """)
    List<Object[]> countActiveProjectsByVendorIds(@Param("vendorIds") Collection<String> vendorIds);
}
