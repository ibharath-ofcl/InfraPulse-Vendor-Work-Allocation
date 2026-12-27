package com.infrapulse.modules.workersupport.service;

import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.entity.EssentialFacility;
import com.infrapulse.modules.workersupport.entity.WorkerSupportProfile;
import com.infrapulse.modules.workersupport.entity.WorkerWelfareNotification;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.*;
import com.infrapulse.modules.workersupport.security.WorkerSupportAccessGuard;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.entity.WorkerProjectAssignment;
import com.infrapulse.modules.workertrust.enums.AssignmentStatus;
import com.infrapulse.modules.workertrust.repository.WorkerProjectAssignmentRepository;
import com.infrapulse.modules.workzone.entity.WorkZone;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Service
public class WorkerSupportHomeService {

    private static final double DEFAULT_NEARBY_RADIUS_KM = 10.0;
    private static final List<String> LOCATION_OPTIONS = List.of(
        "ASSIGNED_CONSTRUCTION_SITE",
        "CURRENT_LOCATION_OPT_IN",
        "MANUAL_LOCATION_SEARCH"
    );

    private final WorkerSupportAccessGuard accessGuard;
    private final WorkerSupportAuthService authService;
    private final WorkerProjectAssignmentRepository assignmentRepository;
    private final WorkerSupportProfileRepository profileRepository;
    private final EssentialFacilityRepository facilityRepository;
    private final WorkerSavedFacilityRepository savedFacilityRepository;
    private final GovernmentSchemeRepository schemeRepository;
    private final WorkerSchemeRecommendationRepository recommendationRepository;
    private final FacilityIssueReportRepository issueReportRepository;
    private final WorkerWelfareNotificationRepository notificationRepository;

    public WorkerSupportHomeService(
        WorkerSupportAccessGuard accessGuard,
        WorkerSupportAuthService authService,
        WorkerProjectAssignmentRepository assignmentRepository,
        WorkerSupportProfileRepository profileRepository,
        EssentialFacilityRepository facilityRepository,
        WorkerSavedFacilityRepository savedFacilityRepository,
        GovernmentSchemeRepository schemeRepository,
        WorkerSchemeRecommendationRepository recommendationRepository,
        FacilityIssueReportRepository issueReportRepository,
        WorkerWelfareNotificationRepository notificationRepository
    ) {
        this.accessGuard = accessGuard;
        this.authService = authService;
        this.assignmentRepository = assignmentRepository;
        this.profileRepository = profileRepository;
        this.facilityRepository = facilityRepository;
        this.savedFacilityRepository = savedFacilityRepository;
        this.schemeRepository = schemeRepository;
        this.recommendationRepository = recommendationRepository;
        this.issueReportRepository = issueReportRepository;
        this.notificationRepository = notificationRepository;
    }

    @Transactional(readOnly = true)
    public WorkerSupportHomeResponse getHome(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        return buildHomeResponse(worker);
    }

    @Transactional
    public WorkerSupportHomeResponse selectActiveSite(
        Authentication authentication,
        String requestedWorkerId,
        SelectActiveSiteRequest request
    ) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        List<WorkerProjectAssignment> activeAssignments = loadActiveAssignments(worker.getId());

        WorkerProjectAssignment matching = activeAssignments.stream()
            .filter(a -> a.getProject() != null
                && a.getWorkZone() != null
                && request.projectId().equals(a.getProject().getId())
                && request.workZoneId().equals(a.getWorkZone().getId()))
            .findFirst()
            .orElseThrow(() -> new BadRequestException("Selected project and work zone must match one of the worker's active assignments."));

        WorkerSupportProfile profile = profileRepository.findByWorkerId(worker.getId())
            .orElseGet(() -> createDefaultProfile(worker));
        profile.setPreferredProject(matching.getProject());
        profile.setPreferredWorkZone(matching.getWorkZone());
        if ((profile.getCurrentState() == null || profile.getCurrentState().isBlank())
            && matching.getWorkZone().getState() != null) {
            profile.setCurrentState(matching.getWorkZone().getState());
        }
        profileRepository.save(profile);

