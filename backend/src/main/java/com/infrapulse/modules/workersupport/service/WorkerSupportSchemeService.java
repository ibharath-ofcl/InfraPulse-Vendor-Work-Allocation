package com.infrapulse.modules.workersupport.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.audit.AuditService;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.common.exception.ResourceNotFoundException;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.entity.GovernmentScheme;
import com.infrapulse.modules.workersupport.entity.GovernmentSchemeTranslation;
import com.infrapulse.modules.workersupport.entity.GovernmentSchemeVersion;
import com.infrapulse.modules.workersupport.entity.WorkerSchemeInteraction;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeRepository;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeTranslationRepository;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeVersionRepository;
import com.infrapulse.modules.workersupport.repository.WorkerSchemeInteractionRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportAccessGuard;
import com.infrapulse.modules.workersupport.security.WorkerSupportPrincipal;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.security.UserPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkerSupportSchemeService {

    public static final String UNBOOKMARKED_NOTE_MARKER = "UNBOOKMARKED";
    private static final long STALE_VERIFICATION_DAYS = 180L;

    private final GovernmentSchemeRepository schemeRepository;
    private final GovernmentSchemeVersionRepository versionRepository;
    private final GovernmentSchemeTranslationRepository translationRepository;
    private final WorkerSchemeInteractionRepository interactionRepository;
    private final WorkerSupportAccessGuard accessGuard;
    private final OfficialSchemeUrlValidator urlValidator;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public WorkerSupportSchemeService(
        GovernmentSchemeRepository schemeRepository,
        GovernmentSchemeVersionRepository versionRepository,
        GovernmentSchemeTranslationRepository translationRepository,
        WorkerSchemeInteractionRepository interactionRepository,
        WorkerSupportAccessGuard accessGuard,
        OfficialSchemeUrlValidator urlValidator,
        AuditService auditService,
        ObjectMapper objectMapper
    ) {
        this.schemeRepository = schemeRepository;
        this.versionRepository = versionRepository;
        this.translationRepository = translationRepository;
        this.interactionRepository = interactionRepository;
        this.accessGuard = accessGuard;
        this.urlValidator = urlValidator;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public SchemeCatalogueResponse discoverSchemes(
        Authentication authentication,
        String requestedWorkerId,
        GovernmentLevel governmentLevel,
        String stateCode,
        SchemeCategory category,
        SchemeStatus status,
        String search,
        Boolean bookmarkedOnly,
        String languageCode
    ) {
        String normalizedLang = normalizeLanguage(languageCode);
        Worker resolvedWorker = tryResolveTargetWorker(authentication, requestedWorkerId);

        List<GovernmentScheme> allSchemes = schemeRepository.findAll();
        Map<String, GovernmentSchemeTranslation> translationsByScheme = loadTranslationsForLanguage(normalizedLang);
        WorkerInteractionSummaryMap interactionMap = resolvedWorker != null
            ? loadWorkerInteractionMap(resolvedWorker.getId())
            : WorkerInteractionSummaryMap.empty();

        String normalizedSearch = search != null && !search.isBlank() ? search.trim().toLowerCase(Locale.ROOT) : null;
        String normalizedState = stateCode != null && !stateCode.isBlank() ? stateCode.trim().toUpperCase(Locale.ROOT) : null;

        List<GovernmentSchemeDto> filtered = allSchemes.stream()
            .filter(s -> governmentLevel == null || s.getGovernmentLevel() == governmentLevel)
            .filter(s -> matchesStateApplicability(s, normalizedState, governmentLevel))
            .filter(s -> category == null || s.getCategory() == category)
            .filter(s -> status == null || s.getSchemeStatus() == status)
            .map(s -> toDto(s, translationsByScheme.get(s.getId()), normalizedLang, interactionMap))
            .filter(dto -> !Boolean.TRUE.equals(bookmarkedOnly) || dto.bookmarkedByWorker())
            .filter(dto -> matchesSearch(dto, normalizedSearch))
            .sorted(Comparator
                .comparingInt((GovernmentSchemeDto d) -> statusSortRank(d.schemeStatus()))
                .thenComparing(GovernmentSchemeDto::governmentLevel)
                .thenComparing(GovernmentSchemeDto::schemeName, String.CASE_INSENSITIVE_ORDER))
            .toList();

        List<SchemeStateSummaryDto> availableStates = buildAvailableStates(allSchemes);
        List<String> availableCategories = Arrays.stream(SchemeCategory.values())
            .map(Enum::name)
            .toList();
        long activeCount = allSchemes.stream().filter(s -> s.getSchemeStatus() == SchemeStatus.ACTIVE).count();

        return new SchemeCatalogueResponse(
            filtered,
            filtered.size(),
            activeCount,
            normalizedLang,
            availableStates,
            availableCategories,
            "Official schemes link directly to government HTTPS portals (.gov.in/.in). Check active status and latest guidelines on the official portal before submitting applications."
        );
    }

    @Transactional(readOnly = true)
    public GovernmentSchemeDto getSchemeById(
        Authentication authentication,
        String requestedWorkerId,
        String schemeId,
        String languageCode
    ) {
        String normalizedLang = normalizeLanguage(languageCode);
        Worker resolvedWorker = tryResolveTargetWorker(authentication, requestedWorkerId);
        GovernmentScheme scheme = schemeRepository.findById(schemeId)
            .orElseThrow(() -> new ResourceNotFoundException("Government welfare scheme not found: " + schemeId));

        GovernmentSchemeTranslation translation = "en".equals(normalizedLang)
            ? null
            : translationRepository.findBySchemeIdAndLanguageCode(scheme.getId(), normalizedLang).orElse(null);
        WorkerInteractionSummaryMap interactionMap = resolvedWorker != null
            ? loadWorkerInteractionMap(resolvedWorker.getId())
            : WorkerInteractionSummaryMap.empty();

        return toDto(scheme, translation, normalizedLang, interactionMap);
    }

    @Transactional(readOnly = true)
    public List<GovernmentSchemeVersionDto> getSchemeVersions(String schemeId) {
        if (!schemeRepository.existsById(schemeId)) {
            throw new ResourceNotFoundException("Government welfare scheme not found: " + schemeId);
        }
        return versionRepository.findBySchemeIdOrderByVersionNumberDesc(schemeId).stream()
            .map(v -> new GovernmentSchemeVersionDto(
                v.getId(),
                v.getScheme().getId(),
                v.getVersionNumber(),
                v.getChangeSummary(),
                v.getVerifiedAt(),
                v.getVerifiedBy() != null ? v.getVerifiedBy().getFullName() : "System Catalogue",
                v.getSnapshotJson()
            ))
            .toList();
    }

    @Transactional
    public GovernmentSchemeDto createScheme(CreateGovernmentSchemeRequest request, User admin) {
        assertAdminActor(admin);
        String officialWebsite = urlValidator.normalizeAndValidateRequiredHttpsUrl(
            request.officialWebsiteUrl(), "officialWebsiteUrl"
        );
        String officialAppUrl = urlValidator.normalizeAndValidateOptionalHttpsUrl(
            request.officialApplicationUrl(), "officialApplicationUrl"
        );
        validateStatePair(request.governmentLevel(), request.stateCode(), request.stateName());
        validateDates(request.validFrom(), request.validUntil());

        long seq = schemeRepository.getNextSchemeSequence();
        GovernmentScheme scheme = new GovernmentScheme();
        scheme.setSchemeCode(String.format("SCH-%d-%05d", Year.now().getValue(), seq));
        applyMutableFields(
            scheme,
            request.schemeName(),
            request.governmentLevel(),
            request.stateCode(),
            request.stateName(),
            request.departmentName(),
            request.category(),
            request.shortSummary(),
            request.benefitsSummary(),
            request.financialAssistanceSummary(),
            request.eligibilitySummary(),
            request.requiredDocuments(),
            request.applicationSteps(),
            officialWebsite,
            officialAppUrl,
            request.helplineNumber(),
            request.applicationMode(),
            request.validFrom(),
            request.validUntil(),
            request.sourceReference()
        );
        SchemeStatus initialStatus = request.schemeStatus() != null ? request.schemeStatus() : SchemeStatus.ACTIVE;
        scheme.setSchemeStatus(initialStatus);
        scheme.setCurrentVersion(1);
        scheme.setVerifiedBy(admin);
        scheme.setLastVerifiedAt(Instant.now());

        scheme = schemeRepository.save(scheme);
        String summary = (request.changeSummary() != null && !request.changeSummary().isBlank())
            ? request.changeSummary().trim()
            : "Initial verified scheme publication (" + initialStatus + ")";
        writeVersionSnapshot(scheme, summary, admin);

        auditService.logEvent(
            admin,
            "WELFARE_SCHEME_CREATED",
            "GOVERNMENT_SCHEME",
            scheme.getId(),
            "Created scheme " + scheme.getSchemeCode() + " (" + scheme.getSchemeName() + ")",
            summary
        );
        return toDto(scheme, null, "en", WorkerInteractionSummaryMap.empty());
    }

    @Transactional
    public GovernmentSchemeDto updateScheme(String schemeId, UpdateGovernmentSchemeRequest request, User admin) {
        assertAdminActor(admin);
        GovernmentScheme scheme = schemeRepository.findById(schemeId)
            .orElseThrow(() -> new ResourceNotFoundException("Government welfare scheme not found: " + schemeId));

        String officialWebsite = urlValidator.normalizeAndValidateRequiredHttpsUrl(
            request.officialWebsiteUrl(), "officialWebsiteUrl"
        );
        String officialAppUrl = urlValidator.normalizeAndValidateOptionalHttpsUrl(
            request.officialApplicationUrl(), "officialApplicationUrl"
        );
        validateStatePair(request.governmentLevel(), request.stateCode(), request.stateName());
        validateDates(request.validFrom(), request.validUntil());

        applyMutableFields(
            scheme,
            request.schemeName(),
            request.governmentLevel(),
            request.stateCode(),
            request.stateName(),
            request.departmentName(),
            request.category(),
            request.shortSummary(),
            request.benefitsSummary(),
            request.financialAssistanceSummary(),
            request.eligibilitySummary(),
            request.requiredDocuments(),
            request.applicationSteps(),
            officialWebsite,
            officialAppUrl,
            request.helplineNumber(),
            request.applicationMode(),
            request.validFrom(),
            request.validUntil(),
            request.sourceReference()
        );
        scheme.setCurrentVersion(scheme.getCurrentVersion() + 1);
        scheme.setVerifiedBy(admin);
        scheme.setLastVerifiedAt(Instant.now());

        scheme = schemeRepository.save(scheme);
        writeVersionSnapshot(scheme, request.changeSummary().trim(), admin);

        auditService.logEvent(
            admin,
            "WELFARE_SCHEME_UPDATED",
            "GOVERNMENT_SCHEME",
            scheme.getId(),
            "Updated scheme " + scheme.getSchemeCode() + " to v" + scheme.getCurrentVersion(),
            request.changeSummary().trim()
        );
        return toDto(scheme, null, "en", WorkerInteractionSummaryMap.empty());
    }

    @Transactional
    public GovernmentSchemeDto transitionSchemeStatus(String schemeId, UpdateSchemeStatusRequest request, User admin) {
        assertAdminActor(admin);
        GovernmentScheme scheme = schemeRepository.findById(schemeId)
            .orElseThrow(() -> new ResourceNotFoundException("Government welfare scheme not found: " + schemeId));

        SchemeStatus current = scheme.getSchemeStatus();
        SchemeStatus target = request.targetStatus();
        if (current == target) {
            throw new BadRequestException("Scheme is already in status " + current + ".");
        }
        validateLifecycleTransition(current, target);

        scheme.setSchemeStatus(target);
        scheme.setCurrentVersion(scheme.getCurrentVersion() + 1);
        if (target == SchemeStatus.ACTIVE) {
            scheme.setVerifiedBy(admin);
            scheme.setLastVerifiedAt(Instant.now());
        }
        scheme = schemeRepository.save(scheme);

        String auditSummary = "Status " + current + " -> " + target + ": " + request.changeSummary().trim();
        writeVersionSnapshot(scheme, auditSummary, admin);
        auditService.logEvent(
            admin,
            "WELFARE_SCHEME_STATUS_CHANGED",
            "GOVERNMENT_SCHEME",
            scheme.getId(),
            "Transitioned " + scheme.getSchemeCode() + " from " + current + " to " + target,
            request.changeSummary().trim()
        );
        return toDto(scheme, null, "en", WorkerInteractionSummaryMap.empty());
    }

    @Transactional
    public SchemeInteractionDto recordInteraction(
        Authentication authentication,
        String requestedWorkerId,
        String schemeId,
        RecordSchemeInteractionRequest request
    ) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        GovernmentScheme scheme = schemeRepository.findById(schemeId)
            .orElseThrow(() -> new ResourceNotFoundException("Government welfare scheme not found: " + schemeId));

        String verifiedRedirectUrl = null;
        if (request.interactionType() == SchemeInteractionType.REDIRECTED_OFFICIAL_PORTAL) {
            verifiedRedirectUrl = urlValidator.resolveVerifiedRedirectTarget(scheme, request.officialUrlVisited());
        } else if (request.officialUrlVisited() != null && !request.officialUrlVisited().isBlank()) {
            verifiedRedirectUrl = urlValidator.resolveVerifiedRedirectTarget(scheme, request.officialUrlVisited());
        }

        WorkerSchemeInteraction interaction = new WorkerSchemeInteraction();
        interaction.setWorker(worker);
        interaction.setScheme(scheme);
        interaction.setInteractionType(request.interactionType());
        interaction.setOfficialUrlVisited(verifiedRedirectUrl);
        interaction.setNotes(trimToNull(request.notes()));
        interaction = interactionRepository.save(interaction);

        return toInteractionDto(interaction);
    }

    @Transactional(readOnly = true)
    public List<SchemeInteractionDto> listMyInteractions(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        return interactionRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId()).stream()
            .map(this::toInteractionDto)
            .toList();
    }

    private void applyMutableFields(
        GovernmentScheme scheme,
        String schemeName,
        GovernmentLevel governmentLevel,
        String stateCode,
        String stateName,
        String departmentName,
        SchemeCategory category,
        String shortSummary,
        String benefitsSummary,
        String financialAssistanceSummary,
        String eligibilitySummary,
        List<String> requiredDocuments,
        List<String> applicationSteps,
        String officialWebsiteUrl,
        String officialApplicationUrl,
        String helplineNumber,
        SchemeApplicationMode applicationMode,
        LocalDate validFrom,
        LocalDate validUntil,
        String sourceReference
    ) {
        scheme.setSchemeName(schemeName.trim());
        scheme.setGovernmentLevel(governmentLevel);
        if (governmentLevel == GovernmentLevel.CENTRAL) {
            scheme.setStateCode(null);
            scheme.setStateName("All India (Central)");
        } else {
            scheme.setStateCode(stateCode.trim().toUpperCase(Locale.ROOT));
            scheme.setStateName(stateName.trim());
        }
        scheme.setDepartmentName(departmentName.trim());
        scheme.setCategory(category);
        scheme.setShortSummary(shortSummary.trim());
        scheme.setBenefitsSummary(benefitsSummary.trim());
        scheme.setFinancialAssistanceSummary(trimToNull(financialAssistanceSummary));
        scheme.setEligibilitySummary(eligibilitySummary.trim());
        scheme.setRequiredDocumentsJson(serializeStringList(requiredDocuments));
        scheme.setApplicationStepsJson(serializeStringList(applicationSteps));
        scheme.setOfficialWebsiteUrl(officialWebsiteUrl);
        scheme.setOfficialApplicationUrl(officialApplicationUrl);
        scheme.setHelplineNumber(trimToNull(helplineNumber));
        scheme.setApplicationMode(applicationMode != null ? applicationMode : SchemeApplicationMode.ONLINE_PORTAL);
        scheme.setValidFrom(validFrom);
        scheme.setValidUntil(validUntil);
        scheme.setSourceReference(sourceReference.trim());
    }

    private void validateStatePair(GovernmentLevel level, String stateCode, String stateName) {
        if (level == GovernmentLevel.STATE) {
            if (stateCode == null || stateCode.isBlank() || stateName == null || stateName.isBlank()) {
                throw new BadRequestException("State code and state name are required for STATE level schemes.");
            }
        }
    }

    private void validateDates(LocalDate validFrom, LocalDate validUntil) {
        if (validFrom != null && validUntil != null && validUntil.isBefore(validFrom)) {
            throw new BadRequestException("validUntil cannot be earlier than validFrom.");
        }
    }

    private void validateLifecycleTransition(SchemeStatus current, SchemeStatus target) {
        boolean valid = switch (current) {
            case ACTIVE -> target == SchemeStatus.PAUSED
                || target == SchemeStatus.NEEDS_VERIFICATION
                || target == SchemeStatus.CLOSED;
            case UPCOMING -> target == SchemeStatus.ACTIVE
                || target == SchemeStatus.PAUSED
                || target == SchemeStatus.NEEDS_VERIFICATION
                || target == SchemeStatus.CLOSED;
            case NEEDS_VERIFICATION -> target == SchemeStatus.ACTIVE
                || target == SchemeStatus.PAUSED
                || target == SchemeStatus.CLOSED;
            case PAUSED -> target == SchemeStatus.ACTIVE
                || target == SchemeStatus.NEEDS_VERIFICATION
                || target == SchemeStatus.CLOSED;
            case CLOSED -> target == SchemeStatus.ACTIVE
                || target == SchemeStatus.NEEDS_VERIFICATION;
        };
        if (!valid) {
            throw new BadRequestException("Unsupported scheme lifecycle transition from " + current + " to " + target + ".");
        }
    }

    private void writeVersionSnapshot(GovernmentScheme scheme, String changeSummary, User verifiedBy) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("schemeCode", scheme.getSchemeCode());
        snapshot.put("schemeName", scheme.getSchemeName());
        snapshot.put("governmentLevel", scheme.getGovernmentLevel().name());
        snapshot.put("stateCode", scheme.getStateCode());
        snapshot.put("stateName", scheme.getStateName());
        snapshot.put("departmentName", scheme.getDepartmentName());
        snapshot.put("category", scheme.getCategory().name());
        snapshot.put("schemeStatus", scheme.getSchemeStatus().name());
        snapshot.put("officialWebsiteUrl", scheme.getOfficialWebsiteUrl());
        snapshot.put("officialApplicationUrl", scheme.getOfficialApplicationUrl());
        snapshot.put("sourceReference", scheme.getSourceReference());
        snapshot.put("validFrom", scheme.getValidFrom() != null ? scheme.getValidFrom().toString() : null);
        snapshot.put("validUntil", scheme.getValidUntil() != null ? scheme.getValidUntil().toString() : null);
        snapshot.put("currentVersion", scheme.getCurrentVersion());

        String json;
        try {
            json = objectMapper.writeValueAsString(snapshot);
        } catch (Exception ex) {
            json = "{\"schemeCode\":\"" + scheme.getSchemeCode() + "\"}";
        }

        GovernmentSchemeVersion version = new GovernmentSchemeVersion();
        version.setScheme(scheme);
        version.setVersionNumber(scheme.getCurrentVersion());
        version.setSnapshotJson(json);
        version.setChangeSummary(changeSummary);
        version.setVerifiedBy(verifiedBy);
        version.setVerifiedAt(Instant.now());
        versionRepository.save(version);
    }

    private GovernmentSchemeDto toDto(
        GovernmentScheme scheme,
        GovernmentSchemeTranslation translation,
        String requestedLang,
        WorkerInteractionSummaryMap interactionMap
    ) {
        boolean hasTranslation = translation != null && !"en".equals(requestedLang);
        boolean fallbackUsed = !"en".equals(requestedLang) && !hasTranslation;

        String name = hasTranslation ? translation.getLocalizedName() : scheme.getSchemeName();
        String shortSummary = hasTranslation ? translation.getLocalizedSummary() : scheme.getShortSummary();
        String benefitsSummary = hasTranslation ? translation.getLocalizedBenefits() : scheme.getBenefitsSummary();
        String eligibilitySummary = hasTranslation ? translation.getLocalizedEligibility() : scheme.getEligibilitySummary();
        List<String> docs = hasTranslation && translation.getLocalizedDocumentsJson() != null
            ? parseStringList(translation.getLocalizedDocumentsJson())
            : parseStringList(scheme.getRequiredDocumentsJson());
        List<String> steps = hasTranslation && translation.getLocalizedStepsJson() != null
            ? parseStringList(translation.getLocalizedStepsJson())
            : parseStringList(scheme.getApplicationStepsJson());

        String warningMsg = evaluateVerificationWarning(scheme);
        boolean hasWarning = warningMsg != null;

        InteractionState interaction = interactionMap.get(scheme.getId());

        return new GovernmentSchemeDto(
            scheme.getId(),
            scheme.getSchemeCode(),
            name,
            scheme.getGovernmentLevel(),
            scheme.getStateCode(),
            scheme.getStateName(),
            scheme.getDepartmentName(),
            scheme.getCategory(),
            requestedLang,
            hasTranslation ? translation.getLanguageCode() : "en",
            fallbackUsed,
            hasTranslation ? translation.getTranslationStatus() : TranslationStatus.VERIFIED,
            shortSummary,
            benefitsSummary,
            scheme.getFinancialAssistanceSummary(),
            eligibilitySummary,
            docs,
            steps,
            scheme.getOfficialWebsiteUrl(),
            scheme.getOfficialApplicationUrl(),
            scheme.getHelplineNumber(),
            scheme.getApplicationMode(),
            scheme.getSchemeStatus(),
            scheme.getValidFrom(),
            scheme.getValidUntil(),
            scheme.getSourceReference(),
            scheme.getLastVerifiedAt(),
            scheme.getVerifiedBy() != null ? scheme.getVerifiedBy().getFullName() : "Official Govt Directory",
            scheme.getCurrentVersion(),
            hasWarning,
            warningMsg,
            interaction.bookmarked(),
            interaction.reportedApplied(),
            interaction.lastRedirectedAt(),
            interaction.redirectCount(),
            scheme.getUpdatedAt()
        );
    }

    private String evaluateVerificationWarning(GovernmentScheme s) {
        if (s.getSchemeStatus() == SchemeStatus.CLOSED) {
            return "This scheme is marked CLOSED. Verify current government notifications on the official portal before applying.";
        }
        if (s.getSchemeStatus() == SchemeStatus.PAUSED) {
            return "Applications are currently PAUSED pending official reopening announcement.";
        }
        if (s.getSchemeStatus() == SchemeStatus.UPCOMING) {
            return "Scheme cycle is UPCOMING; check official portal opening dates.";
        }
        if (s.getSchemeStatus() == SchemeStatus.NEEDS_VERIFICATION) {
            return "Marked NEEDS VERIFICATION — re-check official portal terms before submitting.";
        }
        if (s.getValidUntil() != null && s.getValidUntil().isBefore(LocalDate.now())) {
            return "Published scheme validity window ended (" + s.getValidUntil() + "); confirm extension on official portal.";
        }
        if (s.getLastVerifiedAt() == null
            || ChronoUnit.DAYS.between(s.getLastVerifiedAt(), Instant.now()) > STALE_VERIFICATION_DAYS) {
            return "Verification record is older than 180 days — confirm latest terms directly on the official portal.";
        }
        return null;
    }

    private boolean matchesStateApplicability(
        GovernmentScheme scheme,
        String normalizedStateCode,
        GovernmentLevel requestedLevel
    ) {
        if (normalizedStateCode == null) {
            return true;
        }
        if (scheme.getGovernmentLevel() == GovernmentLevel.CENTRAL) {
            return requestedLevel != GovernmentLevel.STATE;
        }
        String schemeCode = scheme.getStateCode() != null ? scheme.getStateCode().toUpperCase(Locale.ROOT) : "";
        String schemeName = scheme.getStateName() != null ? scheme.getStateName().toUpperCase(Locale.ROOT) : "";
        return normalizedStateCode.equals(schemeCode) || schemeName.contains(normalizedStateCode);
    }

    private boolean matchesSearch(GovernmentSchemeDto dto, String normalizedSearch) {
        if (normalizedSearch == null) {
            return true;
        }
        return containsIgnoreCase(dto.schemeCode(), normalizedSearch)
            || containsIgnoreCase(dto.schemeName(), normalizedSearch)
            || containsIgnoreCase(dto.departmentName(), normalizedSearch)
            || containsIgnoreCase(dto.shortSummary(), normalizedSearch)
            || containsIgnoreCase(dto.benefitsSummary(), normalizedSearch)
            || containsIgnoreCase(dto.eligibilitySummary(), normalizedSearch)
            || containsIgnoreCase(dto.stateName(), normalizedSearch);
    }

    private boolean containsIgnoreCase(String value, String needle) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needle);
    }

    private int statusSortRank(SchemeStatus status) {
        return switch (status) {
            case ACTIVE -> 0;
            case UPCOMING -> 1;
            case NEEDS_VERIFICATION -> 2;
            case PAUSED -> 3;
            case CLOSED -> 4;
        };
    }

    private List<SchemeStateSummaryDto> buildAvailableStates(List<GovernmentScheme> allSchemes) {
        Map<String, List<GovernmentScheme>> byState = allSchemes.stream()
            .filter(s -> s.getGovernmentLevel() == GovernmentLevel.STATE && s.getStateCode() != null && !s.getStateCode().isBlank())
            .collect(Collectors.groupingBy(s -> s.getStateCode().toUpperCase(Locale.ROOT)));

        return byState.entrySet().stream()
            .map(entry -> new SchemeStateSummaryDto(
                entry.getKey(),
                entry.getValue().get(0).getStateName(),
                entry.getValue().size()
            ))
            .sorted(Comparator.comparing(SchemeStateSummaryDto::stateName, String.CASE_INSENSITIVE_ORDER))
            .toList();
    }

    private Map<String, GovernmentSchemeTranslation> loadTranslationsForLanguage(String lang) {
        if ("en".equals(lang)) {
            return Map.of();
        }
        return translationRepository.findByLanguageCode(lang).stream()
            .collect(Collectors.toMap(
                t -> t.getScheme().getId(),
                t -> t,
                (a, b) -> a
            ));
    }

    private WorkerInteractionSummaryMap loadWorkerInteractionMap(String workerId) {
        List<WorkerSchemeInteraction> rows = interactionRepository.findByWorkerIdOrderByCreatedAtDesc(workerId);
        Map<String, Boolean> bookmarkState = new HashMap<>();
        Set<String> appliedSet = new HashSet<>();
        Map<String, Instant> lastRedirectMap = new HashMap<>();
        Map<String, Long> redirectCounts = new HashMap<>();

        for (WorkerSchemeInteraction row : rows) {
            String schemeId = row.getScheme().getId();
            if (row.getInteractionType() == SchemeInteractionType.BOOKMARKED && !bookmarkState.containsKey(schemeId)) {
                boolean activeBookmark = !UNBOOKMARKED_NOTE_MARKER.equalsIgnoreCase(
                    row.getNotes() != null ? row.getNotes().trim() : ""
                );
                bookmarkState.put(schemeId, activeBookmark);
            } else if (row.getInteractionType() == SchemeInteractionType.WORKER_REPORTED_APPLIED) {
                appliedSet.add(schemeId);
            } else if (row.getInteractionType() == SchemeInteractionType.REDIRECTED_OFFICIAL_PORTAL) {
                redirectCounts.merge(schemeId, 1L, Long::sum);
                lastRedirectMap.putIfAbsent(schemeId, row.getCreatedAt());
            }
        }
        return new WorkerInteractionSummaryMap(bookmarkState, appliedSet, lastRedirectMap, redirectCounts);
    }

    private SchemeInteractionDto toInteractionDto(WorkerSchemeInteraction i) {
        return new SchemeInteractionDto(
            i.getId(),
            i.getScheme().getId(),
            i.getScheme().getSchemeCode(),
            i.getScheme().getSchemeName(),
            i.getInteractionType(),
            i.getOfficialUrlVisited(),
            i.getNotes(),
            i.getCreatedAt()
        );
    }

    private Worker tryResolveTargetWorker(Authentication authentication, String requestedWorkerId) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return null;
        }
        Object principal = authentication.getPrincipal();
        if (principal instanceof WorkerSupportPrincipal) {
            return accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        }
        if (principal instanceof UserPrincipal && requestedWorkerId != null && !requestedWorkerId.isBlank()) {
            return accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        }
        return null;
    }

    private void assertAdminActor(User user) {
        if (user == null || user.getRole() != UserRole.PLATFORM_ADMIN) {
            throw new AccessDeniedException("Only Platform Administrators can publish or modify welfare schemes.");
        }
    }

    private String normalizeLanguage(String languageCode) {
        if (languageCode == null || languageCode.isBlank()) {
            return "en";
        }
        return languageCode.trim().toLowerCase(Locale.ROOT);
    }

    private String serializeStringList(List<String> items) {
        if (items == null) {
            return "[]";
        }
        List<String> cleaned = items.stream()
            .filter(Objects::nonNull)
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toList();
        try {
            return objectMapper.writeValueAsString(cleaned);
        } catch (Exception ex) {
            return "[]";
        }
    }

    private List<String> parseStringList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private String trimToNull(String val) {
        if (val == null || val.isBlank()) {
            return null;
        }
        return val.trim();
    }

    private record InteractionState(
        boolean bookmarked,
        boolean reportedApplied,
        Instant lastRedirectedAt,
        long redirectCount
    ) {}

    private static class WorkerInteractionSummaryMap {
        private final Map<String, Boolean> bookmarks;
        private final Set<String> applied;
        private final Map<String, Instant> lastRedirects;
        private final Map<String, Long> redirectCounts;

        WorkerInteractionSummaryMap(
            Map<String, Boolean> bookmarks,
            Set<String> applied,
            Map<String, Instant> lastRedirects,
            Map<String, Long> redirectCounts
        ) {
            this.bookmarks = bookmarks;
            this.applied = applied;
            this.lastRedirects = lastRedirects;
            this.redirectCounts = redirectCounts;
        }

        static WorkerInteractionSummaryMap empty() {
            return new WorkerInteractionSummaryMap(Map.of(), Set.of(), Map.of(), Map.of());
        }

        InteractionState get(String schemeId) {
            return new InteractionState(
                Boolean.TRUE.equals(bookmarks.get(schemeId)),
                applied.contains(schemeId),
                lastRedirects.get(schemeId),
                redirectCounts.getOrDefault(schemeId, 0L)
            );
        }
    }
}
