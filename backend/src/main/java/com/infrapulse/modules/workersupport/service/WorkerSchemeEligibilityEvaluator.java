package com.infrapulse.modules.workersupport.service;

import com.infrapulse.modules.workersupport.dto.AssignedSiteDto;
import com.infrapulse.modules.workersupport.entity.GovernmentScheme;
import com.infrapulse.modules.workersupport.entity.WorkerSupportProfile;
import com.infrapulse.modules.workersupport.enums.EligibilityTier;
import com.infrapulse.modules.workersupport.enums.GovernmentLevel;
import com.infrapulse.modules.workersupport.enums.HousingSituation;
import com.infrapulse.modules.workersupport.enums.SchemeCategory;
import com.infrapulse.modules.workersupport.enums.SchemeStatus;
import com.infrapulse.modules.workertrust.entity.Worker;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Deterministic, rule-based eligibility evaluator for Government Welfare Schemes.
 * Never fabricates opaque AI percentages; always returns explicit matched rules,
 * missing requirements, and plain-language explanations tied to scheme guidelines.
 */
@Component
public class WorkerSchemeEligibilityEvaluator {

    public EvaluationResult evaluate(
        Worker worker,
        WorkerSupportProfile profile,
        AssignedSiteDto assignedSite,
        GovernmentScheme scheme
    ) {
        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();

        SchemeStatus status = scheme.getSchemeStatus();
        if (status == SchemeStatus.CLOSED) {
            missing.add("Scheme status is currently CLOSED in the catalogue.");
            return new EvaluationResult(
                EligibilityTier.NOT_ELIGIBLE,
                matched,
                missing,
                "Marked CLOSED. Check the official portal only to confirm if a replacement scheme has launched."
            );
        }
        if (status == SchemeStatus.PAUSED || status == SchemeStatus.UPCOMING || status == SchemeStatus.NEEDS_VERIFICATION) {
            missing.add("Scheme intake status is " + status.name().replace('_', ' ') + ".");
            return new EvaluationResult(
                EligibilityTier.CHECK_OFFICIAL_PORTAL,
                matched,
                missing,
                "Intake window is marked " + status.name() + ". Confirm current portal dates directly before applying."
            );
        }

        matched.add("Scheme status is ACTIVE in verified catalogue.");

        Integer ageYears = computeAgeYears(worker != null ? worker.getDateOfBirth() : null);
        String homeState = trimToNull(profile.getHomeState());
        String workState = trimToNull(profile.getCurrentState());
        if (workState == null && assignedSite != null) {
            workState = trimToNull(assignedSite.state());
        }

        if (scheme.getGovernmentLevel() == GovernmentLevel.STATE) {
            EvaluationResult stateCheck = checkStateApplicability(scheme, homeState, workState, matched, missing);
            if (stateCheck != null) {
                return stateCheck;
            }
        } else {
            matched.add("Central Government scheme applies nationwide across all Indian states.");
        }

        String url = scheme.getOfficialWebsiteUrl() != null
            ? scheme.getOfficialWebsiteUrl().toLowerCase(Locale.ROOT)
            : "";
        SchemeCategory category = scheme.getCategory();

        if (url.contains("eshram.gov.in") || category == SchemeCategory.UNORGANISED_WELFARE) {
            return evaluateEShram(worker, profile, ageYears, matched, missing);
        }
        if (url.contains("maandhan.in")) {
            return evaluatePmSym(profile, ageYears, matched, missing);
        }
        if (category == SchemeCategory.PENSION_SOCIAL_SECURITY) {
            return evaluateStateBoardPension(profile, ageYears, matched, missing);
        }
        if (category == SchemeCategory.HOUSING || url.contains("pmaymis.gov.in")) {
            return evaluateHousing(profile, matched, missing);
        }
        if (category == SchemeCategory.EDUCATION_SCHOLARSHIP) {
            return evaluateEducation(scheme, profile, matched, missing);
        }
        if (category == SchemeCategory.HEALTHCARE_INSURANCE) {
            return evaluateHealthcare(scheme, profile, url, matched, missing);
        }
        if (category == SchemeCategory.ACCIDENT_DISABILITY) {
            return evaluateAccidentInsurance(scheme, profile, ageYears, url, matched, missing);
        }
        if (category == SchemeCategory.FOOD_RATION) {
            return evaluateFoodRation(scheme, profile, homeState, workState, matched, missing);
        }
        if (category == SchemeCategory.MATERNITY_FAMILY) {
            return evaluateMaternity(profile, matched, missing);
        }
        if (category == SchemeCategory.SKILL_EMPLOYMENT) {
            return evaluateSkill(worker, profile, ageYears, matched, missing);
        }
        return evaluateConstructionBoard(scheme, profile, ageYears, matched, missing);
    }

