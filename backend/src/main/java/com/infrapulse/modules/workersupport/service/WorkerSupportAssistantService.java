package com.infrapulse.modules.workersupport.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.workersupport.dto.*;
import com.infrapulse.modules.workersupport.entity.WorkerWelfareAssistantLog;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.WorkerWelfareAssistantLogRepository;
import com.infrapulse.modules.workersupport.security.WorkerSupportAccessGuard;
import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.security.UserPrincipal;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkerSupportAssistantService {

    private static final double DEFAULT_CONTEXT_RADIUS_KM = 10.0;
    private static final Set<String> SUPPORTED_LANGS = Set.of("en", "ta", "hi", "te", "kn", "ml");

    private final WorkerSupportAccessGuard accessGuard;
    private final WorkerSupportHomeService homeService;
    private final WorkerSupportFacilityService facilityService;
    private final WorkerSupportSchemeService schemeService;
    private final WorkerSupportRecommendationService recommendationService;
    private final WorkerSupportAiClient aiClient;
    private final WorkerWelfareAssistantLogRepository logRepository;
    private final ObjectMapper objectMapper;

    public WorkerSupportAssistantService(
        WorkerSupportAccessGuard accessGuard,
        WorkerSupportHomeService homeService,
        WorkerSupportFacilityService facilityService,
        WorkerSupportSchemeService schemeService,
        WorkerSupportRecommendationService recommendationService,
        WorkerSupportAiClient aiClient,
        WorkerWelfareAssistantLogRepository logRepository,
        ObjectMapper objectMapper
    ) {
        this.accessGuard = accessGuard;
        this.homeService = homeService;
        this.facilityService = facilityService;
        this.schemeService = schemeService;
        this.recommendationService = recommendationService;
        this.aiClient = aiClient;
        this.logRepository = logRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public WelfareAssistantQueryResponse query(
        Authentication authentication,
        String requestedWorkerId,
        WelfareAssistantQueryRequest request
    ) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        User operatorUser = (authentication.getPrincipal() instanceof UserPrincipal up) ? up.getUser() : null;

        String lang = normalizeLang(request.languageCode());
        Optional<AssignedSiteDto> siteOpt = homeService.resolveSelectedSite(worker);
        String siteLabel = siteOpt.map(s -> s.zoneName() + (s.pincode() != null ? " (" + s.pincode() + ")" : "")).orElse(null);
        String siteState = siteOpt.map(AssignedSiteDto::state).orElse(null);

        BigDecimal originLat = request.lat();
        BigDecimal originLng = request.lng();
        double radiusKm = request.radiusKm() != null ? request.radiusKm() : DEFAULT_CONTEXT_RADIUS_KM;

        NearbyFacilitiesResponse nearbyResp = facilityService.discoverNearby(
            authentication, requestedWorkerId, originLat, originLng, radiusKm,
            null, null, null, null, null, null, null, false
        );
        List<FacilityDto> safeFacilities = nearbyResp.facilities().stream()
            .filter(f -> f.verificationStatus() != FacilityVerificationStatus.FLAGGED_UNSAFE
                && f.verificationStatus() != FacilityVerificationStatus.OUT_OF_SERVICE)
            .toList();

        String stateCodeFilter = resolveStateCode(siteState);
        SchemeCatalogueResponse catalogue = schemeService.discoverSchemes(
            authentication, requestedWorkerId, null, stateCodeFilter, null, null, null, false, lang
        );
        List<GovernmentSchemeDto> activeSchemes = catalogue.schemes().stream()
            .filter(s -> s.schemeStatus() != SchemeStatus.CLOSED)
            .toList();

        WorkerRecommendationsResponse recResp = recommendationService.getRecommendations(
            authentication, requestedWorkerId, null, lang
        );
        Map<String, SchemeRecommendationDto> recMap = recResp.profileConsentGranted()
            ? recResp.recommendations().stream().collect(Collectors.toMap(
                SchemeRecommendationDto::schemeId, r -> r, (a, b) -> a))
            : Map.of();

        String firstName = extractFirstName(worker.getFullName());
        Optional<WorkerSupportAiClient.AiAssistantRawResult> aiOpt = aiClient.queryGroundedAssistant(
            request.queryText().trim(),
            lang,
            firstName,
            siteLabel,
            siteState,
            safeFacilities,
            activeSchemes,
            recMap
        );

        Map<String, FacilityDto> facilityById = safeFacilities.stream()
            .collect(Collectors.toMap(FacilityDto::id, f -> f, (a, b) -> a));
        Map<String, GovernmentSchemeDto> schemeById = activeSchemes.stream()
            .collect(Collectors.toMap(GovernmentSchemeDto::id, s -> s, (a, b) -> a));

        AssistantGroundingMode mode;
        String detectedIntent;
        String resolvedLang;
        String answerText;
        List<FacilityDto> citedFacilities;
        List<GovernmentSchemeDto> citedSchemes;
        List<AssistantSuggestedActionDto> actions;
        List<String> followUps;
        String disclaimer;

        if (aiOpt.isPresent()) {
            WorkerSupportAiClient.AiAssistantRawResult ai = aiOpt.get();
            mode = AssistantGroundingMode.AI_SERVICE_GROUNDED;
            detectedIntent = ai.detectedIntent();
            resolvedLang = normalizeLang(ai.languageCode());
            answerText = ai.answerText();
            citedFacilities = ai.citedFacilityIds().stream()
                .map(facilityById::get)
                .filter(Objects::nonNull)
                .toList();
            citedSchemes = ai.citedSchemeIds().stream()
                .map(schemeById::get)
                .filter(Objects::nonNull)
                .toList();
            actions = ai.suggestedActions();
            followUps = ai.followUpPrompts();
            disclaimer = ai.groundingDisclaimer() != null
                ? ai.groundingDisclaimer()
                : defaultDisclaimer(resolvedLang);
        } else {
            mode = AssistantGroundingMode.SPRING_DETERMINISTIC_FALLBACK;
            FallbackResult fallback = buildSpringFallback(
                request.queryText().trim(), lang, firstName, siteLabel, safeFacilities, activeSchemes, recMap
            );
            detectedIntent = fallback.detectedIntent();
            resolvedLang = lang;
            answerText = fallback.answerText();
            citedFacilities = fallback.citedFacilities();
            citedSchemes = fallback.citedSchemes();
            actions = fallback.actions();
            followUps = fallback.followUps();
            disclaimer = defaultDisclaimer(resolvedLang);
        }

        WorkerWelfareAssistantLog logEntity = new WorkerWelfareAssistantLog();
        logEntity.setWorker(worker);
        logEntity.setOperatorUser(operatorUser);
        logEntity.setLanguageCode(resolvedLang);
        logEntity.setQueryText(request.queryText().trim());
        logEntity.setDetectedIntent(detectedIntent);
        logEntity.setGroundingMode(mode);
        logEntity.setReferencedFacilityIdsJson(serializeList(citedFacilities.stream().map(FacilityDto::id).toList()));
        logEntity.setReferencedSchemeIdsJson(serializeList(citedSchemes.stream().map(GovernmentSchemeDto::id).toList()));
        logEntity.setResponseText(answerText);
        logEntity = logRepository.save(logEntity);

        return new WelfareAssistantQueryResponse(
            logEntity.getId(),
            detectedIntent,
            mode,
            resolvedLang,
            logEntity.getQueryText(),
            answerText,
            citedFacilities,
            citedSchemes,
            actions,
            followUps,
            disclaimer,
            logEntity.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<WelfareAssistantLogItemDto> getHistory(Authentication authentication, String requestedWorkerId) {
        Worker worker = accessGuard.resolveTargetWorker(authentication, requestedWorkerId);
        return logRepository.findByWorkerIdOrderByCreatedAtDesc(worker.getId(), PageRequest.of(0, 30))
            .stream()
            .map(l -> new WelfareAssistantLogItemDto(
                l.getId(),
                l.getDetectedIntent(),
                l.getGroundingMode(),
                l.getLanguageCode(),
                l.getQueryText(),
                l.getResponseText(),
                parseList(l.getReferencedFacilityIdsJson()),
                parseList(l.getReferencedSchemeIdsJson()),
                l.getCreatedAt()
            ))
            .toList();
    }

    private FallbackResult buildSpringFallback(
        String query,
        String lang,
        String firstName,
        String siteLabel,
        List<FacilityDto> facilities,
        List<GovernmentSchemeDto> schemes,
        Map<String, SchemeRecommendationDto> recMap
    ) {
        String q = query.toLowerCase(Locale.ROOT);
        String intent = detectIntent(q);

        List<FacilityDto> pickedFacilities = facilities.stream()
            .filter(f -> matchesFacilityIntent(f, intent, q))
            .limit(3)
            .toList();
        if (pickedFacilities.isEmpty() && intent.startsWith("NEARBY_")) {
            pickedFacilities = facilities.stream().limit(3).toList();
        }

        List<GovernmentSchemeDto> pickedSchemes = schemes.stream()
            .filter(s -> matchesSchemeIntent(s, intent, q, recMap.get(s.id())))
            .sorted(Comparator.comparingInt(s -> {
                SchemeRecommendationDto rec = recMap.get(s.id());
                if (rec != null && rec.eligibilityTier() == EligibilityTier.LIKELY_ELIGIBLE) return 0;
                if (rec != null && rec.eligibilityTier() == EligibilityTier.POTENTIALLY_ELIGIBLE) return 1;
                return 2;
            }))
            .limit(3)
            .toList();

        StringBuilder sb = new StringBuilder();
        List<AssistantSuggestedActionDto> actions = new ArrayList<>();

        if ("HEALTHCARE_EMERGENCY".equals(intent)) {
            sb.append(firstName).append(siteLabel != null ? " (" + siteLabel + ")" : "")
                .append(": Emergency helpline is 108 (Ambulance) or 112. Contact your site supervisor immediately.\n");
            actions.add(new AssistantSuggestedActionDto("Call Ambulance (108)", "PHONE_CALL", "tel:108"));
            actions.add(new AssistantSuggestedActionDto("Call Emergency (112)", "PHONE_CALL", "tel:112"));
        }

        if (!pickedFacilities.isEmpty()) {
            sb.append("Verified Nearby Facilities").append(siteLabel != null ? " (" + siteLabel + ")" : "").append(":\n");
            for (FacilityDto f : pickedFacilities) {
                sb.append("• ").append(f.name()).append(" (").append(f.facilityCode()).append(", ")
                    .append(f.ownershipType()).append(", ").append(f.verificationStatus()).append(")");
                if (f.distanceKm() != null) {
                    sb.append(String.format(" — %.2f km", f.distanceKm()));
                }
                if (f.priceRangeLabel() != null) {
                    sb.append(" | ").append(f.priceRangeLabel());
                }
                if (f.category() == FacilityCategory.ACCOMMODATION && !f.availabilityConfirmedByProvider()) {
                    sb.append(" (Availability not live-confirmed — contact directly)");
                }
                sb.append("\n");
            }
            actions.add(new AssistantSuggestedActionDto("Open Nearby Map", "INTERNAL_ROUTE", "/worker-support/nearby"));
        }

        if (!pickedSchemes.isEmpty()) {
            sb.append("Relevant Government Schemes:\n");
            for (GovernmentSchemeDto s : pickedSchemes) {
                SchemeRecommendationDto rec = recMap.get(s.id());
                sb.append("• ").append(s.schemeName()).append(" (").append(s.schemeCode());
                if (rec != null) {
                    sb.append(" | ").append(rec.eligibilityTier().name().replace('_', ' '));
                }
                sb.append(") — ").append(s.shortSummary()).append("\n");
                if (s.officialWebsiteUrl() != null && s.officialWebsiteUrl().startsWith("https://")) {
                    actions.add(new AssistantSuggestedActionDto(
                        "Official Portal: " + s.schemeCode(), "OFFICIAL_HTTPS_URL", s.officialWebsiteUrl()
                    ));
                }
            }
            actions.add(new AssistantSuggestedActionDto("Browse Schemes Catalogue", "INTERNAL_ROUTE", "/worker-support/schemes"));
        }

        if (pickedFacilities.isEmpty() && pickedSchemes.isEmpty()) {
            sb.append("No matching verified facilities or schemes matched directly in the current radius/filter context. Explore the Nearby Map or Government Schemes Catalogue directly.");
            actions.add(new AssistantSuggestedActionDto("Open Nearby Map", "INTERNAL_ROUTE", "/worker-support/nearby"));
            actions.add(new AssistantSuggestedActionDto("Browse Schemes Catalogue", "INTERNAL_ROUTE", "/worker-support/schemes"));
        }

        List<String> followUps = List.of(
            "Show affordable food and Amma canteens near site",
            "Find nearest government hospital and 108 emergency contact",
            "Which government schemes likely match my profile?",
            "Check safe drinking water kiosks and sanitation points"
        );

        return new FallbackResult(
            intent,
            sb.toString().trim(),
            pickedFacilities,
            pickedSchemes,
            actions,
            followUps
        );
    }

    private String detectIntent(String q) {
        if (q.contains("emergency") || q.contains("ambulance") || q.contains("hospital") || q.contains("clinic")
            || q.contains("injury") || q.contains("108") || q.contains("மருத்துவ") || q.contains("अस्पताल")
            || q.contains("ఆసుపత్రి") || q.contains("అత్యవసర") || q.contains("ಆಸ್ಪತ್ರೆ") || q.contains("ತುರ್ತು")
            || q.contains("ആശുപത്രി") || q.contains("അടിയന്തിര")) {
            return "HEALTHCARE_EMERGENCY";
        }
        if (q.contains("water") || q.contains("toilet") || q.contains("sanitation") || q.contains("rest area")
            || q.contains("தண்ணீர்") || q.contains("குடிநீர்") || q.contains("पानी") || q.contains("शौचालय")
            || q.contains("నీరు") || q.contains("తాగునీరు") || q.contains("ನೀರು") || q.contains("ಕುಡಿಯುವ")
            || q.contains("വെള്ളം") || q.contains("ശുചിമുറി")) {
            return "DRINKING_WATER_SANITATION";
        }
        if (q.contains("hostel") || q.contains("room") || q.contains("hotel") || q.contains("stay")
            || q.contains("dormitory") || q.contains("தங்கு") || q.contains("कमरा") || q.contains("वसति")
            || q.contains("వసతి") || q.contains("హాస్టల్") || q.contains("ವಸತಿ") || q.contains("ತಂಗಲು")
            || q.contains("താമസം") || q.contains("ഹോസ്റ്റൽ")) {
            return "NEARBY_ACCOMMODATION";
        }
        if (q.contains("food") || q.contains("meal") || q.contains("mess") || q.contains("canteen")
            || q.contains("tiffin") || q.contains("உணவ") || q.contains("खाना") || q.contains("भोजन")
            || q.contains("భోజనం") || q.contains("క్యాంటీన్") || q.contains("ಆಹಾರ") || q.contains("ಊಟ")
            || q.contains("ഭക്ഷണം") || q.contains("കാന്റീൻ")) {
            return "NEARBY_FOOD";
        }
        if (q.contains("school") || q.contains("scholarship") || q.contains("college") || q.contains("கல்வி")
            || q.contains("शिक्षा") || q.contains("छात्रवृत्ति") || q.contains("విద్య") || q.contains("స్కాలర్")
            || q.contains("ಶಿಕ್ಷಣ") || q.contains("ವಿದ್ಯಾರ್ಥಿ") || q.contains("വിദ്യാഭ്യാസം") || q.contains("സ്കോളർഷിപ്പ്")) {
            return "EDUCATION_SCHOLARSHIP";
        }
        if (q.contains("esevai") || q.contains("e-sevai") || q.contains("csc") || q.contains("ration")
            || q.contains("onorc") || q.contains("ரேஷன்") || q.contains("राशन")
            || q.contains("రేషన్") || q.contains("ಪಡಿತರ") || q.contains("റേഷൻ")) {
            return "CSC_ESEVAI_ASSISTANCE";
        }
        if (q.contains("scheme") || q.contains("benefit") || q.contains("eligible") || q.contains("eshram")
            || q.contains("tnuwwb") || q.contains("pension") || q.contains("pmay") || q.contains("housing")
            || q.contains("insurance") || q.contains("திட்டம்") || q.contains("योजना")
            || q.contains("పథకం") || q.contains("యోజన") || q.contains("ಯೋಜನೆ") || q.contains("ಪದ್ಧತಿ")
            || q.contains("പദ്ധതി")) {
            return "GOVT_SCHEME_ELIGIBILITY";
        }
        return "GENERAL_WELFARE_OVERVIEW";
    }

    private boolean matchesFacilityIntent(FacilityDto f, String intent, String query) {
        return switch (intent) {
            case "NEARBY_FOOD" -> f.category() == FacilityCategory.FOOD;
            case "NEARBY_ACCOMMODATION" -> f.category() == FacilityCategory.ACCOMMODATION;
            case "HEALTHCARE_EMERGENCY" -> f.category() == FacilityCategory.HEALTHCARE;
            case "DRINKING_WATER_SANITATION" ->
                f.category() == FacilityCategory.DRINKING_WATER || f.category() == FacilityCategory.SANITATION_REST;
            case "CSC_ESEVAI_ASSISTANCE" -> f.category() == FacilityCategory.GOVT_ASSISTANCE;
            case "EDUCATION_SCHOLARSHIP" -> f.category() == FacilityCategory.EDUCATION;
            default -> f.name().toLowerCase(Locale.ROOT).contains(query) || f.verificationStatus() == FacilityVerificationStatus.VERIFIED;
        };
    }

    private boolean matchesSchemeIntent(
        GovernmentSchemeDto s,
        String intent,
        String query,
        SchemeRecommendationDto rec
    ) {
        if ("NEARBY_FOOD".equals(intent) || "DRINKING_WATER_SANITATION".equals(intent)) {
            return false;
        }
        if (rec != null && rec.eligibilityTier() == EligibilityTier.NOT_ELIGIBLE) {
            return false;
        }
        if ("EDUCATION_SCHOLARSHIP".equals(intent)) {
            return s.category() == SchemeCategory.EDUCATION_SCHOLARSHIP;
        }
        if ("HEALTHCARE_EMERGENCY".equals(intent)) {
            return s.category() == SchemeCategory.HEALTHCARE_INSURANCE || s.category() == SchemeCategory.ACCIDENT_DISABILITY;
        }
        if ("NEARBY_ACCOMMODATION".equals(intent)) {
            return s.category() == SchemeCategory.HOUSING;
        }
        if ("CSC_ESEVAI_ASSISTANCE".equals(intent)) {
            return s.category() == SchemeCategory.CONSTRUCTION_WELFARE
                || s.category() == SchemeCategory.UNORGANISED_WELFARE
                || s.category() == SchemeCategory.FOOD_RATION;
        }
        String combined = (s.schemeName() + " " + s.shortSummary() + " " + s.category()).toLowerCase(Locale.ROOT);
        for (String tok : query.split("\\s+")) {
            if (tok.length() >= 3 && combined.contains(tok)) {
                return true;
            }
        }
        return "GOVT_SCHEME_ELIGIBILITY".equals(intent) || "GENERAL_WELFARE_OVERVIEW".equals(intent);
    }

    private String resolveStateCode(String stateName) {
        if (stateName == null || stateName.isBlank()) return null;
        String lower = stateName.toLowerCase(Locale.ROOT);
        if (lower.contains("tamil")) return "TN";
        if (lower.contains("karnataka")) return "KA";
        if (lower.contains("maharashtra")) return "MH";
        return null;
    }

    private String defaultDisclaimer(String lang) {
        if ("ta".equals(lang)) {
            return "InfraPulse சரிபார்க்கப்பட்ட வசதிகள் மற்றும் அரசு திட்டப் பட்டியலின் அடிப்படையில் மட்டுமே பதில் வழங்கப்பட்டது.";
        }
        if ("hi".equals(lang)) {
            return "यह उत्तर केवल InfraPulse में दर्ज सत्यापित सुविधाओं और सरकारी योजनाओं पर आधारित है।";
        }
        if ("te".equals(lang)) {
            return "ఈ సమాధానం InfraPulse లో నమోదైన ధృవీకరించబడిన సౌకర్యాలు మరియు ప్రభుత్వ పథకాల ఆధారంగా మాత్రమే ఇవ్వబడింది.";
        }
        if ("kn".equals(lang)) {
            return "ಈ ಉತ್ತರವನ್ನು InfraPulse ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿದ ಸೌಲಭ್ಯಗಳು ಮತ್ತು ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಆಧಾರದ ಮೇಲೆ ಮಾತ್ರ ನೀಡಲಾಗಿದೆ.";
        }
        if ("ml".equals(lang)) {
            return "ഈ മറുപടി InfraPulse-ൽ രേഖപ്പെടുത്തിയ സ്ഥിരീകരിച്ച സൗകര്യങ്ങളും സർക്കാർ പദ്ധതികളും അടിസ്ഥാനമാക്കി മാത്രമാണ് നൽകുന്നത്.";
        }
        return "Grounded strictly in verified InfraPulse facilities and catalogued government schemes. Never share Aadhaar OTPs or bank PINs; confirm official terms directly on .gov.in/.in portals.";
    }

    private String extractFirstName(String fullName) {
        if (fullName == null || fullName.isBlank()) return "Worker";
        String trimmed = fullName.trim();
        int sp = trimmed.indexOf(' ');
        return sp > 0 ? trimmed.substring(0, sp) : trimmed;
    }

    private String normalizeLang(String lang) {
        if (lang == null || lang.isBlank()) return "en";
        String norm = lang.trim().toLowerCase(Locale.ROOT);
        return SUPPORTED_LANGS.contains(norm) ? norm : "en";
    }

    private String serializeList(List<String> ids) {
        try {
            return objectMapper.writeValueAsString(ids != null ? ids : List.of());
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

    private record FallbackResult(
        String detectedIntent,
        String answerText,
        List<FacilityDto> citedFacilities,
        List<GovernmentSchemeDto> citedSchemes,
        List<AssistantSuggestedActionDto> actions,
        List<String> followUps
    ) {}
}
