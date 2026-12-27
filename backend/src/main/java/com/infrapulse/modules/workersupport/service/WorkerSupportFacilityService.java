package com.infrapulse.modules.workersupport.service;

import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.notifications.service.PlatformNotificationService;
import com.infrapulse.modules.project.entity.Project;
import com.infrapulse.modules.project.repository.ProjectRepository;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.entity.EssentialFacility;
import com.infrapulse.modules.workersupport.entity.FacilityIssueReport;
import com.infrapulse.modules.workersupport.entity.WorkerSavedFacility;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.EssentialFacilityRepository;
import com.infrapulse.modules.workersupport.repository.FacilityIssueReportRepository;
import com.infrapulse.modules.workersupport.repository.WorkerSavedFacilityRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportAccessGuard;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workzone.entity.WorkZone;
import com.infrapulse.modules.workzone.repository.WorkZoneRepository;
import com.infrapulse.security.TenantAccessGuard;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.Year;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkerSupportFacilityService {

    private static final double DEFAULT_RADIUS_KM = 5.0;
    private static final double MAX_RADIUS_KM = 50.0;
    private static final double DEDUPE_DISTANCE_KM = 0.05;

    private final EssentialFacilityRepository facilityRepository;
    private final WorkerSavedFacilityRepository savedFacilityRepository;
    private final FacilityIssueReportRepository issueReportRepository;
    private final ProjectRepository projectRepository;
    private final WorkZoneRepository workZoneRepository;
    private final OsmSpatialClient osmSpatialClient;
    private final WorkerSupportAccessGuard accessGuard;
    private final WorkerSupportHomeService homeService;
    private final WorkerSupportNotificationDispatchService workerNotificationService;
    private final PlatformNotificationService platformNotificationService;
    private final TenantAccessGuard tenantAccessGuard;
    private final AuditService auditService;

    public WorkerSupportFacilityService(
        EssentialFacilityRepository facilityRepository,
        WorkerSavedFacilityRepository savedFacilityRepository,
        FacilityIssueReportRepository issueReportRepository,
        ProjectRepository projectRepository,
        WorkZoneRepository workZoneRepository,
        OsmSpatialClient osmSpatialClient,
        WorkerSupportAccessGuard accessGuard,
        WorkerSupportHomeService homeService,
        WorkerSupportNotificationDispatchService workerNotificationService,
        PlatformNotificationService platformNotificationService,
        TenantAccessGuard tenantAccessGuard,
        AuditService auditService
    ) {
        this.facilityRepository = facilityRepository;
        this.savedFacilityRepository = savedFacilityRepository;
        this.issueReportRepository = issueReportRepository;
        this.projectRepository = projectRepository;
        this.workZoneRepository = workZoneRepository;
        this.osmSpatialClient = osmSpatialClient;
        this.accessGuard = accessGuard;
        this.homeService = homeService;
        this.workerNotificationService = workerNotificationService;
        this.platformNotificationService = platformNotificationService;
        this.tenantAccessGuard = tenantAccessGuard;
        this.auditService = auditService;
    }

    @Transactional
    public NearbyFacilitiesResponse discoverNearby(
        Authentication authentication,
        String requestedWorkerId,
        BigDecimal lat,
        BigDecimal lng,
        Double radiusKm,
        FacilityCategory category,
        String search,
        FacilityOwnershipType ownershipType,
        BigDecimal maxPriceInr,
        BigDecimal minRating,
        Boolean vegetarianOnly,
        Boolean verifiedOnly,
        boolean syncOsm
    ) {
        double effectiveRadiusKm = normalizeRadius(radiusKm);
        Worker resolvedWorker = tryResolveTargetWorker(authentication, requestedWorkerId);

        BigDecimal originLat = lat;
        BigDecimal originLng = lng;
        String originLabel = "Custom Origin";
        String originSource = "EXPLICIT_COORDINATES";

        if (originLat == null || originLng == null) {
            if (resolvedWorker != null) {
                Optional<AssignedSiteDto> siteOpt = homeService.resolveSelectedSite(resolvedWorker);
                if (siteOpt.isPresent() && siteOpt.get().centerLatitude() != null && siteOpt.get().centerLongitude() != null) {
                    AssignedSiteDto site = siteOpt.get();
                    originLat = site.centerLatitude();
                    originLng = site.centerLongitude();
                    originLabel = site.zoneName() + " (" + site.pincode() + ")";
                    originSource = "ASSIGNED_CONSTRUCTION_SITE";
                } else {
                    originSource = "SITE_UNASSIGNED_DB_VIEW";
                    originLabel = "All Available Directory Records (No Site Coordinates)";
                }
            } else {
                originSource = "DIRECTORY_OVERVIEW";
                originLabel = "Directory View";
            }
        }

        String dataSourceStatus = "DB_CACHE_ONLY";
        String syncMessage = "Serving persisted and curated facilities.";
        if (syncOsm && originLat != null && originLng != null) {
            OsmSpatialClient.OsmFetchResult fetchResult = osmSpatialClient.fetchNearbyFromOverpass(
                originLat.doubleValue(), originLng.doubleValue(), effectiveRadiusKm, category
            );
            if (fetchResult.liveSynced()) {
                upsertOverpassCandidates(fetchResult.candidates());
                dataSourceStatus = "LIVE_OSM_SYNCED";
                syncMessage = fetchResult.statusMessage();
            } else {
                dataSourceStatus = "OSM_UNAVAILABLE_FALLBACK";
                syncMessage = fetchResult.statusMessage();
            }
        }

        List<EssentialFacility> candidates;
        if (originLat != null && originLng != null) {
            double cLat = originLat.doubleValue();
            double cLng = originLng.doubleValue();
            double latDelta = effectiveRadiusKm / 111.0;
            double lngDelta = effectiveRadiusKm / Math.max(20.0, 111.32 * Math.cos(Math.toRadians(cLat)));
            candidates = facilityRepository.findWithinBoundingBox(
                BigDecimal.valueOf(cLat - latDelta),
                BigDecimal.valueOf(cLat + latDelta),
                BigDecimal.valueOf(cLng - lngDelta),
                BigDecimal.valueOf(cLng + lngDelta),
                category
            );
        } else {
            candidates = facilityRepository.findAll().stream()
                .filter(f -> f.getVerificationStatus() != FacilityVerificationStatus.OUT_OF_SERVICE)
                .filter(f -> category == null || f.getCategory() == category)
                .toList();
        }

        Map<String, WorkerSavedFacility> savedByFacilityId = resolvedWorker != null
            ? savedFacilityRepository.findByWorkerIdOrderBySavedAtDesc(resolvedWorker.getId()).stream()
                .collect(Collectors.toMap(s -> s.getFacility().getId(), s -> s, (a, b) -> a))
            : Map.of();

        String normalizedSearch = search != null && !search.isBlank() ? search.trim().toLowerCase(Locale.ROOT) : null;
        final BigDecimal fOriginLat = originLat;
        final BigDecimal fOriginLng = originLng;

        List<EssentialFacility> filtered = candidates.stream()
            .filter(f -> matchesFilters(f, normalizedSearch, ownershipType, maxPriceInr, minRating, vegetarianOnly, verifiedOnly))
            .toList();

        Map<String, Long> openIssueCounts = loadOpenIssueCountsMap(
            filtered.stream().map(EssentialFacility::getId).toList()
        );

        List<FacilityDto> dtos = filtered.stream()
            .map(f -> {
                Double distKm = null;
                Double distMeters = null;
                if (fOriginLat != null && fOriginLng != null && f.getLatitude() != null && f.getLongitude() != null) {
                    distKm = round2(WorkerSupportHomeService.haversineKm(
                        fOriginLat.doubleValue(), fOriginLng.doubleValue(),
                        f.getLatitude().doubleValue(), f.getLongitude().doubleValue()
                    ));
                    distMeters = round1(distKm * 1000.0);
                }
                return toFacilityDto(
                    f, distMeters, distKm, savedByFacilityId.get(f.getId()),
                    openIssueCounts.getOrDefault(f.getId(), 0L)
                );
            })
            .filter(dto -> dto.distanceKm() == null || dto.distanceKm() <= effectiveRadiusKm)
            .sorted(Comparator
                .comparing((FacilityDto d) -> d.distanceMeters() != null ? d.distanceMeters() : Double.MAX_VALUE)
                .thenComparing(d -> d.verificationStatus() == FacilityVerificationStatus.VERIFIED ? 0 : 1)
                .thenComparing(FacilityDto::name))
            .limit(120)
            .toList();

        return new NearbyFacilitiesResponse(
            originLat,
            originLng,
            originLabel,
            originSource,
            effectiveRadiusKm,
            dtos.size(),
            dataSourceStatus,
            syncMessage,
            dtos
        );
    }

    @Transactional(readOnly = true)
    public List<LocationSearchCandidateDto> searchLocations(String query) {
        if (query == null || query.isBlank()) {
            return List.of();
        }
        String trimmed = query.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        List<LocationSearchCandidateDto> results = new ArrayList<>();

        // 1. Match existing InfraPulse work zones first (guaranteed offline availability)
        workZoneRepository.findAll().stream()
            .filter(wz -> wz.getCenterLatitude() != null && wz.getCenterLongitude() != null)
            .filter(wz -> containsIgnoreCase(wz.getPincode(), lower)
                || containsIgnoreCase(wz.getLocality(), lower)
                || containsIgnoreCase(wz.getDistrict(), lower)
                || containsIgnoreCase(wz.getState(), lower)
                || containsIgnoreCase(wz.getZoneName(), lower))
            .limit(5)
            .forEach(wz -> results.add(new LocationSearchCandidateDto(
                wz.getZoneName() + " — " + wz.getLocality() + ", " + wz.getDistrict() + " " + wz.getPincode(),
                wz.getLocality(),
                wz.getDistrict(),
                wz.getState(),
                wz.getPincode(),
                wz.getCenterLatitude(),
                wz.getCenterLongitude(),
                "INFRAPULSE_WORK_ZONE"
            )));

        // 2. Append live Nominatim candidates when online/enabled, deduplicating near-identical coords
        for (LocationSearchCandidateDto nom : osmSpatialClient.searchLocationsViaNominatim(trimmed)) {
            boolean duplicate = results.stream().anyMatch(existing ->
                WorkerSupportHomeService.haversineKm(
                    existing.latitude().doubleValue(), existing.longitude().doubleValue(),
                    nom.latitude().doubleValue(), nom.longitude().doubleValue()
                ) < 0.25 && Objects.equals(existing.displayName(), nom.displayName())
            );
            if (!duplicate) {
                results.add(nom);
            }
        }
        return results;
    }

    @Transactional(readOnly = true)
    public FacilityDto getFacilityById(Authentication authentication, String requestedWorkerId, String facilityId) {
        EssentialFacility f = facilityRepository.findById(facilityId)
            .orElseThrow(() -> new ResourceNotFoundException("Essential facility not found: " + facilityId));

        Worker resolvedWorker = tryResolveTargetWorker(authentication, requestedWorkerId);
        WorkerSavedFacility saved = resolvedWorker != null
            ? savedFacilityRepository.findByWorkerIdAndFacilityId(resolvedWorker.getId(), f.getId()).orElse(null)
            : null;

        Double distKm = null;
        Double distMeters = null;
        if (resolvedWorker != null) {
            Optional<AssignedSiteDto> site = homeService.resolveSelectedSite(resolvedWorker);
            if (site.isPresent() && site.get().centerLatitude() != null && site.get().centerLongitude() != null) {
                distKm = round2(WorkerSupportHomeService.haversineKm(
                    site.get().centerLatitude().doubleValue(), site.get().centerLongitude().doubleValue(),
                    f.getLatitude().doubleValue(), f.getLongitude().doubleValue()
                ));
                distMeters = round1(distKm * 1000.0);
            }
        }
        return toFacilityDto(f, distMeters, distKm, saved);
    }

    @Transactional
    public FacilityDto createCuratedFacility(CreateFacilityRequest request, User actor) {
        if (actor == null || actor.getRole() == UserRole.FINANCE_OFFICER) {
            throw new AccessDeniedException("Authorized operations role required to register verified facilities.");
        }
        validateHttpUrlIfPresent(request.sourceUrl());

        EssentialFacility f = new EssentialFacility();
        long seq = facilityRepository.getNextFacilitySequence();
        f.setFacilityCode(String.format("FAC-%d-%05d", Year.now().getValue(), seq));
        f.setName(request.name().trim());
        f.setCategory(request.category());
        f.setSubCategory(trimToNull(request.subCategory()));
        f.setOwnershipType(request.ownershipType() != null ? request.ownershipType() : FacilityOwnershipType.UNKNOWN);
        f.setDescription(trimToNull(request.description()));
        f.setAddressLine(trimToNull(request.addressLine()));
        f.setLocality(trimToNull(request.locality()));
        f.setDistrict(trimToNull(request.district()));
        f.setState(trimToNull(request.state()));
        f.setPincode(trimToNull(request.pincode()));
        f.setLatitude(request.latitude().setScale(6, RoundingMode.HALF_UP));
        f.setLongitude(request.longitude().setScale(6, RoundingMode.HALF_UP));
        f.setPriceRangeLabel(trimToNull(request.priceRangeLabel()));
        f.setPriceMinInr(request.priceMinInr());
        f.setPriceMaxInr(request.priceMaxInr());
        f.setVegetarianOption(request.vegetarianOption());
        f.setNonVegetarianOption(request.nonVegetarianOption());
        f.setOperatingHours(trimToNull(request.operatingHours()));
        f.setContactPhone(trimToNull(request.contactPhone()));
        f.setEmergencyPhone(trimToNull(request.emergencyPhone()));
        boolean confirmedAvail = Boolean.TRUE.equals(request.availabilityConfirmedByProvider());
        f.setAvailabilityConfirmedByProvider(confirmedAvail);
        f.setAvailabilityStatus(confirmedAvail && request.availabilityStatus() != null
            ? request.availabilityStatus()
            : FacilityAvailabilityStatus.UNKNOWN);
        f.setDataProvider(actor.getRole() == UserRole.VENDOR ? FacilityDataProvider.VENDOR_VERIFIED : FacilityDataProvider.ADMIN_CURATED);
        f.setSourceUrl(trimToNull(request.sourceUrl()));
        f.setVerificationStatus(FacilityVerificationStatus.VERIFIED);
        f.setVerifiedBy(actor);
        f.setLastVerifiedAt(Instant.now());

        f = facilityRepository.save(f);
        auditService.logEvent(actor, "FACILITY_CURATED", "ESSENTIAL_FACILITY", f.getId(),
            "Curated essential facility " + f.getFacilityCode() + " (" + f.getName() + ")", "Phase 3 facility registry");
        return toFacilityDto(f, null, null, null);
    }

    @Transactional
    public FacilityDto verifyFacility(String facilityId, VerifyFacilityRequest request, User actor) {
        if (actor == null || (actor.getRole() != UserRole.PLATFORM_ADMIN
            && actor.getRole() != UserRole.PROJECT_MANAGER
            && actor.getRole() != UserRole.FIELD_ENGINEER)) {
            throw new AccessDeniedException("Only Admin, Project Manager, or Field QA Engineer can verify essential facilities.");
        }
        EssentialFacility f = facilityRepository.findById(facilityId)
            .orElseThrow(() -> new ResourceNotFoundException("Essential facility not found: " + facilityId));

        f.setVerificationStatus(request.verificationStatus());
        if (request.availabilityConfirmedByProvider() != null) {
            f.setAvailabilityConfirmedByProvider(request.availabilityConfirmedByProvider());
        }
        if (request.availabilityStatus() != null) {
            f.setAvailabilityStatus(f.isAvailabilityConfirmedByProvider()
                ? request.availabilityStatus()
                : FacilityAvailabilityStatus.UNKNOWN);
        }
        if (request.operatingHours() != null) {
            f.setOperatingHours(trimToNull(request.operatingHours()));
        }
        if (request.priceRangeLabel() != null) {
            f.setPriceRangeLabel(trimToNull(request.priceRangeLabel()));
        }
        f.setVerifiedBy(actor);
        f.setLastVerifiedAt(Instant.now());
        f = facilityRepository.save(f);

        auditService.logEvent(actor, "FACILITY_VERIFIED", "ESSENTIAL_FACILITY", f.getId(),
            "Updated verification status to " + f.getVerificationStatus() + " for " + f.getFacilityCode(), "Operator verification");
        return toFacilityDto(f, null, null, null);
    }

    @Transactional
    public FacilityDto saveFacility(Authentication authentication, String requestedWorkerId, String facilityId, SaveFacilityRequest request) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        EssentialFacility facility = facilityRepository.findById(facilityId)
            .orElseThrow(() -> new ResourceNotFoundException("Essential facility not found: " + facilityId));

        WorkerSavedFacility saved = savedFacilityRepository.findByWorkerIdAndFacilityId(worker.getId(), facility.getId())
            .orElseGet(() -> {
                WorkerSavedFacility created = new WorkerSavedFacility();
                created.setWorker(worker);
                created.setFacility(facility);
                return created;
            });
        if (request != null && request.customLabel() != null) {
            saved.setCustomLabel(trimToNull(request.customLabel()));
        }
        saved = savedFacilityRepository.save(saved);
        return toFacilityDto(facility, null, null, saved);
    }

    @Transactional
    public void unsaveFacility(Authentication authentication, String requestedWorkerId, String facilityId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        savedFacilityRepository.deleteByWorkerIdAndFacilityId(worker.getId(), facilityId);
    }

    @Transactional(readOnly = true)
    public List<FacilityDto> listSavedFacilities(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        Optional<AssignedSiteDto> siteOpt = homeService.resolveSelectedSite(worker);
        Double oLat = siteOpt.map(AssignedSiteDto::centerLatitude).map(BigDecimal::doubleValue).orElse(null);
        Double oLng = siteOpt.map(AssignedSiteDto::centerLongitude).map(BigDecimal::doubleValue).orElse(null);

        List<WorkerSavedFacility> savedList = savedFacilityRepository.findByWorkerIdOrderBySavedAtDesc(worker.getId());
        Map<String, Long> openIssueCounts = loadOpenIssueCountsMap(
            savedList.stream().map(s -> s.getFacility().getId()).toList()
        );

        return savedList.stream()
            .map(saved -> {
                EssentialFacility f = saved.getFacility();
                Double dKm = (oLat != null && oLng != null && f.getLatitude() != null && f.getLongitude() != null)
                    ? round2(WorkerSupportHomeService.haversineKm(oLat, oLng, f.getLatitude().doubleValue(), f.getLongitude().doubleValue()))
                    : null;
                Double dM = dKm != null ? round1(dKm * 1000.0) : null;
                return toFacilityDto(f, dM, dKm, saved, openIssueCounts.getOrDefault(f.getId(), 0L));
            })
            .toList();
    }

    @Transactional
    public FacilityIssueReportDto reportIssue(
        Authentication authentication,
        String requestedWorkerId,
        String facilityId,
        ReportFacilityIssueRequest request
    ) {
        EssentialFacility facility = facilityRepository.findById(facilityId)
            .orElseThrow(() -> new ResourceNotFoundException("Essential facility not found: " + facilityId));

        Worker worker = null;
        User reporterUser = null;
        if (authentication != null && authentication.getPrincipal() instanceof com.infrapulse.security.UserPrincipal up) {
            reporterUser = up.getUser();
            if (requestedWorkerId != null && !requestedWorkerId.isBlank()) {
                worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
            }
        } else {
            worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        }

        Project project = null;
        WorkZone zone = null;
        if (request.projectId() != null && !request.projectId().isBlank()) {
            if (reporterUser != null) {
                project = tenantAccessGuard.assertCanAccessProjectId(request.projectId(), reporterUser, true, false);
            } else {
                if (worker == null || !homeService.isWorkerAssignedToProject(worker.getId(), request.projectId())) {
                    throw new AccessDeniedException("Workers may only tag facility issues against projects they are assigned to.");
                }
                project = projectRepository.findById(request.projectId())
                    .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + request.projectId()));
            }
        } else if (worker != null) {
            Optional<AssignedSiteDto> site = homeService.resolveSelectedSite(worker);
            if (site.isPresent() && site.get().projectId() != null) {
                project = projectRepository.findById(site.get().projectId()).orElse(null);
                if (site.get().workZoneId() != null) {
                    zone = workZoneRepository.findById(site.get().workZoneId()).orElse(null);
                }
            }
        }
        if (request.workZoneId() != null && !request.workZoneId().isBlank()) {
            WorkZone requestedZone = workZoneRepository.findById(request.workZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Work zone not found: " + request.workZoneId()));
            if (reporterUser == null && worker != null && requestedZone.getProject() != null
                && !homeService.isWorkerAssignedToProject(worker.getId(), requestedZone.getProject().getId())) {
                throw new AccessDeniedException("Workers may only tag facility issues against work zones in their assigned projects.");
            }
            if (project != null && (requestedZone.getProject() == null || !requestedZone.getProject().getId().equals(project.getId()))) {
                throw new BadRequestException("Selected work zone does not belong to the specified project.");
            }
            zone = requestedZone;
            if (project == null) {
                project = requestedZone.getProject();
            }
        }

        FacilityIssueSeverity severity = request.severity() != null ? request.severity() : FacilityIssueSeverity.MEDIUM;
        FacilityIssueReport issue = new FacilityIssueReport();
        long seq = issueReportRepository.getNextIssueSequence();
        issue.setIssueCode(String.format("WISS-%d-%05d", Year.now().getValue(), seq));
        issue.setFacility(facility);
        issue.setReportedByWorker(worker);
        issue.setReportedByUser(reporterUser);
        issue.setProject(project);
        issue.setWorkZone(zone);
        issue.setIssueType(request.issueType());
        issue.setSeverity(severity);
        issue.setDescription(request.description().trim());
        issue.setStatus(FacilityIssueStatus.OPEN);
        issue = issueReportRepository.save(issue);

        // Escalate unsafe water / emergency / closure flags promptly
        if (request.issueType() == FacilityIssueType.UNSAFE_WATER
            || request.issueType() == FacilityIssueType.EMERGENCY_HAZARD
            || severity == FacilityIssueSeverity.CRITICAL
            || (request.issueType() == FacilityIssueType.CLOSED_PERMANENTLY && severity == FacilityIssueSeverity.HIGH)) {
            facility.setVerificationStatus(FacilityVerificationStatus.FLAGGED_UNSAFE);
            facilityRepository.save(facility);
        } else if (facility.getVerificationStatus() == FacilityVerificationStatus.VERIFIED) {
            facility.setVerificationStatus(FacilityVerificationStatus.NEEDS_VERIFICATION);
            facilityRepository.save(facility);
        }

        platformNotificationService.publishToRoles(
            List.of(UserRole.PLATFORM_ADMIN, UserRole.PROJECT_MANAGER, UserRole.FIELD_ENGINEER),
            "WORKER_SUPPORT",
            severity == FacilityIssueSeverity.CRITICAL || severity == FacilityIssueSeverity.HIGH ? "CRITICAL" : "WARNING",
            "FACILITY_ISSUE_REPORTED",
            "Worker Facility Issue Reported: " + facility.getName(),
            issue.getIssueCode() + " (" + issue.getIssueType() + "): " + issue.getDescription(),
            "FACILITY_ISSUE",
            issue.getId(),
            "/workertrust",
            "facility-issue:" + issue.getId()
        );

        auditService.recordEvent(
            reporterUser != null ? reporterUser.getId() : (worker != null ? worker.getId() : "SYSTEM"),
            "FACILITY_ISSUE_REPORTED",
            "FACILITY_ISSUE",
            issue.getId(),
            "Issue " + issue.getIssueCode() + " reported on facility " + facility.getFacilityCode(),
            issue.getIssueType().name()
        );

        return toIssueDto(issue);
    }

    @Transactional(readOnly = true)
    public List<FacilityIssueReportDto> listMyIssues(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        return issueReportRepository.findByReportedByWorkerIdOrderByCreatedAtDesc(worker.getId()).stream()
            .map(this::toIssueDto)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<FacilityIssueReportDto> listOperatorIssues(User actor, FacilityIssueStatus statusFilter, String projectId) {
        if (projectId != null && !projectId.isBlank()) {
            Project project = tenantAccessGuard.assertCanAccessProjectId(projectId, actor, true, true);
            return issueReportRepository.findByProjectIdOrderByCreatedAtDesc(project.getId(), PageRequest.of(0, 100)).stream()
                .filter(i -> statusFilter == null || i.getStatus() == statusFilter)
                .map(this::toIssueDto)
                .toList();
        }
        List<FacilityIssueReport> list = statusFilter != null
            ? issueReportRepository.findByStatusOrderByCreatedAtDesc(statusFilter, PageRequest.of(0, 100)).getContent()
            : issueReportRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 100)).getContent();

        if (actor.getRole() == UserRole.PROJECT_MANAGER) {
            Set<String> managed = tenantAccessGuard.resolveManagedProjectIds(actor);
            list = list.stream().filter(i -> i.getProject() == null || managed.contains(i.getProject().getId())).toList();
        } else if (actor.getRole() == UserRole.VENDOR) {
            Set<String> vendorProjects = tenantAccessGuard.resolveVendorAssociatedProjectIds(actor);
            list = list.stream().filter(i -> i.getProject() == null || vendorProjects.contains(i.getProject().getId())).toList();
        }
        return list.stream()
            .sorted(Comparator.comparing(FacilityIssueReport::getCreatedAt).reversed())
            .limit(100)
            .map(this::toIssueDto)
            .toList();
    }

    @Transactional
    public FacilityIssueReportDto resolveIssue(String issueId, ResolveFacilityIssueRequest request, User actor) {
        if (actor == null || (actor.getRole() != UserRole.PLATFORM_ADMIN
            && actor.getRole() != UserRole.PROJECT_MANAGER
            && actor.getRole() != UserRole.FIELD_ENGINEER)) {
            throw new AccessDeniedException("Only Admin, Project Manager, or Field QA Engineer may resolve facility issue reports.");
        }
        FacilityIssueReport issue = issueReportRepository.findById(issueId)
            .orElseThrow(() -> new ResourceNotFoundException("Facility issue report not found: " + issueId));

        if (issue.getProject() != null) {
            tenantAccessGuard.assertCanAccessProject(issue.getProject(), actor, true, false);
        }

        issue.setStatus(request.status());
        issue.setResolutionNotes(trimToNull(request.resolutionNotes()));
        issue.setResolvedBy(actor);
        if (request.status() == FacilityIssueStatus.RESOLVED || request.status() == FacilityIssueStatus.DISMISSED) {
            issue.setResolvedAt(Instant.now());
        }
        issue = issueReportRepository.save(issue);

        if (request.updatedFacilityStatus() != null) {
            EssentialFacility facility = issue.getFacility();
            facility.setVerificationStatus(request.updatedFacilityStatus());
            facility.setVerifiedBy(actor);
            facility.setLastVerifiedAt(Instant.now());
            facilityRepository.save(facility);
        }

        if (issue.getReportedByWorker() != null) {
            workerNotificationService.sendWorkerNotification(
                issue.getReportedByWorker(),
                WelfareNotificationCategory.ISSUE_RESOLUTION,
                "Facility Report Updated: " + issue.getFacility().getName(),
                "Your report " + issue.getIssueCode() + " is now " + issue.getStatus()
                    + (issue.getResolutionNotes() != null ? " — " + issue.getResolutionNotes() : ""),
                "FACILITY_ISSUE",
                issue.getId(),
                "/worker-support/nearby?facilityId=" + issue.getFacility().getId(),
                "issue-resolved:" + issue.getId() + ":" + issue.getStatus()
            );
        }

        auditService.logEvent(actor, "FACILITY_ISSUE_RESOLVED", "FACILITY_ISSUE", issue.getId(),
            "Resolved issue " + issue.getIssueCode() + " as " + issue.getStatus(), trimToNull(request.resolutionNotes()));

        return toIssueDto(issue);
    }

    private void upsertOverpassCandidates(List<OsmSpatialClient.OsmFacilityCandidate> candidates) {
        for (OsmSpatialClient.OsmFacilityCandidate cand : candidates) {
            Optional<EssentialFacility> byPlaceId = facilityRepository
                .findByDataProviderAndProviderPlaceId(FacilityDataProvider.OSM_OVERPASS, cand.providerPlaceId());
            if (byPlaceId.isPresent()) {
                EssentialFacility existing = byPlaceId.get();
                // Do not downgrade manually verified/unsafe status from automatic Overpass refresh
                if (existing.getVerificationStatus() == FacilityVerificationStatus.UNVERIFIED) {
                    existing.setOperatingHours(coalesce(cand.operatingHours(), existing.getOperatingHours()));
                    existing.setContactPhone(coalesce(cand.contactPhone(), existing.getContactPhone()));
                    existing.setAddressLine(coalesce(cand.addressLine(), existing.getAddressLine()));
                    facilityRepository.save(existing);
                }
                continue;
            }

            // Spatial + normalized name deduplication so curated facilities near OSM node aren't duplicated
            double latDelta = DEDUPE_DISTANCE_KM / 111.0;
            double lngDelta = DEDUPE_DISTANCE_KM / 85.0;
            List<EssentialFacility> nearbySameCat = facilityRepository.findWithinBoundingBox(
                cand.latitude().subtract(BigDecimal.valueOf(latDelta)),
                cand.latitude().add(BigDecimal.valueOf(latDelta)),
                cand.longitude().subtract(BigDecimal.valueOf(lngDelta)),
                cand.longitude().add(BigDecimal.valueOf(lngDelta)),
                cand.category()
            );
            String normName = cand.name().trim().toLowerCase(Locale.ROOT);
            boolean spatialDup = nearbySameCat.stream().anyMatch(existing ->
                WorkerSupportHomeService.haversineKm(
                    existing.getLatitude().doubleValue(), existing.getLongitude().doubleValue(),
                    cand.latitude().doubleValue(), cand.longitude().doubleValue()
                ) <= DEDUPE_DISTANCE_KM
                    && existing.getName().trim().toLowerCase(Locale.ROOT).equals(normName)
            );
            if (spatialDup) {
                continue;
            }

            EssentialFacility entity = new EssentialFacility();
            long seq = facilityRepository.getNextFacilitySequence();
            entity.setFacilityCode(String.format("FAC-%d-%05d", Year.now().getValue(), seq));
            entity.setName(cand.name());
            entity.setCategory(cand.category());
            entity.setSubCategory(cand.subCategory());
            entity.setOwnershipType(cand.ownershipType());
            entity.setAddressLine(cand.addressLine());
            entity.setLocality(cand.locality());
            entity.setDistrict(cand.district());
            entity.setState(cand.state());
            entity.setPincode(cand.pincode());
            entity.setLatitude(cand.latitude());
            entity.setLongitude(cand.longitude());
            entity.setVegetarianOption(cand.vegetarianOption());
            entity.setNonVegetarianOption(cand.nonVegetarianOption());
            entity.setOperatingHours(cand.operatingHours());
            entity.setContactPhone(cand.contactPhone());
            entity.setEmergencyPhone(cand.emergencyPhone());
            entity.setAvailabilityStatus(FacilityAvailabilityStatus.UNKNOWN);
            entity.setAvailabilityConfirmedByProvider(false);
            entity.setDataProvider(FacilityDataProvider.OSM_OVERPASS);
            entity.setProviderPlaceId(cand.providerPlaceId());
            entity.setSourceUrl(cand.sourceUrl());
            entity.setVerificationStatus(FacilityVerificationStatus.UNVERIFIED);
            facilityRepository.save(entity);
        }
    }

    private boolean matchesFilters(
        EssentialFacility f,
        String normalizedSearch,
        FacilityOwnershipType ownershipType,
        BigDecimal maxPriceInr,
        BigDecimal minRating,
        Boolean vegetarianOnly,
        Boolean verifiedOnly
    ) {
        if (ownershipType != null && f.getOwnershipType() != ownershipType) {
            return false;
        }
        if (Boolean.TRUE.equals(verifiedOnly) && f.getVerificationStatus() != FacilityVerificationStatus.VERIFIED) {
            return false;
        }
        if (Boolean.TRUE.equals(vegetarianOnly) && !Boolean.TRUE.equals(f.getVegetarianOption())) {
            return false;
        }
        if (maxPriceInr != null && f.getPriceMinInr() != null && f.getPriceMinInr().compareTo(maxPriceInr) > 0) {
            return false;
        }
        if (minRating != null && (f.getProviderRating() == null || f.getProviderRating().compareTo(minRating) < 0)) {
            return false;
        }
        if (normalizedSearch != null) {
            boolean matchesText = containsIgnoreCase(f.getName(), normalizedSearch)
                || containsIgnoreCase(f.getSubCategory(), normalizedSearch)
                || containsIgnoreCase(f.getAddressLine(), normalizedSearch)
                || containsIgnoreCase(f.getLocality(), normalizedSearch)
                || containsIgnoreCase(f.getDistrict(), normalizedSearch)
                || containsIgnoreCase(f.getPincode(), normalizedSearch)
                || containsIgnoreCase(f.getDescription(), normalizedSearch);
            if (!matchesText) {
                return false;
            }
        }
        return true;
    }

    private Worker tryResolveTargetWorker(Authentication auth, String requestedWorkerId) {
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }
        if (auth.getPrincipal() instanceof com.infrapulse.modules.workersupport.security.WorkerSupportPrincipal) {
            return accessGuard.resolveTargetWorker(auth, requestedWorkerId);
        }
        if (requestedWorkerId != null && !requestedWorkerId.isBlank()) {
            return accessGuard.resolveTargetWorker(auth, requestedWorkerId);
        }
        return null;
    }

    private Map<String, Long> loadOpenIssueCountsMap(List<String> facilityIds) {
        if (facilityIds == null || facilityIds.isEmpty()) {
            return Map.of();
        }
        Map<String, Long> map = new HashMap<>();
        List<Object[]> rows = issueReportRepository.countOpenIssuesGroupedByFacility(
            facilityIds, List.of(FacilityIssueStatus.OPEN, FacilityIssueStatus.IN_REVIEW)
        );
        for (Object[] row : rows) {
            if (row != null && row.length >= 2 && row[0] != null && row[1] != null) {
                map.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
            }
        }
        return map;
    }

    private FacilityDto toFacilityDto(
        EssentialFacility f,
        Double distanceMeters,
        Double distanceKm,
        WorkerSavedFacility saved
    ) {
        long openIssues = loadOpenIssueCountsMap(List.of(f.getId())).getOrDefault(f.getId(), 0L);
        return toFacilityDto(f, distanceMeters, distanceKm, saved, openIssues);
    }

    private FacilityDto toFacilityDto(
        EssentialFacility f,
        Double distanceMeters,
        Double distanceKm,
        WorkerSavedFacility saved,
        long openIssues
    ) {
        return new FacilityDto(
            f.getId(),
            f.getFacilityCode(),
            f.getName(),
            f.getCategory(),
            f.getSubCategory(),
            f.getOwnershipType(),
            f.getDescription(),
            f.getAddressLine(),
            f.getLocality(),
            f.getDistrict(),
            f.getState(),
            f.getPincode(),
            f.getLatitude(),
            f.getLongitude(),
            distanceMeters,
            distanceKm,
            saved != null,
            saved != null ? saved.getCustomLabel() : null,
            f.getPriceRangeLabel(),
            f.getPriceMinInr(),
            f.getPriceMaxInr(),
            f.getVegetarianOption(),
            f.getNonVegetarianOption(),
            f.getOperatingHours(),
            f.getContactPhone(),
            f.getEmergencyPhone(),
            f.getProviderRating(),
            f.getProviderReviewCount(),
            f.getAvailabilityStatus(),
            f.isAvailabilityConfirmedByProvider(),
            f.getDataProvider(),
            f.getProviderPlaceId(),
            f.getSourceUrl(),
            f.getVerificationStatus(),
            f.getLastVerifiedAt(),
            openIssues
        );
    }

    private FacilityIssueReportDto toIssueDto(FacilityIssueReport i) {
        EssentialFacility f = i.getFacility();
        Worker w = i.getReportedByWorker();
        return new FacilityIssueReportDto(
            i.getId(),
            i.getIssueCode(),
            f.getId(),
            f.getFacilityCode(),
            f.getName(),
            f.getCategory(),
            w != null ? w.getId() : null,
            w != null ? w.getWorkerCode() : null,
            w != null ? w.getFullName() : (i.getReportedByUser() != null ? i.getReportedByUser().getFullName() : null),
            i.getProject() != null ? i.getProject().getId() : null,
            i.getWorkZone() != null ? i.getWorkZone().getId() : null,
            i.getIssueType(),
            i.getSeverity(),
            i.getDescription(),
            i.getStatus(),
            i.getResolutionNotes(),
            i.getResolvedBy() != null ? i.getResolvedBy().getFullName() : null,
            i.getCreatedAt(),
            i.getResolvedAt()
        );
    }

    private void validateHttpUrlIfPresent(String url) {
        if (url == null || url.isBlank()) {
            return;
        }
        String trimmed = url.trim().toLowerCase(Locale.ROOT);
        if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
            throw new BadRequestException("Source URL must begin with http:// or https://");
        }
    }

    private static double normalizeRadius(Double radiusKm) {
        if (radiusKm == null || radiusKm <= 0) {
            return DEFAULT_RADIUS_KM;
        }
        return Math.min(MAX_RADIUS_KM, Math.max(0.25, radiusKm));
    }

    private static boolean containsIgnoreCase(String value, String lowerNeedle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(lowerNeedle);
    }

    private static String trimToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private static String coalesce(String preferred, String fallback) {
        return (preferred != null && !preferred.isBlank()) ? preferred : fallback;
    }

    private static double round1(double val) {
        return Math.round(val * 10.0) / 10.0;
    }

    private static double round2(double val) {
        return Math.round(val * 100.0) / 100.0;
    }
}
