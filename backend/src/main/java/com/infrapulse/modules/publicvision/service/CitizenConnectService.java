package com.infrapulse.modules.publicvision.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.ApiException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.publicvision.dto.CitizenConnectDtos.*;
import com.infrapulse.modules.publicvision.entity.CitizenReport;
import com.infrapulse.modules.publicvision.entity.PublicProjectProfile;
import com.infrapulse.modules.publicvision.enums.CitizenReportCategory;
import com.infrapulse.modules.publicvision.enums.CitizenReportPriority;
import com.infrapulse.modules.publicvision.enums.CitizenReportStatus;
import com.infrapulse.modules.publicvision.enums.PublicPublicationStatus;
import com.infrapulse.modules.publicvision.repository.CitizenReportRepository;
import com.infrapulse.modules.publicvision.repository.PublicProjectProfileRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;

@Service
public class CitizenConnectService {

    private final CitizenReportRepository reportRepository;
    private final PublicProjectProfileRepository profileRepository;
    private final WorkZoneRepository workZoneRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public CitizenConnectService(
        CitizenReportRepository reportRepository,
        PublicProjectProfileRepository profileRepository,
        WorkZoneRepository workZoneRepository,
        UserRepository userRepository,
        AuditService auditService
    ) {
        this.reportRepository = reportRepository;
        this.profileRepository = profileRepository;
        this.workZoneRepository = workZoneRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    @Transactional
    public PublicCitizenReportResponse submitPublicReport(SubmitCitizenReportRequest request) {
        PublicProjectProfile profile = null;
        Project project = null;
        if (request.publicProjectId() != null && !request.publicProjectId().isBlank()) {
            profile = profileRepository.findByPublicCode(request.publicProjectId().trim())
                .or(() -> profileRepository.findById(request.publicProjectId().trim()))
                .filter(p -> p.getPublicationStatus() == PublicPublicationStatus.PUBLISHED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Published public project not found: " + request.publicProjectId()));
            project = profile.getProject();
        }

        WorkZone workZone = null;
        if (request.workZoneId() != null && !request.workZoneId().isBlank()) {
            workZone = workZoneRepository.findById(request.workZoneId().trim()).orElse(null);
            if (workZone != null && project != null && !workZone.getProject().getId().equals(project.getId())) {
                workZone = null;
            }
        }

        Long seq = reportRepository.getNextReportSequence();
        String code = String.format("CIT-%d-%06d", Year.now().getValue(), seq);

        CitizenReport report = new CitizenReport();
        report.setReportCode(code);
        report.setPublicProfile(profile);
        report.setProject(project);
        report.setWorkZone(workZone);
        report.setCategory(request.category());
        report.setTitle(request.title().trim());
        report.setDescription(request.description().trim());
        report.setLocality(cleanOptional(request.locality()));
        report.setPinCode(cleanOptional(request.pinCode()));
        report.setLatitude(request.latitude());
        report.setLongitude(request.longitude());
        report.setReporterName(cleanOptional(request.reporterName()));
        report.setReporterContact(cleanOptional(request.reporterContact()));
        report.setPriority(request.priority() != null ? request.priority() : CitizenReportPriority.MEDIUM);
        report.setStatus(CitizenReportStatus.SUBMITTED);

        CitizenReport saved = reportRepository.save(report);
        auditService.recordEvent(
            null,
            "CITIZEN_REPORT_SUBMITTED",
            "CITIZEN_REPORT",
            saved.getId(),
            "Submitted public civic report " + saved.getReportCode() + " [" + saved.getCategory() + "]",
            saved.getTitle()
        );
        return toPublicResponse(saved);
    }

    @Transactional(readOnly = true)
    public Page<PublicCitizenReportResponse> listPublicReports(
        String publicProjectId,
        CitizenReportStatus status,
        CitizenReportCategory category,
        String pinCode,
        Pageable pageable
    ) {
        Specification<CitizenReport> spec = buildSpec(publicProjectId, null, status, category, pinCode);
        return reportRepository.findAll(spec, pageable).map(this::toPublicResponse);
    }

    @Transactional(readOnly = true)
    public PublicCitizenReportResponse getPublicReportByCode(String reportCode) {
        CitizenReport report = reportRepository.findByReportCode(reportCode.trim().toUpperCase())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Citizen report not found: " + reportCode));
        return toPublicResponse(report);
    }

    @Transactional(readOnly = true)
    public Page<CitizenReportAdminResponse> listInternalReports(
        String publicProjectId,
        String projectId,
        CitizenReportStatus status,
        CitizenReportCategory category,
        String pinCode,
        Pageable pageable
    ) {
        Specification<CitizenReport> spec = buildSpec(publicProjectId, projectId, status, category, pinCode);
        return reportRepository.findAll(spec, pageable).map(this::toAdminResponse);
    }

    @Transactional
    public CitizenReportAdminResponse updateReportStatus(
        String reportId,
        UpdateCitizenReportStatusRequest request,
        User actor
    ) {
        CitizenReport report = reportRepository.findById(reportId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Citizen report not found: " + reportId));

        report.setStatus(request.status());
        if (request.priority() != null) {
            report.setPriority(request.priority());
        }
        if (request.resolutionNotes() != null) {
            report.setResolutionNotes(request.resolutionNotes().trim());
        }
        if (request.assignedToUserId() != null && !request.assignedToUserId().isBlank()) {
            User assignee = userRepository.findById(request.assignedToUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Assignee user not found"));
            report.setAssignedTo(assignee);
        }
        if (request.status() == CitizenReportStatus.RESOLVED || request.status() == CitizenReportStatus.CLOSED) {
            if (report.getResolvedAt() == null) {
                report.setResolvedAt(Instant.now());
            }
        } else {
            report.setResolvedAt(null);
        }

        CitizenReport saved = reportRepository.save(report);
        auditService.logEvent(
            actor,
            "CITIZEN_REPORT_STATUS_UPDATED",
            "CITIZEN_REPORT",
            saved.getId(),
            "Updated citizen report " + saved.getReportCode() + " to " + saved.getStatus(),
            saved.getResolutionNotes()
        );
        return toAdminResponse(saved);
    }

    private Specification<CitizenReport> buildSpec(
        String publicProjectId,
        String projectId,
        CitizenReportStatus status,
        CitizenReportCategory category,
        String pinCode
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (publicProjectId != null && !publicProjectId.isBlank()) {
                predicates.add(cb.or(
                    cb.equal(root.get("publicProfile").get("publicCode"), publicProjectId.trim()),
                    cb.equal(root.get("publicProfile").get("id"), publicProjectId.trim())
                ));
            }
            if (projectId != null && !projectId.isBlank()) {
                predicates.add(cb.equal(root.get("project").get("id"), projectId.trim()));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (category != null) {
                predicates.add(cb.equal(root.get("category"), category));
            }
            if (pinCode != null && !pinCode.isBlank()) {
                predicates.add(cb.equal(root.get("pinCode"), pinCode.trim()));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private PublicCitizenReportResponse toPublicResponse(CitizenReport r) {
        return new PublicCitizenReportResponse(
            r.getId(),
            r.getReportCode(),
            r.getPublicProfile() != null ? r.getPublicProfile().getPublicCode() : null,
            r.getPublicProfile() != null ? r.getPublicProfile().getPublicTitle() : (r.getProject() != null ? r.getProject().getProjectName() : null),
            r.getCategory(),
            r.getTitle(),
            r.getDescription(),
            r.getLocality(),
            r.getPinCode(),
            r.getLatitude(),
            r.getLongitude(),
            anonymizeReporter(r.getReporterName()),
            r.getStatus(),
            r.getPriority(),
            r.getResolutionNotes(),
            r.getResolvedAt(),
            r.getCreatedAt(),
            r.getUpdatedAt()
        );
    }

    private CitizenReportAdminResponse toAdminResponse(CitizenReport r) {
        return new CitizenReportAdminResponse(
            r.getId(),
            r.getReportCode(),
            r.getPublicProfile() != null ? r.getPublicProfile().getPublicCode() : null,
            r.getProject() != null ? r.getProject().getId() : null,
            r.getProject() != null ? r.getProject().getProjectName() : null,
            r.getWorkZone() != null ? r.getWorkZone().getId() : null,
            r.getCategory(),
            r.getTitle(),
            r.getDescription(),
            r.getLocality(),
            r.getPinCode(),
            r.getLatitude(),
            r.getLongitude(),
            r.getReporterName(),
            maskContact(r.getReporterContact()),
            r.getStatus(),
            r.getPriority(),
            r.getResolutionNotes(),
            r.getAssignedTo() != null ? r.getAssignedTo().getId() : null,
            r.getAssignedTo() != null ? r.getAssignedTo().getFullName() : null,
            r.getResolvedAt(),
            r.getCreatedAt(),
            r.getUpdatedAt()
        );
    }

    private String cleanOptional(String val) {
        return (val != null && !val.isBlank()) ? val.trim() : null;
    }

    private String anonymizeReporter(String name) {
        if (name == null || name.isBlank()) return "Resident";
        String trimmed = name.trim();
        int spaceIdx = trimmed.indexOf(' ');
        if (spaceIdx > 0 && spaceIdx + 1 < trimmed.length()) {
            return trimmed.substring(0, spaceIdx) + " " + trimmed.charAt(spaceIdx + 1) + ".";
        }
        return trimmed.length() <= 2 ? trimmed : trimmed.substring(0, 2) + "***";
    }

    private String maskContact(String contact) {
        if (contact == null || contact.isBlank()) return null;
        String trimmed = contact.trim();
        int at = trimmed.indexOf('@');
        if (at > 1) {
            return trimmed.charAt(0) + "***" + trimmed.substring(at);
        }
        if (trimmed.length() > 4) {
            return "******" + trimmed.substring(trimmed.length() - 4);
        }
        return "****";
    }
}