    private EvaluationResult checkStateApplicability(
        GovernmentScheme scheme,
        String homeState,
        String workState,
        List<String> matched,
        List<String> missing
    ) {
        String targetCode = scheme.getStateCode() != null ? scheme.getStateCode().trim().toUpperCase(Locale.ROOT) : "";
        String targetName = scheme.getStateName() != null ? scheme.getStateName().trim().toLowerCase(Locale.ROOT) : "";

        boolean homeMatches = matchesState(homeState, targetCode, targetName);
        boolean workMatches = matchesState(workState, targetCode, targetName);

        if (workMatches || homeMatches) {
            matched.add("Applicable in " + scheme.getStateName() + " (matches declared "
                + (workMatches ? "worksite" : "home") + " state).");
            return null;
        }
        if (homeState == null && workState == null) {
            missing.add("Confirm residence or active worksite in " + scheme.getStateName() + ".");
            return null;
        }
        missing.add("State scheme restricted to " + scheme.getStateName()
            + " (profile states: home=" + orUnspecified(homeState) + ", site=" + orUnspecified(workState) + ").");
        return new EvaluationResult(
            EligibilityTier.NOT_ELIGIBLE,
            matched,
            missing,
            "Applies to workers residing or working in " + scheme.getStateName() + ", outside your recorded states."
        );
    }

