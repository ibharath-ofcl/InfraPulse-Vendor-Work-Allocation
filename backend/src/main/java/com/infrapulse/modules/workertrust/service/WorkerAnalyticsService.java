package com.infrapulse.modules.workertrust.service;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.finance.entity.VendorPaymentRequest;
import com.infrapulse.modules.finance.repository.VendorPaymentRequestRepository;
import com.infrapulse.modules.workertrust.dto.FinanceWorkforceRecordDto;
import com.infrapulse.modules.workertrust.dto.WorkforceAnalyticsResponse;
import com.infrapulse.modules.workertrust.dto.WorkforceAnalyticsResponse.DailyAttendanceMetric;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.entity.WorkerSiteAccess;
import com.infrapulse.modules.workertrust.entity.WorkerVendorAssociation;
import com.infrapulse.modules.workertrust.enums.*;
import com.infrapulse.modules.workertrust.repository.*;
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

    @Transactional(readOnly = true)
    public WorkforceAnalyticsResponse getAnalytics(String projectId, String vendorId, User currentUser) {
        List<Worker> allWorkers = workerRepository.findAll();

        long totalRegistered = allWorkers.size();
        long approved = allWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.APPROVED).count();
        long pending = allWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.PENDING_REVIEW).count();
        long underVerif = allWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.UNDER_VERIFICATION).count();
        long rejected = allWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.REJECTED).count();
        long suspended = allWorkers.stream().filter(w -> w.getCurrentStatus() == WorkerStatus.SUSPENDED).count();
        long activeOnSite = siteAccessRepository.countCurrentlyOnSite();
        long activeAssignments = assignmentRepository.countByAssignmentStatus(AssignmentStatus.ACTIVE);

        LocalDate today = LocalDate.now();
        long expiredCerts = certificationRepository.countExpiredCertifications(today);
        long expiring30Days = certificationRepository.countExpiringWithinDays(today, today.plusDays(30));
        long totalCerts = certificationRepository.count();
        long verifiedCerts = certificationRepository.countByVerificationStatus(CertificationStatus.VERIFIED);

        double complianceRate = totalCerts > 0
            ? Math.round(((double) (verifiedCerts - expiredCerts) / (double) totalCerts) * 1000.0) / 10.0
            : 100.0;
        if (complianceRate < 0.0) complianceRate = 0.0;

        long openIncidents = incidentRepository.countByIncidentStatus(IncidentStatus.REPORTED) +
                             incidentRepository.countByIncidentStatus(IncidentStatus.UNDER_INVESTIGATION) +
                             incidentRepository.countByIncidentStatus(IncidentStatus.ACTION_REQUIRED);
        long totalIncidents = incidentRepository.count();

        Map<String, Long> byStatus = allWorkers.stream()
            .collect(Collectors.groupingBy(w -> w.getCurrentStatus().name(), Collectors.counting()));

        List<WorkerVendorAssociation> associations = associationRepository.findAll();
        Map<String, Long> byVendor = associations.stream()
            .collect(Collectors.groupingBy(a -> a.getVendor().getCompanyName(), Collectors.counting()));

        List<WorkerProjectAssignment> assignments = assignmentRepository.findAll();
        Map<String, Long> byProject = assignments.stream()
            .filter(a -> a.getAssignmentStatus() == AssignmentStatus.ACTIVE)
            .collect(Collectors.groupingBy(a -> a.getProject().getProjectName(), Collectors.counting()));

        List<DailyAttendanceMetric> trend = new ArrayList<>();
        List<WorkerSiteAccess> allSiteAccess = siteAccessRepository.findAll();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            long count = allSiteAccess.stream().filter(sa -> {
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
     * Least-privilege workforce commercial view for Finance / Admin:
     * exposes Worker ID, vendor association, project assignment, verified attendance sessions, and payment status
     * without personal phone/email/identity documents or unrelated security records.
     */
    @Transactional(readOnly = true)
    public List<FinanceWorkforceRecordDto> getFinanceWorkforceRecords(String vendorId, String projectId) {
        List<WorkerProjectAssignment> assignments = assignmentRepository.findAll();
        Map<String, List<VendorPaymentRequest>> paymentsByVendor = new HashMap<>();
        if (paymentRequestRepository != null) {
            for (VendorPaymentRequest pr : paymentRequestRepository.findAll()) {
                paymentsByVendor.computeIfAbsent(pr.getVendor().getId(), k -> new ArrayList<>()).add(pr);
            }
        }

        List<FinanceWorkforceRecordDto> records = new ArrayList<>();
        for (WorkerProjectAssignment a : assignments) {
            if (vendorId != null && !vendorId.isBlank() && !a.getVendor().getId().equals(vendorId)) continue;
            if (projectId != null && !projectId.isBlank() && !a.getProject().getId().equals(projectId)) continue;

            Worker w = a.getWorker();
            long attendanceSessions = siteAccessRepository.findByWorkerIdOrderByEntryTimeDesc(w.getId()).stream()
                .filter(sa -> sa.getAccessStatus() == SiteAccessStatus.ALLOW_ENTRY &&
                              sa.getProject() != null &&
                              sa.getProject().getId().equals(a.getProject().getId()))
                .count();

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
}
