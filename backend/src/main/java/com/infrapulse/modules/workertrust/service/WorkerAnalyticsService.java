package com.infrapulse.modules.workertrust.service;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.finance.entity.VendorPaymentRequest;
import com.infrapulse.modules.finance.repository.VendorPaymentRequestRepository;
import com.infrapulse.modules.vendor.entity.Vendor;
import com.infrapulse.modules.workertrust.dto.FinanceWorkforceRecordDto;
import com.infrapulse.modules.workertrust.dto.WorkforceAnalyticsResponse;
import com.infrapulse.modules.workertrust.dto.WorkforceAnalyticsResponse.DailyAttendanceMetric;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerCertification;
import com.infrapulse.modules.workertrust.entity.WorkerIncident;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.entity.WorkerSiteAccess;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
import com.infrapulse.security.TenantAccessGuard;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkerAnalyticsService {

    private final WorkerRepository workerRepository;
    private final WorkerVendorAssociationRepository associationRepository;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerCertificationRepository certificationRepository;
    private final WorkerSiteAccessRepository siteAccessRepository;
    private final WorkerIncidentRepository incidentRepository;

    private VendorPaymentRequestRepository paymentRequestRepository;
    private TenantAccessGuard tenantAccessGuard;

    public WorkerAnalyticsService(
        WorkerRepository workerRepository,
        WorkerVendorAssociationRepository associationRepository,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerCertificationRepository certificationRepository,
        WorkerSiteAccessRepository siteAccessRepository,
        WorkerIncidentRepository incidentRepository
    ) {
        this.workerRepository = workerRepository;
        this.associationRepository = associationRepository;
        this.assignmentRepository = assignmentRepository;
        this.certificationRepository = certificationRepository;
        this.siteAccessRepository = siteAccessRepository;
        this.incidentRepository = incidentRepository;
    }

    @Autowired(required = false)
    public void setPaymentRequestRepository(VendorPaymentRequestRepository paymentRequestRepository) {
        this.paymentRequestRepository = paymentRequestRepository;
    }

    @Autowired(required = false)
    public void setTenantAccessGuard(TenantAccessGuard tenantAccessGuard) {
        this.tenantAccessGuard = tenantAccessGuard;
    }

    @Transactional(readOnly = true)
    public WorkforceAnalyticsResponse getAnalytics(String projectId, String vendorId, User currentUser) {
        String effectiveVendorId = (vendorId != null && !vendorId.isBlank()) ? vendorId : null;
        if (currentUser != null && currentUser.getRole() == UserRole.VENDOR) {
            if (effectiveVendorId != null && tenantAccessGuard != null) {
                tenantAccessGuard.assertVendorOwnsVendorId(effectiveVendorId, currentUser);
            }
            if (projectId != null && !projectId.isBlank() && tenantAccessGuard != null) {
                tenantAccessGuard.assertCanAccessProjectId(projectId, currentUser, false, false);
            }
            Optional<Vendor> callerVendor = tenantAccessGuard != null
                ? tenantAccessGuard.findVendorOptional(currentUser)
                : Optional.empty();
            if (callerVendor.isEmpty()) {
                return emptyAnalyticsResponse();
            }
            effectiveVendorId = callerVendor.get().getId();
        } else if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            if (projectId != null && !projectId.isBlank()) {
                tenantAccessGuard.assertCanAccessProjectId(projectId, currentUser, false, false);
            }
            if (effectiveVendorId != null) {
                tenantAccessGuard.assertCanAccessVendor(effectiveVendorId, currentUser);
            }
        }

        Set<String> allowedProjectIds = null;
        if (projectId != null && !projectId.isBlank()) {
            allowedProjectIds = Set.of(projectId);
        } else if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            allowedProjectIds = tenantAccessGuard.resolveManagedProjectIds(currentUser);
            if (allowedProjectIds.isEmpty()) {
                return emptyAnalyticsResponse();
            }
        }

        final String finalVendorId = effectiveVendorId;
        final Set<String> finalProjectIds = allowedProjectIds;
        boolean unscoped = finalVendorId == null && finalProjectIds == null;

        List<WorkerVendorAssociation> associations = finalVendorId != null
            ? associationRepository.findByVendorId(finalVendorId)
            : associationRepository.findAll();

        List<WorkerProjectAssignment> allAssignments = assignmentRepository.findAll().stream()
            .filter(a -> finalProjectIds == null || (a.getProject() != null && finalProjectIds.contains(a.getProject().getId())))
            .filter(a -> finalVendorId == null || (a.getVendor() != null && finalVendorId.equals(a.getVendor().getId())))
            .toList();

        List<Worker> scopedWorkers;
        Set<String> scopedWorkerIds;
        if (unscoped) {
            scopedWorkers = workerRepository.findAll();
            scopedWorkerIds = scopedWorkers.stream().map(Worker::getId).collect(Collectors.toSet());
        } else {
            Set<String> ids = new HashSet<>();
            if (finalProjectIds != null) {
                allAssignments.forEach(a -> {
                    if (a.getWorker() != null) ids.add(a.getWorker().getId());
                });
            }
            if (finalVendorId != null && finalProjectIds == null) {
                associations.stream()
                    .filter(a -> "ACTIVE".equalsIgnoreCase(a.getAssociationStatus()) && a.getWorker() != null)
                    .forEach(a -> ids.add(a.getWorker().getId()));
                allAssignments.forEach(a -> {
                    if (a.getWorker() != null) ids.add(a.getWorker().getId());
                });
            }
            scopedWorkerIds = ids;
            scopedWorkers = ids.isEmpty() ? List.of() : workerRepository.findAllById(ids);
        }

        long totalRegistered = scopedWorkers.size();
        long approved = scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.APPROVED).count();
        long pending = scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.PENDING_REVIEW).count();
        long underVerif = scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.UNDER_VERIFICATION).count();
        long rejected = scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.REJECTED).count();
        long suspended = scopedWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.SUSPENDED).count();
        long activeAssignments = unscoped
            ? assignmentRepository.countByAssignmentStatus(AssignmentStatus.ACTIVE)
            : allAssignments.stream().filter(a -> a.getAssignmentStatus() == AssignmentStatus.ACTIVE).count();

        LocalDate today = LocalDate.now();
        long expiredCerts;
        long expiring30Days;
        long totalCerts;
        long verifiedCerts;
        if (unscoped) {
            expiredCerts = certificationRepository.countExpiredCertifications(today);
            expiring30Days = certificationRepository.countExpiringWithinDays(today, today.plusDays(30));
            totalCerts = certificationRepository.count();
            verifiedCerts = certificationRepository.countByVerificationStatus(CertificationStatus.VERIFIED);
        } else {
            List<WorkerCertification> certs = scopedWorkerIds.isEmpty() ? List.of() :
                certificationRepository.findAll().stream()
                    .filter(c -> c.getWorker() != null && scopedWorkerIds.contains(c.getWorker().getId()))
                    .toList();
            totalCerts = certs.size();
            verifiedCerts = certs.stream().filter(c -> c.getVerificationStatus() == CertificationStatus.VERIFIED).count();
            expiredCerts = certs.stream().filter(c -> c.getExpiryDate() != null && c.getExpiryDate().isBefore(today)).count();
            LocalDate cutoff30 = today.plusDays(30);
            expiring30Days = certs.stream().filter(c -> c.getExpiryDate() != null && !c.getExpiryDate().isBefore(today) && !c.getExpiryDate().isAfter(cutoff30)).count();
        }

        double complianceRate = totalCerts > 0
            ? Math.round(((double) (verifiedCerts - expiredCerts) / (double) totalCerts) * 1000.0) / 10.0
            : 100.0;
        if (complianceRate < 0.0) complianceRate = 0.0;

        long openIncidents;
        long totalIncidents;
        if (unscoped) {
            openIncidents = incidentRepository.countByIncidentStatus(IncidentStatus.REPORTED)
                + incidentRepository.countByIncidentStatus(IncidentStatus.UNDER_INVESTIGATION)
                + incidentRepository.countByIncidentStatus(IncidentStatus.ACTION_REQUIRED);
            totalIncidents = incidentRepository.count();
        } else {
            List<WorkerIncident> incidents = incidentRepository.findAll().stream()
                .filter(inc -> finalProjectIds == null || (inc.getProject() != null && finalProjectIds.contains(inc.getProject().getId())))
                .filter(inc -> finalVendorId == null
                    || (inc.getWorker() != null && scopedWorkerIds.contains(inc.getWorker().getId()))
                    || (currentUser != null && currentUser.getRole() == UserRole.VENDOR
                        && inc.getReportedBy() != null && inc.getReportedBy().getId().equals(currentUser.getId())))
                .toList();
            totalIncidents = incidents.size();
            openIncidents = incidents.stream()
                .filter(inc -> inc.getIncidentStatus() == IncidentStatus.REPORTED
                    || inc.getIncidentStatus() == IncidentStatus.UNDER_INVESTIGATION
                    || inc.getIncidentStatus() == IncidentStatus.ACTION_REQUIRED)
                .count();
        }

        Map<String, Long> byStatus = scopedWorkers.stream()
            .collect(Collectors.groupingBy(w -> w.getCurrentStatus().name(), Collectors.counting()));

        Map<String, Long> byVendor = associations.stream()
            .filter(a -> unscoped || (a.getWorker() != null && scopedWorkerIds.contains(a.getWorker().getId())))
            .collect(Collectors.groupingBy(a -> a.getVendor().getCompanyName(), Collectors.counting()));

        Map<String, Long> byProject = allAssignments.stream()
            .filter(a -> a.getAssignmentStatus() == AssignmentStatus.ACTIVE)
            .collect(Collectors.groupingBy(a -> a.getProject().getProjectName(), Collectors.counting()));

        List<WorkerSiteAccess> scopedAccess = siteAccessRepository.findAll().stream()
            .filter(sa -> finalProjectIds == null || (sa.getProject() != null && finalProjectIds.contains(sa.getProject().getId())))
            .filter(sa -> finalVendorId == null || (sa.getWorker() != null && scopedWorkerIds.contains(sa.getWorker().getId())))
            .toList();
        long activeOnSite = unscoped
            ? siteAccessRepository.countCurrentlyOnSite()
            : scopedAccess.stream().filter(sa -> sa.getAccessStatus() == SiteAccessStatus.ALLOW_ENTRY && sa.getExitTime() == null).count();

        List<DailyAttendanceMetric> trend = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            long count = scopedAccess.stream().filter(sa -> {
                if (sa.getAccessStatus() != SiteAccessStatus.ALLOW_ENTRY) return false;
                LocalDate saDate = sa.getEntryTime().atZone(ZoneOffset.UTC).toLocalDate();
                return saDate.equals(d);
            }).count();
            trend.add(new DailyAttendanceMetric(d.toString(), count));
        }

        return new WorkforceAnalyticsResponse(
            totalRegistered,
            approved,
            pending,
            underVerif,
            rejected,
            suspended,
            activeOnSite,
            activeAssignments,
            complianceRate,
            expiredCerts,
            expiring30Days,
            openIncidents,
            totalIncidents,
            byStatus,
            byVendor,
            byProject,
            trend
        );
    }

    /**
     * Least-privilege workforce commercial view for Finance / Admin / PM:
     * exposes Worker ID, vendor association, project assignment, verified attendance sessions, and payment status
     * without personal phone/email/identity documents or unrelated security records.
     */
    @Transactional(readOnly = true)
    public List<FinanceWorkforceRecordDto> getFinanceWorkforceRecords(String vendorId, String projectId) {
        return getFinanceWorkforceRecords(vendorId, projectId, null);
    }

    @Transactional(readOnly = true)
    public List<FinanceWorkforceRecordDto> getFinanceWorkforceRecords(String vendorId, String projectId, User currentUser) {
        Set<String> managedProjectIds = null;
        if (currentUser != null && currentUser.getRole() == UserRole.PROJECT_MANAGER && tenantAccessGuard != null) {
            if (projectId != null && !projectId.isBlank()) {
                tenantAccessGuard.assertCanAccessProjectId(projectId, currentUser, false, false);
            }
            if (vendorId != null && !vendorId.isBlank()) {
                tenantAccessGuard.assertCanAccessVendor(vendorId, currentUser);
            }
            managedProjectIds = tenantAccessGuard.resolveManagedProjectIds(currentUser);
            if (managedProjectIds.isEmpty()) {
                return List.of();
            }
        }

        List<WorkerProjectAssignment> assignments = assignmentRepository.findAll();
        Map<String, List<VendorPaymentRequest>> paymentsByVendor = new HashMap<>();
        if (paymentRequestRepository != null) {
            for (VendorPaymentRequest pr : paymentRequestRepository.findAll()) {
                paymentsByVendor.computeIfAbsent(pr.getVendor().getId(), k -> new ArrayList<>()).add(pr);
            }
        }

        Map<String, Long> attendanceCountByWorkerProject = new HashMap<>();
        for (Object[] row : siteAccessRepository.countAllowEntryByWorkerAndProject()) {
            String workerKey = (String) row[0];
            String projectKey = (String) row[1];
            long cnt = ((Number) row[2]).longValue();
            if (workerKey != null && projectKey != null) {
                attendanceCountByWorkerProject.put(workerKey + "|" + projectKey, cnt);
            }
        }

        List<FinanceWorkforceRecordDto> records = new ArrayList<>();
        for (WorkerProjectAssignment a : assignments) {
            if (vendorId != null && !vendorId.isBlank() && !a.getVendor().getId().equals(vendorId)) continue;
            if (projectId != null && !projectId.isBlank() && !a.getProject().getId().equals(projectId)) continue;
            if (managedProjectIds != null && (a.getProject() == null || !managedProjectIds.contains(a.getProject().getId()))) continue;

            Worker w = a.getWorker();
            long attendanceSessions = a.getProject() != null
                ? attendanceCountByWorkerProject.getOrDefault(w.getId() + "|" + a.getProject().getId(), 0L)
                : 0L;

            List<VendorPaymentRequest> vendorPayments = paymentsByVendor.getOrDefault(a.getVendor().getId(), List.of());
            Optional<VendorPaymentRequest> matchingPayment = vendorPayments.stream()
                .filter(p -> p.getProject() != null && p.getProject().getId().equals(a.getProject().getId()))
                .max(Comparator.comparing(VendorPaymentRequest::getInvoiceDate));

            records.add(new FinanceWorkforceRecordDto(
                w.getId(),
                w.getWorkerCode(),
                w.getFullName(),
                w.getJobRole(),
                w.getCurrentStatus(),
                a.getVendor().getId(),
                a.getVendor().getVendorCode(),
                a.getVendor().getCompanyName(),
                a.getProject().getId(),
                a.getProject().getProjectCode(),
                a.getProject().getProjectName(),
                a.getWorkZone().getZoneName(),
                a.getAssignmentStatus(),
                a.getStartDate(),
                a.getEndDate(),
                attendanceSessions,
                matchingPayment.map(VendorPaymentRequest::getPaymentRequestCode).orElse("PENDING_SUBMISSION"),
                matchingPayment.map(p -> p.getStatus().name()).orElse("NO_PAYMENT_REQUEST")
            ));
        }

        return records;
    }

    private WorkforceAnalyticsResponse emptyAnalyticsResponse() {
        LocalDate today = LocalDate.now();
        List<DailyAttendanceMetric> trend = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            trend.add(new DailyAttendanceMetric(today.minusDays(i).toString(), 0L));
        }
        return new WorkforceAnalyticsResponse(
            0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L,
            100.0, 0L, 0L, 0L, 0L,
            Map.of(), Map.of(), Map.of(), trend
        );
    }
}