        return buildHomeResponse(worker);
    }

    @Transactional(readOnly = true)
    public List<WorkerWelfareNotificationDto> getNotifications(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        return notificationRepository
            .findByWorkerIdOrderByCreatedAtDesc(worker.getId(), PageRequest.of(0, 50))
            .stream()
            .map(this::toNotificationDto)
            .toList();
    }

    @Transactional
    public WorkerWelfareNotificationDto markNotificationRead(
        Authentication authentication,
        String requestedWorkerId,
        String notificationId
    ) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        WorkerWelfareNotification notification = notificationRepository.findById(notificationId)
            .orElseThrow(() -> new ResourceNotFoundException("Welfare notification not found"));

        if (notification.getWorker() == null || !notification.getWorker().getId().equals(worker.getId())) {
            throw new AccessDeniedException("Cannot modify notifications belonging to another worker.");
        }

        if (notification.getReadAt() == null) {
            notification.setReadAt(Instant.now());
            notification = notificationRepository.save(notification);
        }
        return toNotificationDto(notification);
    }

    @Transactional(readOnly = true)
    public boolean isWorkerAssignedToProject(String workerId, String projectId) {
        if (workerId == null || workerId.isBlank() || projectId == null || projectId.isBlank()) {
            return false;
        }
        return assignmentRepository.existsByWorkerIdAndProjectId(workerId, projectId);
    }

    @Transactional(readOnly = true)
    public Optional<AssignedSiteDto> resolveSelectedSite(Worker worker) {
        if (worker == null || worker.getId() == null) {
            return Optional.empty();
        }
        Optional<WorkerSupportProfile> profileOpt = profileRepository.findByWorkerId(worker.getId());
        List<WorkerProjectAssignment> activeAssignments = loadActiveAssignments(worker.getId());
        String preferredProjectId = profileOpt.map(WorkerSupportProfile::getPreferredProject).map(Project::getId).orElse(null);
        String preferredZoneId = profileOpt.map(WorkerSupportProfile::getPreferredWorkZone).map(WorkZone::getId).orElse(null);
        WorkerProjectAssignment selected = selectPreferredAssignment(activeAssignments, preferredProjectId, preferredZoneId);
        return Optional.ofNullable(selected).map(a -> toAssignedSiteDto(a, true));
    }

    private WorkerSupportHomeResponse buildHomeResponse(Worker worker) {
        WorkerIdentitySummaryDto summary = authService.toIdentitySummary(worker);
        Optional<WorkerSupportProfile> profileOpt = profileRepository.findByWorkerId(worker.getId());
        List<WorkerProjectAssignment> activeAssignments = loadActiveAssignments(worker.getId());

        String preferredProjectId = profileOpt.map(WorkerSupportProfile::getPreferredProject).map(Project::getId).orElse(null);
        String preferredZoneId = profileOpt.map(WorkerSupportProfile::getPreferredWorkZone).map(WorkZone::getId).orElse(null);

        WorkerProjectAssignment selectedAssignment = selectPreferredAssignment(activeAssignments, preferredProjectId, preferredZoneId);

        List<AssignedSiteDto> activeSites = activeAssignments.stream()
            .map(a -> toAssignedSiteDto(a, selectedAssignment != null && selectedAssignment.getId().equals(a.getId())))
            .toList();

        AssignedSiteDto selectedSite = selectedAssignment != null
            ? toAssignedSiteDto(selectedAssignment, true)
            : null;

        boolean hasSiteCoords = selectedSite != null
            && selectedSite.centerLatitude() != null
            && selectedSite.centerLongitude() != null;

        long nearbyVerifiedCount = hasSiteCoords
            ? countNearbyVerifiedFacilities(selectedSite.centerLatitude(), selectedSite.centerLongitude(), DEFAULT_NEARBY_RADIUS_KM)
            : facilityRepository.countByVerificationStatusIn(List.of(FacilityVerificationStatus.VERIFIED));

        WorkerSupportProfileDto profileDto = profileOpt
            .map(this::toProfileDto)
            .orElseGet(() -> toDefaultProfileDto(selectedSite));

        List<WorkerWelfareNotificationDto> recentNotifications = notificationRepository
            .findByWorkerIdOrderByCreatedAtDesc(worker.getId(), PageRequest.of(0, 10))
            .stream()
            .map(this::toNotificationDto)
            .toList();

        long savedCount = savedFacilityRepository.countByWorkerId(worker.getId());
        long schemesCount = schemeRepository.countBySchemeStatus(SchemeStatus.ACTIVE);
        long recommendationsCount = recommendationRepository.countByWorkerId(worker.getId());
        long openIssuesCount = issueReportRepository.countByReportedByWorkerIdAndStatusIn(
            worker.getId(), List.of(FacilityIssueStatus.OPEN, FacilityIssueStatus.IN_REVIEW)
        );
        long unreadNotifsCount = notificationRepository.countByWorkerIdAndReadAtIsNull(worker.getId());

        return new WorkerSupportHomeResponse(
            summary,
            selectedSite,
            activeSites,
            LOCATION_OPTIONS,
            hasSiteCoords,
            profileDto,
            nearbyVerifiedCount,
            savedCount,
            schemesCount,
            recommendationsCount,
            openIssuesCount,
            unreadNotifsCount,
            recentNotifications,
            "Location sharing is optional. Your assigned construction site is never assumed from device GPS, and government welfare schemes remain accessible without location access."
        );
    }

    private List<WorkerProjectAssignment> loadActiveAssignments(String workerId) {
        LocalDate today = LocalDate.now();
        List<WorkerProjectAssignment> all = assignmentRepository.findByWorkerId(workerId);
        List<WorkerProjectAssignment> activeInWindow = all.stream()
            .filter(a -> a.getAssignmentStatus() == AssignmentStatus.ACTIVE)
            .filter(a -> (a.getStartDate() == null || !today.isBefore(a.getStartDate()))
                && (a.getEndDate() == null || !today.isAfter(a.getEndDate())))
            .sorted(Comparator.comparing(WorkerProjectAssignment::getStartDate, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(WorkerProjectAssignment::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
            .toList();
        if (!activeInWindow.isEmpty()) {
            return activeInWindow;
        }
        return all.stream()
            .filter(a -> a.getAssignmentStatus() == AssignmentStatus.ACTIVE)
            .sorted(Comparator.comparing(WorkerProjectAssignment::getStartDate, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(WorkerProjectAssignment::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
            .toList();
    }

    private WorkerProjectAssignment selectPreferredAssignment(
        List<WorkerProjectAssignment> assignments,
        String preferredProjectId,
        String preferredZoneId
    ) {
        if (assignments.isEmpty()) {
            return null;
        }
        if (preferredProjectId != null && preferredZoneId != null) {
            Optional<WorkerProjectAssignment> preferred = assignments.stream()
                .filter(a -> a.getProject() != null
                    && a.getWorkZone() != null
                    && preferredProjectId.equals(a.getProject().getId())
                    && preferredZoneId.equals(a.getWorkZone().getId()))
                .findFirst();
            if (preferred.isPresent()) {
                return preferred.get();
            }
        }
        return assignments.get(0);
    }

    private long countNearbyVerifiedFacilities(BigDecimal centerLat, BigDecimal centerLng, double radiusKm) {
        double lat = centerLat.doubleValue();
        double lng = centerLng.doubleValue();
        double latDelta = radiusKm / 111.0;
        double lngDelta = radiusKm / Math.max(20.0, 111.32 * Math.cos(Math.toRadians(lat)));
        List<EssentialFacility> candidates = facilityRepository.findWithinBoundingBox(
            BigDecimal.valueOf(lat - latDelta),
            BigDecimal.valueOf(lat + latDelta),
            BigDecimal.valueOf(lng - lngDelta),
            BigDecimal.valueOf(lng + lngDelta),
            null
        );
        return candidates.stream()
            .filter(f -> haversineKm(lat, lng, f.getLatitude().doubleValue(), f.getLongitude().doubleValue()) <= radiusKm)
            .count();
    }

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        final double r = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
            * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    private WorkerSupportProfile createDefaultProfile(Worker worker) {
        WorkerSupportProfile profile = new WorkerSupportProfile();
        profile.setWorker(worker);
        profile.setPreferredLanguage("en");
        profile.setHousingSituation(HousingSituation.UNDISCLOSED);
        profile.setProfileConsentGranted(false);
        return profile;
    }

    private AssignedSiteDto toAssignedSiteDto(WorkerProjectAssignment assignment, boolean selected) {
        Project project = assignment.getProject();
        WorkZone zone = assignment.getWorkZone();
        String poly = zone != null ? zone.getBoundaryPolygonJson() : null;
        return new AssignedSiteDto(
            assignment.getId(),
            project != null ? project.getId() : null,
            project != null ? project.getProjectCode() : null,
            project != null ? project.getProjectName() : null,
            project != null && project.getProjectType() != null ? project.getProjectType().name() : null,
            zone != null ? zone.getId() : null,
            zone != null ? zone.getZoneCode() : null,
            zone != null ? zone.getZoneName() : null,
            zone != null ? zone.getPincode() : null,
            zone != null ? zone.getLocality() : null,
            zone != null ? zone.getDistrict() : null,
            zone != null ? zone.getState() : null,
            zone != null ? zone.getCenterLatitude() : null,
            zone != null ? zone.getCenterLongitude() : null,
            zone != null ? zone.getGeofenceRadiusMeters() : null,
            poly != null && !poly.isBlank(),
            poly,
            assignment.getStartDate(),
            assignment.getEndDate(),
            assignment.getAssignmentStatus() != null ? assignment.getAssignmentStatus().name() : null,
            assignment.getRequiredRole(),
            selected
        );
    }

    private WorkerSupportProfileDto toProfileDto(WorkerSupportProfile profile) {
        return new WorkerSupportProfileDto(
            profile.getPreferredLanguage(),
            profile.getPreferredProject() != null ? profile.getPreferredProject().getId() : null,
            profile.getPreferredWorkZone() != null ? profile.getPreferredWorkZone().getId() : null,
            profile.getHomeState(),
            profile.getCurrentState(),
            profile.getMaritalStatus(),
            profile.getDependentsCount(),
            profile.getHasSchoolGoingChildren(),
            profile.getHousingSituation(),
            profile.getRationCardStatus(),
            profile.getEshramRegistered(),
            profile.getTnuwwbRegistered(),
            profile.getBocwRegistered(),
            profile.getBankAccountActive(),
            profile.getAadhaarSeeded(),
            profile.getDisabilitySupportNeeded(),
            profile.getAnnualIncomeBand(),
            profile.isProfileConsentGranted(),
            profile.getConsentVersion(),
            profile.getConsentedAt(),
            profile.getUpdatedAt()
        );
    }

    private WorkerSupportProfileDto toDefaultProfileDto(AssignedSiteDto selectedSite) {
        return new WorkerSupportProfileDto(
            "en",
            selectedSite != null ? selectedSite.projectId() : null,
            selectedSite != null ? selectedSite.workZoneId() : null,
            null,
            selectedSite != null ? selectedSite.state() : null,
            null,
            null,
            null,
            HousingSituation.UNDISCLOSED,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            false,
            null,
            null,
            null
        );
    }

    private WorkerWelfareNotificationDto toNotificationDto(WorkerWelfareNotification entity) {
        return new WorkerWelfareNotificationDto(
            entity.getId(),
            entity.getNotificationCode(),
            entity.getCategory(),
            entity.getTitle(),
            entity.getMessage(),
            entity.getReferenceType(),
            entity.getReferenceId(),
            entity.getDeepLink(),
            entity.isRead(),
            entity.getReadAt(),
            entity.getCreatedAt()
        );
    }
}