    private EvaluationResult evaluateEShram(
        Worker worker,
        WorkerSupportProfile profile,
        Integer ageYears,
        List<String> matched,
        List<String> missing
    ) {
        if (ageYears != null) {
            if (ageYears < 16 || ageYears > 59) {
                missing.add("e-Shram eligibility requires worker age between 16 and 59 years (recorded: " + ageYears + ").");
                return new EvaluationResult(EligibilityTier.NOT_ELIGIBLE, matched, missing,
                    "Worker age falls outside e-Shram's 16–59 years window.");
            }
            matched.add("Age " + ageYears + " satisfies 16–59 years requirement.");
        } else {
            missing.add("Date of birth missing on worker profile; verify age 16–59 years.");
        }

        if (worker != null && worker.getJobRole() != null) {
            matched.add("Construction trade role (" + worker.getJobRole().replace('_', ' ') + ") falls under unorganised sector trades.");
        }

        if (Boolean.TRUE.equals(profile.getEshramRegistered())) {
            matched.add("Already marked registered on e-Shram portal.");
            return new EvaluationResult(
                EligibilityTier.CHECK_OFFICIAL_PORTAL,
                matched,
                missing,
                "Already enrolled in e-Shram; visit eshram.gov.in to update bank, skill, or current state migration details."
            );
        }

        checkBankAndAadhaar(profile, matched, missing, true);
        if (Boolean.FALSE.equals(profile.getBankAccountActive()) || Boolean.FALSE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.MISSING_REQUIREMENTS,
                matched,
                missing,
                "Eligible sector & age, but active bank account and Aadhaar-linked mobile/seeding are required before UAN generation."
            );
        }
        if (ageYears != null && Boolean.TRUE.equals(profile.getBankAccountActive()) && Boolean.TRUE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.LIKELY_ELIGIBLE,
                matched,
                missing,
                "Age, construction occupation, active bank account, and Aadhaar linkage match e-Shram UAN criteria (confirm non-EPFO/ESIC status on portal)."
            );
        }
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Likely meets e-Shram unorganised worker criteria; confirm age and Aadhaar-seeded bank readiness on portal."
        );
    }

    private EvaluationResult evaluateConstructionBoard(
        GovernmentScheme scheme,
        WorkerSupportProfile profile,
        Integer ageYears,
        List<String> matched,
        List<String> missing
    ) {
        if (ageYears != null) {
            if (ageYears < 18 || ageYears > 60) {
                missing.add("Construction Welfare Board registration covers ages 18–60 years (recorded: " + ageYears + ").");
                return new EvaluationResult(EligibilityTier.NOT_ELIGIBLE, matched, missing,
                    "Age outside state construction welfare board 18–60 registration window.");
            }
            matched.add("Age " + ageYears + " satisfies 18–60 years board requirement.");
        }

        matched.add("Employed in verified WorkerTrust construction workforce role.");
        checkBankAndAadhaar(profile, matched, missing, false);

        Boolean boardRegistered = "TN".equalsIgnoreCase(scheme.getStateCode())
            ? profile.getTnuwwbRegistered()
            : profile.getBocwRegistered();

        if (Boolean.TRUE.equals(boardRegistered)) {
            matched.add("Active state Construction Welfare Board registration declared.");
            if (Boolean.TRUE.equals(profile.getBankAccountActive()) && missing.isEmpty()) {
                return new EvaluationResult(
                    EligibilityTier.LIKELY_ELIGIBLE,
                    matched,
                    missing,
                    "State residency, age, active welfare board membership, and DBT bank account align with scheme rules."
                );
            }
            return new EvaluationResult(
                EligibilityTier.POTENTIALLY_ELIGIBLE,
                matched,
                missing,
                "Active board registration confirmed; ensure periodic renewal is live before claiming."
            );
        }

        if (Boolean.FALSE.equals(boardRegistered)) {
            missing.add("Active " + (scheme.getStateCode() != null ? scheme.getStateCode() : "State")
                + " Construction Workers Welfare Board registration card is required.");
            return new EvaluationResult(
                EligibilityTier.MISSING_REQUIREMENTS,
                matched,
                missing,
                "Must register on the official state welfare board portal (and maintain 90-day construction work proof where required) first."
            );
        }

        missing.add("Confirm whether you hold an active state Construction Workers Welfare Board ID.");
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Construction trade matches; confirm state board registration status to unlock DBT claims."
        );
    }

    private EvaluationResult evaluatePmSym(
        WorkerSupportProfile profile,
        Integer ageYears,
        List<String> matched,
        List<String> missing
    ) {
        if (ageYears == null) {
            missing.add("Date of birth missing; PM-SYM requires age between 18 and 40 years.");
        } else if (ageYears < 18 || ageYears > 40) {
            missing.add("PM-SYM enrollment age cap is 18–40 years (recorded age: " + ageYears + ").");
            return new EvaluationResult(
                EligibilityTier.NOT_ELIGIBLE,
                matched,
                missing,
                "PM-SYM pension enrollment is open strictly for workers aged 18–40 years."
            );
        } else {
            matched.add("Age " + ageYears + " is within PM-SYM 18–40 enrollment band.");
        }

        String income = trimToNull(profile.getAnnualIncomeBand());
        if ("ABOVE_3_LAKH".equalsIgnoreCase(income) || "1_2_TO_3_LAKH".equalsIgnoreCase(income)) {
            missing.add("PM-SYM requires monthly income ₹15,000 or less (<= ₹1.80 lakh/year).");
            return new EvaluationResult(
                EligibilityTier.NOT_ELIGIBLE,
                matched,
                missing,
                "Declared income band exceeds PM-SYM monthly income cap of ₹15,000."
            );
        } else if ("BELOW_1_LAKH".equalsIgnoreCase(income) || "1_TO_1_2_LAKH".equalsIgnoreCase(income)) {
            matched.add("Declared income band fits PM-SYM ₹15,000/month ceiling.");
        } else {
            missing.add("Declare household income band to verify monthly ₹15,000 cap.");
        }

        checkBankAndAadhaar(profile, matched, missing, true);
        if (Boolean.FALSE.equals(profile.getBankAccountActive()) || Boolean.FALSE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.MISSING_REQUIREMENTS,
                matched,
                missing,
                "Auto-debit savings/Jan-Dhan bank account and Aadhaar KYC are required for PM-SYM."
            );
        }
        if (ageYears != null
            && ("BELOW_1_LAKH".equalsIgnoreCase(income) || "1_TO_1_2_LAKH".equalsIgnoreCase(income))
            && Boolean.TRUE.equals(profile.getBankAccountActive())
            && Boolean.TRUE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.LIKELY_ELIGIBLE,
                matched,
                missing,
                "Age (18–40), income bracket, and Aadhaar-linked savings account meet PM-SYM enrollment rules (verify non-NPS/EPFO status)."
            );
        }
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Verify income below ₹15,000/month and non-taxpayer/non-EPFO status on maandhan.in."
        );
    }

    private EvaluationResult evaluateStateBoardPension(
        WorkerSupportProfile profile,
        Integer ageYears,
        List<String> matched,
        List<String> missing
    ) {
        if (ageYears == null) {
            missing.add("Verify senior citizen age criterion (60+ years).");
        } else if (ageYears < 60) {
            missing.add("Board old-age retirement pension begins at age 60 years (recorded age: " + ageYears + ").");
            return new EvaluationResult(
                EligibilityTier.NOT_ELIGIBLE,
                matched,
                missing,
                "Current age is below 60 years. Keep your TNCWWB registration renewed so you qualify upon turning 60."
            );
        } else {
            matched.add("Age " + ageYears + " meets 60+ retirement pension threshold.");
        }

        if (Boolean.FALSE.equals(profile.getTnuwwbRegistered())) {
            missing.add("Requires active/continuous TNCWWB registration until age 60.");
            return new EvaluationResult(
                EligibilityTier.MISSING_REQUIREMENTS,
                matched,
                missing,
                "TNCWWB pension claims require verified continuous registration history under TNCWWB."
            );
        } else if (Boolean.TRUE.equals(profile.getTnuwwbRegistered())) {
            matched.add("TNCWWB registration indicated on profile.");
        } else {
            missing.add("Confirm TNCWWB membership history.");
        }

        checkBankAndAadhaar(profile, matched, missing, false);
        if (ageYears != null && ageYears >= 60 && Boolean.TRUE.equals(profile.getTnuwwbRegistered()) && Boolean.TRUE.equals(profile.getBankAccountActive())) {
            return new EvaluationResult(
                EligibilityTier.LIKELY_ELIGIBLE,
                matched,
                missing,
                "Age 60+, TNCWWB membership, and bank passbook criteria satisfy Tamil Nadu pension claim prerequisites."
            );
        }
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Confirm live continuous TNCWWB membership status on tnuwwb.tn.gov.in."
        );
    }

    private EvaluationResult evaluateHousing(
        WorkerSupportProfile profile,
        List<String> matched,
        List<String> missing
    ) {
        HousingSituation housing = profile.getHousingSituation();
        if (housing == HousingSituation.OWN_HOUSE) {
            missing.add("Profile states you already own a house; PMAY-U requires no pucca house owned anywhere in India.");
            return new EvaluationResult(
                EligibilityTier.NOT_ELIGIBLE,
                matched,
                missing,
                "Applicants who already own a pucca house generally do not qualify for new PMAY-U beneficiary construction subsidy."
            );
        }
        if (housing == HousingSituation.RENTED
            || housing == HousingSituation.SITE_CAMP
            || housing == HousingSituation.HOMELESS_NEEDING_HOUSING) {
            matched.add("Housing need verified (" + housing.name().replace('_', ' ') + ").");
        } else {
            missing.add("Declare your current housing situation (rented / site camp / homeless).");
        }

        String income = trimToNull(profile.getAnnualIncomeBand());
        if ("BELOW_1_LAKH".equalsIgnoreCase(income)
            || "1_TO_1_2_LAKH".equalsIgnoreCase(income)
            || "1_2_TO_3_LAKH".equalsIgnoreCase(income)) {
            matched.add("Annual income aligns with PMAY EWS/LIG norm (<= ₹3 lakh EWS ceiling).");
        } else if ("ABOVE_3_LAKH".equalsIgnoreCase(income)) {
            missing.add("Annual income above ₹3 lakh requires verifying LIG/MIG category limits on PMAY-U 2.0.");
            return new EvaluationResult(
                EligibilityTier.CHECK_OFFICIAL_PORTAL,
                matched,
                missing,
                "EWS subsidy ends at ₹3 lakh/year; verify LIG/MIGUrban 2.0 thresholds directly on pmaymis.gov.in."
            );
        } else {
            missing.add("Declare annual income band to check EWS/LIG threshold.");
        }

        checkBankAndAadhaar(profile, matched, missing, true);
        if (housing != HousingSituation.UNDISCLOSED
            && income != null
            && Boolean.TRUE.equals(profile.getBankAccountActive())
            && Boolean.TRUE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.LIKELY_ELIGIBLE,
                matched,
                missing,
                "Unowned housing status, EWS income band, and Aadhaar-linked bank readiness align with PMAY-U / ARHC guidelines."
            );
        }
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Complete housing & income profile details and verify active Municipal / Urban Local Body demand survey."
        );
    }

    private EvaluationResult evaluateEducation(
        GovernmentScheme scheme,
        WorkerSupportProfile profile,
        List<String> matched,
        List<String> missing
    ) {
        if (Boolean.FALSE.equals(profile.getHasSchoolGoingChildren())) {
            missing.add("Profile indicates no dependent school or college-going children.");
            return new EvaluationResult(
                EligibilityTier.NOT_ELIGIBLE,
                matched,
                missing,
                "Educational scholarships apply only to dependent children currently enrolled in Classes 6–12, ITI, diploma, UG, or PG courses."
            );
        }
        if (Boolean.TRUE.equals(profile.getHasSchoolGoingChildren())) {
            matched.add("Household has school or college-going dependent children.");
        } else {
            missing.add("Indicate whether you have children enrolled in school, ITI, diploma, or college.");
        }

        boolean isTnState = scheme.getGovernmentLevel() == GovernmentLevel.STATE && "TN".equalsIgnoreCase(scheme.getStateCode());
        if (isTnState) {
            if (Boolean.FALSE.equals(profile.getTnuwwbRegistered())) {
                missing.add("Active TNCWWB membership card is mandatory before claiming child educational grants.");
                return new EvaluationResult(
                    EligibilityTier.MISSING_REQUIREMENTS,
                    matched,
                    missing,
                    "Register or renew TNCWWB membership first to unlock Class 6–12 and higher-education stipends."
                );
            }
            if (Boolean.TRUE.equals(profile.getTnuwwbRegistered())) {
                matched.add("TNCWWB active board registration indicated.");
            } else {
                missing.add("Confirm TNCWWB membership status.");
            }
        }

        checkBankAndAadhaar(profile, matched, missing, true);
        if (Boolean.TRUE.equals(profile.getHasSchoolGoingChildren())
            && (!isTnState || Boolean.TRUE.equals(profile.getTnuwwbRegistered()))
            && Boolean.TRUE.equals(profile.getBankAccountActive())) {
            return new EvaluationResult(
                EligibilityTier.LIKELY_ELIGIBLE,
                matched,
                missing,
                "Dependent student criteria" + (isTnState ? ", TNCWWB board membership," : "") + " and bank readiness satisfy scholarship rules (submit institute Bonafide on portal)."
            );
        }
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Verify child enrollment & Bonafide certificate readiness before claiming on portal."
        );
    }

    private EvaluationResult evaluateHealthcare(
        GovernmentScheme scheme,
        WorkerSupportProfile profile,
        String url,
        List<String> matched,
        List<String> missing
    ) {
        String income = trimToNull(profile.getAnnualIncomeBand());
        String ration = trimToNull(profile.getRationCardStatus());

        if (url.contains("cmchistn.com") || scheme.getGovernmentLevel() == GovernmentLevel.STATE) {
            if ("ABOVE_3_LAKH".equalsIgnoreCase(income) || "1_2_TO_3_LAKH".equalsIgnoreCase(income)) {
                missing.add("CMCHIS requires Tamil Nadu family annual income below ₹1,20,000 (certified by VAO).");
                return new EvaluationResult(
                    EligibilityTier.NOT_ELIGIBLE,
                    matched,
                    missing,
                    "Declared household income exceeds the ₹1,20,000 CMCHIS threshold."
                );
            }
            if ("BELOW_1_LAKH".equalsIgnoreCase(income) || "1_TO_1_2_LAKH".equalsIgnoreCase(income)) {
                matched.add("Income bracket within ₹1,20,000 annual ceiling.");
            } else {
                missing.add("Verify family income < ₹1,20,000 with VAO certificate.");
            }

            if (ration != null && !"NONE".equalsIgnoreCase(ration) && !"UNDISCLOSED".equalsIgnoreCase(ration)) {
                matched.add("Smart/Family ration card indicated (" + ration + ").");
            } else {
                missing.add("Tamil Nadu Smart Family Card is needed for CMCHIS enrollment.");
            }

            if (("BELOW_1_LAKH".equalsIgnoreCase(income) || "1_TO_1_2_LAKH".equalsIgnoreCase(income))
                && ration != null && !"NONE".equalsIgnoreCase(ration) && !"UNDISCLOSED".equalsIgnoreCase(ration)) {
                return new EvaluationResult(
                    EligibilityTier.LIKELY_ELIGIBLE,
                    matched,
                    missing,
                    "Tamil Nadu residency, income under ₹1.20 lakh, and family card meet CMCHIS norms (present VAO certificate at CMCHIS Kiosk)."
                );
            }
            return new EvaluationResult(
                EligibilityTier.POTENTIALLY_ELIGIBLE,
                matched,
                missing,
                "Confirm Smart Ration Card & VAO income certificate < ₹1.20 lakh for ₹5 lakh cashless coverage."
            );
        }

        // AB PM-JAY central check: always honest about official NHA beneficiary list check
        checkBankAndAadhaar(profile, matched, missing, true);
        if (ration != null && !"NONE".equalsIgnoreCase(ration) && !"UNDISCLOSED".equalsIgnoreCase(ration)) {
            matched.add("Family ration card recorded (" + ration + ") for PM-JAY lookup.");
        } else {
            missing.add("Check family eligibility on beneficiary.nha.gov.in using mobile/ration card.");
        }

        if (Boolean.FALSE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.MISSING_REQUIREMENTS,
                matched,
                missing,
                "Aadhaar e-KYC OTP verification is required to generate an Ayushman Card on beneficiary.nha.gov.in."
            );
        }
        return new EvaluationResult(
            EligibilityTier.CHECK_OFFICIAL_PORTAL,
            matched,
            missing,
            "PM-JAY inclusion depends on official NHA SECC/state database records — verify your family ID immediately at beneficiary.nha.gov.in."
        );
    }

    private EvaluationResult evaluateAccidentInsurance(
        GovernmentScheme scheme,
        WorkerSupportProfile profile,
        Integer ageYears,
        String url,
        List<String> matched,
        List<String> missing
    ) {
        if (Boolean.TRUE.equals(profile.getDisabilitySupportNeeded())) {
            matched.add("Profile flags disability / injury protection priority.");
        }

        if (url.contains("jansuraksha.in") || scheme.getGovernmentLevel() == GovernmentLevel.CENTRAL) {
            if (ageYears != null) {
                if (ageYears < 18 || ageYears > 70) {
                    missing.add("PMSBY requires age 18–70 years (recorded: " + ageYears + ").");
                    return new EvaluationResult(EligibilityTier.NOT_ELIGIBLE, matched, missing,
                        "Outside PMSBY's 18–70 years age criteria.");
                }
                matched.add("Age " + ageYears + " within 18–70 years PMSBY cover range.");
            }
            checkBankAndAadhaar(profile, matched, missing, true);
            if (Boolean.FALSE.equals(profile.getBankAccountActive()) || Boolean.FALSE.equals(profile.getAadhaarSeeded())) {
                return new EvaluationResult(
                    EligibilityTier.MISSING_REQUIREMENTS,
                    matched,
                    missing,
                    "PMSBY ₹2 lakh accident cover requires an active Aadhaar-KYC bank account for ₹20/year auto-debit."
                );
            }
            if (ageYears != null && Boolean.TRUE.equals(profile.getBankAccountActive()) && Boolean.TRUE.equals(profile.getAadhaarSeeded())) {
                return new EvaluationResult(
                    EligibilityTier.LIKELY_ELIGIBLE,
                    matched,
                    missing,
                    "Age and active Aadhaar-KYC savings account match PMSBY accidental death/disability cover requirements."
                );
            }
            return new EvaluationResult(
                EligibilityTier.POTENTIALLY_ELIGIBLE,
                matched,
                missing,
                "Check PMSBY auto-debit enrollment directly with your savings bank or jansuraksha.in."
            );
        }

        return evaluateConstructionBoard(scheme, profile, ageYears, matched, missing);
    }

    private EvaluationResult evaluateFoodRation(
        GovernmentScheme scheme,
        WorkerSupportProfile profile,
        String homeState,
        String workState,
        List<String> matched,
        List<String> missing
    ) {
        String ration = trimToNull(profile.getRationCardStatus());
        if (homeState != null && workState != null && !homeState.equalsIgnoreCase(workState)
            && scheme.getGovernmentLevel() == GovernmentLevel.CENTRAL) {
            matched.add("Migrant worker status (" + homeState + " -> " + workState + ") directly benefits from ONORC portability.");
        }

        if ("NONE".equalsIgnoreCase(ration)) {
            missing.add("Active Priority (PHH), Antyodaya (AAY), or State Smart Ration Card required.");
            return new EvaluationResult(
                EligibilityTier.MISSING_REQUIREMENTS,
                matched,
                missing,
                "Obtain or add your name to an active PHH/AAY/Smart Ration Card on your state PDS portal."
            );
        }
        if (ration != null && !"UNDISCLOSED".equalsIgnoreCase(ration)) {
            matched.add("Ration card category recorded (" + ration + ").");
        } else {
            missing.add("Select your current ration card status.");
        }

        checkBankAndAadhaar(profile, matched, missing, false);
        if (ration != null && !"UNDISCLOSED".equalsIgnoreCase(ration)
            && Boolean.TRUE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.LIKELY_ELIGIBLE,
                matched,
                missing,
                "Aadhaar-seeded ration card supports seamless subsidized grain collection at nearby Fair Price Shops."
            );
        }
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Ensure Aadhaar seeding on your family ration card to enable e-PoS biometric collection."
        );
    }

    private EvaluationResult evaluateMaternity(
        WorkerSupportProfile profile,
        List<String> matched,
        List<String> missing
    ) {
        matched.add("Unorganised worker maternity cash & nutrition benefit category.");
        checkBankAndAadhaar(profile, matched, missing, true);
        missing.add("Requires Mother & Child Protection (MCP) registration at local Anganwadi / PHC for pregnant mothers.");
        if (Boolean.FALSE.equals(profile.getBankAccountActive()) || Boolean.FALSE.equals(profile.getAadhaarSeeded())) {
            return new EvaluationResult(
                EligibilityTier.MISSING_REQUIREMENTS,
                matched,
                missing,
                "Aadhaar-seeded single bank/post office account is mandatory for PMMVY maternity cash transfers."
            );
        }
        return new EvaluationResult(
            EligibilityTier.CHECK_OFFICIAL_PORTAL,
            matched,
            missing,
            "Applies to pregnant & lactating mothers in unorganised households; confirm MCP card & eligibility at Anganwadi or pmmvy.wcd.gov.in."
        );
    }

    private EvaluationResult evaluateSkill(
        Worker worker,
        WorkerSupportProfile profile,
        Integer ageYears,
        List<String> matched,
        List<String> missing
    ) {
        if (ageYears != null) {
            if (ageYears < 15 || ageYears > 59) {
                missing.add("Skill India / RPL programs generally serve workers aged 18–59.");
                return new EvaluationResult(EligibilityTier.CHECK_OFFICIAL_PORTAL, matched, missing,
                    "Check current age criteria on skillindiadigital.gov.in for short-term trade courses.");
            }
            matched.add("Age " + ageYears + " within Skill India / RPL window.");
        }
        if (worker != null && worker.getJobRole() != null) {
            matched.add("Active construction trade (" + worker.getJobRole().replace('_', ' ')
                + ") matches Construction Sector Skill Council Recognition of Prior Learning (RPL).");
        }
        if (Boolean.TRUE.equals(profile.getAadhaarSeeded())) {
            matched.add("Aadhaar e-KYC readiness noted for Skill India Digital onboarding.");
            return new EvaluationResult(
                EligibilityTier.LIKELY_ELIGIBLE,
                matched,
                missing,
                "Working construction trade profile & Aadhaar KYC match free RPL / PMKVY skill certification criteria."
            );
        }
        missing.add("Complete Aadhaar mobile KYC on skillindiadigital.gov.in.");
        return new EvaluationResult(
            EligibilityTier.POTENTIALLY_ELIGIBLE,
            matched,
            missing,
            "Eligible for Construction RPL & upskilling courses; enroll with mobile & Aadhaar e-KYC."
        );
    }

    private void checkBankAndAadhaar(
        WorkerSupportProfile profile,
        List<String> matched,
        List<String> missing,
        boolean requireAadhaarSeeding
    ) {
        if (Boolean.TRUE.equals(profile.getBankAccountActive())) {
            matched.add("Active savings / DBT bank account available.");
        } else if (Boolean.FALSE.equals(profile.getBankAccountActive())) {
            missing.add("Active single or Jan Dhan bank account required for DBT disbursement.");
        } else {
            missing.add("Confirm whether you hold an active savings bank account.");
        }

        if (requireAadhaarSeeding) {
            if (Boolean.TRUE.equals(profile.getAadhaarSeeded())) {
                matched.add("Bank account is Aadhaar-seeded for Direct Benefit Transfer.");
            } else if (Boolean.FALSE.equals(profile.getAadhaarSeeded())) {
                missing.add("Link/seed your Aadhaar with your bank account for NPCI DBT payments.");
            } else {
                missing.add("Confirm Aadhaar seeding status of your bank account.");
            }
        }
    }

    private Integer computeAgeYears(LocalDate dob) {
        if (dob == null) return null;
        LocalDate now = LocalDate.now();
        if (dob.isAfter(now)) return null;
        return Period.between(dob, now).getYears();
    }

    private boolean matchesState(String candidate, String targetCode, String targetName) {
        if (candidate == null || candidate.isBlank()) {
            return false;
        }
        String norm = candidate.trim().toLowerCase(Locale.ROOT);
        if (!targetCode.isEmpty() && norm.equalsIgnoreCase(targetCode)) {
            return true;
        }
        return !targetName.isEmpty() && (norm.equals(targetName) || norm.contains(targetName) || targetName.contains(norm));
    }

    private String trimToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    private String orUnspecified(String val) {
        return val != null ? val : "unspecified";
    }

    public record EvaluationResult(
        EligibilityTier eligibilityTier,
        List<String> matchedRules,
        List<String> missingRequirements,
        String ruleExplanation
    ) {}
}
