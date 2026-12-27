package com.infrapulse.modules.workersupport.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.common.exception.BadRequestException;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.entity.*;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.*;
import com.infrapulse.modules.workersupport.security.WorkerSupportAccessGuard;
import com.infrapulse.modules.workertrust.entity.Worker;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class WorkerSupportRecommendationService {

    public static final String CURRENT_CONSENT_POLICY_VERSION = "WELFARE-PROFILE-DPDP-V1";
    private static final String CONSENT_NOTICE =
        "InfraPulse uses only high-level, non-biometric household indicators (state, housing need, ration card category, bank readiness, and welfare board membership) "
            + "to match official welfare schemes using transparent rules. Raw Aadhaar numbers, OTPs, and bank PINs are never collected or stored, and you may withdraw consent anytime.";

    private static final Pattern AADHAAR_LIKE_DIGITS = Pattern.compile(".*\\b\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{4}\\b.*");

    private final WorkerSupportAccessGuard accessGuard;
    private final WorkerSupportHomeService homeService;
    private final WorkerSupportProfileRepository profileRepository;
    private final GovernmentSchemeRepository schemeRepository;
    private final GovernmentSchemeTranslationRepository translationRepository;
    private final WorkerSchemeRecommendationRepository recommendationRepository;
    private final WorkerSchemeInteractionRepository interactionRepository;
    private final WorkerSchemeEligibilityEvaluator evaluator;
    private final WorkerSupportNotificationDispatchService notificationDispatchService;
    private final ObjectMapper objectMapper;

    public WorkerSupportRecommendationService(
        WorkerSupportAccessGuard accessGuard,
        WorkerSupportHomeService homeService,
        WorkerSupportProfileRepository profileRepository,
        GovernmentSchemeRepository schemeRepository,
        GovernmentSchemeTranslationRepository translationRepository,
        WorkerSchemeRecommendationRepository recommendationRepository,
        WorkerSchemeInteractionRepository interactionRepository,
        WorkerSchemeEligibilityEvaluator evaluator,
        WorkerSupportNotificationDispatchService notificationDispatchService,
        ObjectMapper objectMapper
    ) {
        this.accessGuard = accessGuard;
        this.homeService = homeService;
        this.profileRepository = profileRepository;
        this.schemeRepository = schemeRepository;
        this.translationRepository = translationRepository;
        this.recommendationRepository = recommendationRepository;
        this.interactionRepository = interactionRepository;
        this.evaluator = evaluator;
        this.notificationDispatchService = notificationDispatchService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public WorkerSupportProfileResponse getProfile(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        Optional<AssignedSiteDto> site = homeService.resolveSelectedSite(worker);
        Optional<WorkerSupportProfile> profileOpt = profileRepository.findByWorkerId(worker.getId());

        WorkerSupportProfileDto dto = profileOpt
            .map(this::toProfileDto)
            .orElseGet(() -> defaultProfileDto(site.orElse(null)));

        return new WorkerSupportProfileResponse(
            dto,
            worker.getWorkerCode(),
            worker.getFullName(),
            computeAge(worker.getDateOfBirth()),
            site.map(AssignedSiteDto::state).orElse(null),
            CURRENT_CONSENT_POLICY_VERSION,
            CONSENT_NOTICE
        );
    }

    @Transactional
    public WorkerSupportProfileResponse updateProfile(
        Authentication authentication,
        String requestedWorkerId,
        UpdateWorkerSupportProfileRequest request
    ) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        rejectRawAadhaarPatterns(request);

        Optional<AssignedSiteDto> site = homeService.resolveSelectedSite(worker);
        WorkerSupportProfile profile = profileRepository.findByWorkerId(worker.getId())
            .orElseGet(() -> {
                WorkerSupportProfile p = new WorkerSupportProfile();
                p.setWorker(worker);
                return p;
            });

        if (request.preferredLanguage() != null && !request.preferredLanguage().isBlank()) {
            profile.setPreferredLanguage(request.preferredLanguage().trim().toLowerCase(Locale.ROOT));
        }

        if (!request.profileConsentGranted()) {
            if (hasAnyOptionalEligibilityPayload(request)) {
                throw new BadRequestException(
                    "Explicit consent (profileConsentGranted=true) is required to save welfare eligibility profile attributes."
                );
            }
            // Withdraw consent & erase optional household indicators + computed recommendations cleanly
            clearOptionalProfileFields(profile);
            profile.setProfileConsentGranted(false);
            profile.setConsentVersion(null);
            profile.setConsentedAt(null);
            profile = profileRepository.save(profile);
            recommendationRepository.deleteByWorkerId(worker.getId());
        } else {
            profile.setHomeState(trimToNull(request.homeState()));
            String resolvedCurrent = trimToNull(request.currentState());
            if (resolvedCurrent == null && site.isPresent()) {
                resolvedCurrent = trimToNull(site.get().state());
            }
            profile.setCurrentState(resolvedCurrent);
            profile.setMaritalStatus(trimToNull(request.maritalStatus()));
            profile.setDependentsCount(request.dependentsCount());
            profile.setHasSchoolGoingChildren(request.hasSchoolGoingChildren());
            profile.setHousingSituation(request.housingSituation() != null
                ? request.housingSituation()
                : HousingSituation.UNDISCLOSED);
            profile.setRationCardStatus(trimToNull(request.rationCardStatus()));
            profile.setEshramRegistered(request.eshramRegistered());
            profile.setTnuwwbRegistered(request.tnuwwbRegistered());
            profile.setBocwRegistered(request.bocwRegistered());
            profile.setBankAccountActive(request.bankAccountActive());
            profile.setAadhaarSeeded(request.aadhaarSeeded());
            profile.setDisabilitySupportNeeded(request.disabilitySupportNeeded());
            profile.setAnnualIncomeBand(trimToNull(request.annualIncomeBand()));
            profile.setProfileConsentGranted(true);
            profile.setConsentVersion(
                request.consentVersion() != null && !request.consentVersion().isBlank()
                    ? request.consentVersion().trim()
                    : CURRENT_CONSENT_POLICY_VERSION
            );
            profile.setConsentedAt(Instant.now());
            profile = profileRepository.save(profile);

            computeAndPersistRecommendations(worker, profile, site.orElse(null));
        }

        return new WorkerSupportProfileResponse(
            toProfileDto(profile),
            worker.getWorkerCode(),
            worker.getFullName(),
            computeAge(worker.getDateOfBirth()),
            site.map(AssignedSiteDto::state).orElse(null),
            CURRENT_CONSENT_POLICY_VERSION,
            CONSENT_NOTICE
        );
    }

    @Transactional
    public WorkerRecommendationsResponse getRecommendations(
        Authentication authentication,
        String requestedWorkerId,
        EligibilityTier filterTier,
        String languageCode
    ) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        Optional<AssignedSiteDto> site = homeService.resolveSelectedSite(worker);
        Optional<WorkerSupportProfile> profileOpt = profileRepository.findByWorkerId(worker.getId());

        if (profileOpt.isEmpty() || !profileOpt.get().isProfileConsentGranted()) {
            return new WorkerRecommendationsResponse(
                false,
                worker.getWorkerCode(),
                worker.getFullName(),
                computeAge(worker.getDateOfBirth()),
                null,
                site.map(AssignedSiteDto::state).orElse(null),
                null,
                0,
                emptyTierCounts(),
                List.of(),
                "Complete and consent to your optional Worker Support Eligibility Profile to compute transparent rule-based scheme recommendations. No AI black-box scores are ever used."
            );
        }

        WorkerSupportProfile profile = profileOpt.get();
        List<WorkerSchemeRecommendation> existing = recommendationRepository.findByWorkerIdOrderByEvaluatedAtDesc(worker.getId());
        if (existing.isEmpty()) {
            existing = computeAndPersistRecommendations(worker, profile, site.orElse(null));
        }

        return buildRecommendationsResponse(worker, profile, existing, filterTier, normalizeLanguage(languageCode));
    }

    @Transactional
    public WorkerRecommendationsResponse recomputeRecommendations(
        Authentication authentication,
        String requestedWorkerId,
        String languageCode
    ) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        WorkerSupportProfile profile = profileRepository.findByWorkerId(worker.getId())
            .filter(WorkerSupportProfile::isProfileConsentGranted)
            .orElseThrow(() -> new BadRequestException(
                "Please grant Worker Support profile consent before computing personalized scheme recommendations."
            ));

        AssignedSiteDto site = homeService.resolveSelectedSite(worker).orElse(null);
        List<WorkerSchemeRecommendation> recs = computeAndPersistRecommendations(worker, profile, site);
        return buildRecommendationsResponse(worker, profile, recs, null, normalizeLanguage(languageCode));
    }

    private List<WorkerSchemeRecommendation> computeAndPersistRecommendations(
        Worker worker,
        WorkerSupportProfile profile,
        AssignedSiteDto assignedSite
    ) {
        List<GovernmentScheme> schemes = schemeRepository.findAll();
        Map<String, WorkerSchemeRecommendation> existingBySchemeId = recommendationRepository
            .findByWorkerIdOrderByEvaluatedAtDesc(worker.getId())
            .stream()
            .collect(Collectors.toMap(
                r -> r.getScheme().getId(),
                r -> r,
                (a, b) -> a
            ));

        Instant now = Instant.now();
        List<WorkerSchemeRecommendation> toSave = new ArrayList<>();
        long likelyEligibleCount = 0;

        for (GovernmentScheme scheme : schemes) {
            WorkerSchemeEligibilityEvaluator.EvaluationResult eval = evaluator.evaluate(
                worker, profile, assignedSite, scheme
            );
            if (eval.eligibilityTier() == EligibilityTier.LIKELY_ELIGIBLE) {
                likelyEligibleCount++;
            }

            WorkerSchemeRecommendation rec = existingBySchemeId.getOrDefault(
                scheme.getId(), new WorkerSchemeRecommendation()
            );
            rec.setWorker(worker);
            rec.setScheme(scheme);
            rec.setSchemeVersion(scheme.getCurrentVersion());
            rec.setEligibilityTier(eval.eligibilityTier());
            rec.setMatchedRulesJson(serializeList(eval.matchedRules()));
            rec.setMissingRequirementsJson(serializeList(eval.missingRequirements()));
            rec.setRuleExplanation(eval.ruleExplanation());
            rec.setEvaluatedAt(now);
            toSave.add(rec);
        }

        List<WorkerSchemeRecommendation> saved = recommendationRepository.saveAll(toSave);

        if (likelyEligibleCount > 0) {
            notificationDispatchService.sendWorkerNotification(
                worker,
                WelfareNotificationCategory.GOVT_SCHEME,
                likelyEligibleCount + " Welfare Schemes Likely Match Your Profile",
                "Based on deterministic eligibility checks, you likely match " + likelyEligibleCount
                    + " verified government scheme(s). Review matched rules and official application links cleanly.",
                "WORKER_SCHEME_RECOMMENDATION",
                worker.getId(),
                "/worker-support/recommendations",
                "WELFARE-REC-" + likelyEligibleCount + "-" + LocalDate.now()
            );
        }

        return saved;
    }

    private WorkerRecommendationsResponse buildRecommendationsResponse(
        Worker worker,
        WorkerSupportProfile profile,
        List<WorkerSchemeRecommendation> recs,
        EligibilityTier filterTier,
        String languageCode
    ) {
        Map<String, Long> tierCounts = emptyTierCounts();
        for (WorkerSchemeRecommendation rec : recs) {
            tierCounts.merge(rec.getEligibilityTier().name(), 1L, Long::sum);
        }

        Map<String, GovernmentSchemeTranslation> translations = "en".equals(languageCode)
            ? Map.of()
            : translationRepository.findByLanguageCode(languageCode).stream()
                .collect(Collectors.toMap(t -> t.getScheme().getId(), t -> t, (a, b) -> a));

        InteractionStateLookup interactions = loadInteractions(worker.getId());

        List<SchemeRecommendationDto> dtos = recs.stream()
            .filter(r -> filterTier == null || r.getEligibilityTier() == filterTier)
            .sorted(Comparator
                .comparingInt((WorkerSchemeRecommendation r) -> tierSortOrder(r.getEligibilityTier()))
                .thenComparing(r -> r.getScheme().getSchemeName(), String.CASE_INSENSITIVE_ORDER))
            .map(rec -> {
                GovernmentScheme s = rec.getScheme();
                GovernmentSchemeTranslation tr = translations.get(s.getId());
                String name = tr != null ? tr.getLocalizedName() : s.getSchemeName();
                String summary = tr != null ? tr.getLocalizedSummary() : s.getShortSummary();
                return new SchemeRecommendationDto(
                    rec.getId(),
                    s.getId(),
                    s.getSchemeCode(),
                    name,
                    s.getGovernmentLevel(),
                    s.getStateCode(),
                    s.getStateName(),
                    s.getDepartmentName(),
                    s.getCategory(),
                    s.getSchemeStatus(),
                    s.getApplicationMode(),
                    summary,
                    s.getFinancialAssistanceSummary(),
                    s.getOfficialWebsiteUrl(),
                    s.getOfficialApplicationUrl(),
                    s.getHelplineNumber(),
                    rec.getSchemeVersion(),
                    s.getCurrentVersion() > rec.getSchemeVersion(),
                    rec.getEligibilityTier(),
                    parseList(rec.getMatchedRulesJson()),
                    parseList(rec.getMissingRequirementsJson()),
                    rec.getRuleExplanation(),
                    interactions.isBookmarked(s.getId()),
                    interactions.isApplied(s.getId()),
                    interactions.redirectCount(s.getId()),
                    rec.getEvaluatedAt()
                );
            })
            .toList();

        Instant latestEval = recs.stream()
            .map(WorkerSchemeRecommendation::getEvaluatedAt)
            .filter(Objects::nonNull)
            .max(Instant::compareTo)
            .orElse(null);

        return new WorkerRecommendationsResponse(
            true,
            worker.getWorkerCode(),
            worker.getFullName(),
            computeAge(worker.getDateOfBirth()),
            profile.getHomeState(),
            profile.getCurrentState(),
            latestEval,
            recs.size(),
            tierCounts,
            dtos,
            "All recommendations are computed deterministically from published eligibility criteria (no AI guesses or arbitrary percentage scores). Final verification rests with the official government portal."
        );
    }

    private Map<String, Long> emptyTierCounts() {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (EligibilityTier tier : EligibilityTier.values()) {
            counts.put(tier.name(), 0L);
        }
        return counts;
    }

    private int tierSortOrder(EligibilityTier tier) {
        return switch (tier) {
            case LIKELY_ELIGIBLE -> 0;
            case POTENTIALLY_ELIGIBLE -> 1;
            case MISSING_REQUIREMENTS -> 2;
            case CHECK_OFFICIAL_PORTAL -> 3;
            case NOT_ELIGIBLE -> 4;
        };
    }

    private void rejectRawAadhaarPatterns(UpdateWorkerSupportProfileRequest req) {
        List<String> fields = Arrays.asList(
            req.homeState(), req.currentState(), req.maritalStatus(),
            req.rationCardStatus(), req.annualIncomeBand()
        );
        for (String val : fields) {
            if (val != null && AADHAAR_LIKE_DIGITS.matcher(val).matches()) {
                throw new BadRequestException("Never enter 12-digit Aadhaar numbers or identity numbers into Worker Support profile fields.");
            }
        }
    }

    private boolean hasAnyOptionalEligibilityPayload(UpdateWorkerSupportProfileRequest req) {
        return (req.homeState() != null && !req.homeState().isBlank())
            || (req.maritalStatus() != null && !req.maritalStatus().isBlank())
            || req.dependentsCount() != null
            || req.hasSchoolGoingChildren() != null
            || (req.housingSituation() != null && req.housingSituation() != HousingSituation.UNDISCLOSED)
            || (req.rationCardStatus() != null && !req.rationCardStatus().isBlank() && !"UNDISCLOSED".equalsIgnoreCase(req.rationCardStatus()))
            || req.eshramRegistered() != null
            || req.tnuwwbRegistered() != null
            || req.bocwRegistered() != null
            || req.bankAccountActive() != null
            || req.aadhaarSeeded() != null
            || req.disabilitySupportNeeded() != null
            || (req.annualIncomeBand() != null && !req.annualIncomeBand().isBlank() && !"UNDISCLOSED".equalsIgnoreCase(req.annualIncomeBand()));
    }

    private void clearOptionalProfileFields(WorkerSupportProfile p) {
        p.setHomeState(null);
        p.setCurrentState(null);
        p.setMaritalStatus(null);
        p.setDependentsCount(null);
        p.setHasSchoolGoingChildren(null);
        p.setHousingSituation(HousingSituation.UNDISCLOSED);
        p.setRationCardStatus(null);
        p.setEshramRegistered(null);
        p.setTnuwwbRegistered(null);
        p.setBocwRegistered(null);
        p.setBankAccountActive(null);
        p.setAadhaarSeeded(null);
        p.setDisabilitySupportNeeded(null);
        p.setAnnualIncomeBand(null);
    }

    private InteractionStateLookup loadInteractions(String workerId) {
        List<WorkerSchemeInteraction> rows = interactionRepository.findByWorkerIdOrderByCreatedAtDesc(workerId);
        Map<String, Boolean> bookmarks = new HashMap<>();
        Set<String> applied = new HashSet<>();
        Map<String, Long> redirects = new HashMap<>();
        for (WorkerSchemeInteraction row : rows) {
            String sid = row.getScheme().getId();
            if (row.getInteractionType() == SchemeInteractionType.BOOKMARKED && !bookmarks.containsKey(sid)) {
                bookmarks.put(sid, !WorkerSupportSchemeService.UNBOOKMARKED_NOTE_MARKER.equalsIgnoreCase(
                    row.getNotes() != null ? row.getNotes().trim() : ""
                ));
            } else if (row.getInteractionType() == SchemeInteractionType.WORKER_REPORTED_APPLIED) {
                applied.add(sid);
            } else if (row.getInteractionType() == SchemeInteractionType.REDIRECTED_OFFICIAL_PORTAL) {
                redirects.merge(sid, 1L, Long::sum);
            }
        }
        return new InteractionStateLookup(bookmarks, applied, redirects);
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

    private WorkerSupportProfileDto defaultProfileDto(AssignedSiteDto site) {
        return new WorkerSupportProfileDto(
            "en",
            site != null ? site.projectId() : null,
            site != null ? site.workZoneId() : null,
            null,
            site != null ? site.state() : null,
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

    private Integer computeAge(LocalDate dob) {
        if (dob == null || dob.isAfter(LocalDate.now())) return null;
        return Period.between(dob, LocalDate.now()).getYears();
    }

    private String normalizeLanguage(String languageCode) {
        return (languageCode == null || languageCode.isBlank()) ? "en" : languageCode.trim().toLowerCase(Locale.ROOT);
    }

    private String serializeList(List<String> items) {
        try {
            return objectMapper.writeValueAsString(items != null ? items : List.of());
        } catch (Exception ex) {
            return "[]";
        }
    }

    private List<String> parseList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private String trimToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private record InteractionStateLookup(
        Map<String, Boolean> bookmarks,
        Set<String> applied,
        Map<String, Long> redirects
    ) {
        boolean isBookmarked(String sid) { return Boolean.TRUE.equals(bookmarks.get(sid)); }
        boolean isApplied(String sid) { return applied.contains(sid); }
        long redirectCount(String sid) { return redirects.getOrDefault(sid, 0L); }
    }
}
