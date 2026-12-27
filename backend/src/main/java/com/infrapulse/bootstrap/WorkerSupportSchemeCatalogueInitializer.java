package com.infrapulse.bootstrap;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.workersupport.entity.GovernmentScheme;
import com.infrapulse.modules.workersupport.entity.GovernmentSchemeTranslation;
import com.infrapulse.modules.workersupport.entity.GovernmentSchemeVersion;
import com.infrapulse.modules.workersupport.enums.*;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeRepository;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeTranslationRepository;
import com.infrapulse.modules.workersupport.repository.GovernmentSchemeVersionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Seeds verified Central & State Government Welfare Schemes across all 10 categories
 * using official HTTPS portals verified during Phase 5 portal inspection.
 */
@Component
public class WorkerSupportSchemeCatalogueInitializer {

    private static final Logger log = LoggerFactory.getLogger(WorkerSupportSchemeCatalogueInitializer.class);

    private final GovernmentSchemeRepository schemeRepository;
    private final GovernmentSchemeVersionRepository versionRepository;
    private final GovernmentSchemeTranslationRepository translationRepository;
    private final ObjectMapper objectMapper;

    public WorkerSupportSchemeCatalogueInitializer(
        GovernmentSchemeRepository schemeRepository,
        GovernmentSchemeVersionRepository versionRepository,
        GovernmentSchemeTranslationRepository translationRepository,
        ObjectMapper objectMapper
    ) {
        this.schemeRepository = schemeRepository;
        this.versionRepository = versionRepository;
        this.translationRepository = translationRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public int seedIfEmpty(User admin) {
        List<SeedSpec> specs = List.of(
            new SeedSpec(
                "e-Shram National Unorganised Worker Registration & Welfare Portal",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Ministry of Labour & Employment, Government of India",
                SchemeCategory.UNORGANISED_WELFARE,
                "Free national Universal Account Number (UAN) registration connecting construction and unorganised workers to social security portability, skill portals, and state welfare boards.",
                "Issues a permanent e-Shram UAN card enabling benefit portability across states, BoCW linkage, and Skill India Digital access.",
                "Zero registration fee on official self-service portal; links eligible workers to Central & State social security benefits.",
                "Unorganised / construction workers aged 16–59 years, not covered under EPFO/ESIC, with an active bank account and Aadhaar-linked mobile.",
                List.of("Aadhaar card", "Aadhaar-linked active mobile number for OTP", "Active savings bank account IFSC & number", "Occupation / NCO trade classification"),
                List.of("Open eshram.gov.in or visit nearest CSC / e-Sevai centre.", "Enter Aadhaar-linked mobile number and verify OTP.", "Verify demographic & bank account details and select construction NCO trade.", "Download free UAN e-Shram digital card."),
                "https://eshram.gov.in/",
                "https://eshram.gov.in/",
                "14434 (Toll-Free e-Shram Helpdesk)",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "Ministry of Labour & Employment (https://www.labour.gov.in/) & e-Shram Portal",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "இ-ஷ்ரம் (e-Shram) அமைப்புசாரா தொழிலாளர் தேசிய பதிவு",
                        "கட்டுமானம் மற்றும் அமைப்புசாரா தொழிலாளர்களுக்கான இலவச தேசிய UAN அடையாள அட்டை மற்றும் சமூக பாதுகாப்பு நலத்திட்ட இணைப்பு.",
                        "மாநிலம் விட்டு மாநிலம் செல்லும் தொழிலாளர்களுக்கும் நல வாரிய சலுகைகள் தொடர நிரந்தர UAN அட்டை வழங்கப்படுகிறது.",
                        "16–59 வயதுடைய EPFO/ESIC அல்லாத கட்டுமானத் தொழிலாளர்கள் ஆதார் இணைக்கப்பட்ட அலைபேசி மற்றும் வங்கி கணக்குடன் பதிவு செய்யலாம்.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "hi",
                        "ई-श्रम (e-Shram) राष्ट्रीय असंगठित श्रमिक पंजीकरण पोर्टल",
                        "निर्माण और असंगठित श्रमिकों के लिए निःशुल्क राष्ट्रीय UAN कार्ड और सामाजिक सुरक्षा योजनाओं से जुड़ाव।",
                        "स्थायी UAN कार्ड द्वारा राज्यों के बीच लाभ पोर्टेबिलिटी, BOCW समन्वय और कौशल विकास सेवाएं।",
                        "16–59 वर्ष के असंगठित/निर्माण श्रमिक (EPFO/ESIC से बाहर) आधार-लिंक्ड मोबाइल व सक्रिय बैंक खाते के साथ पात्र।",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "te",
                        "ఈ-శ్రమ్ (e-Shram) జాతీయ అసంఘటిత కార్మిక నమోదు పోర్టల్",
                        "నిర్మాణ మరియు అసంఘటిత కార్మికుల కోసం ఉచిత జాతీయ UAN కార్డు మరియు సామాజిక భద్రతా పథకాల అనుసంధానం.",
                        "రాష్ట్రాల మధ్య ప్రయోజన పోర్టబిలిటీ మరియు BOCW సంక్షేమ సేవల కోసం శాశ్వత e-Shram UAN కార్డు.",
                        "EPFO/ESIC పరిధిలో లేని 16–59 ఏళ్ల కార్మికులు ఆధార్-లింక్డ్ మొబైల్ మరియు బ్యాంకు ఖాతాతో నమోదు చేయవచ్చు.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "kn",
                        "ಇ-ಶ್ರಮ್ (e-Shram) ರಾಷ್ಟ್ರೀಯ ಅಸಂಘಟಿತ ಕಾರ್ಮಿಕರ ನೋಂದಣಿ",
                        "ನಿರ್ಮಾಣ ಮತ್ತು ಅಸಂಘಟಿತ ಕಾರ್ಮಿಕರಿಗೆ ಉಚಿತ ರಾಷ್ಟ್ರೀಯ UAN ಕಾರ್ಡ್ ಮತ್ತು ಸಾಮಾಜಿಕ ಭದ್ರತಾ ಯೋಜನೆಗಳ ಸಂಪರ್ಕ.",
                        "ರಾಜ್ಯಗಳ ನಡುವೆ ಕಲ್ಯಾಣ ಸೌಲಭ್ಯಗಳ ಪೋರ್ಟಬಿಲಿಟಿ ಮತ್ತು BOCW ನೋಂದಣಿಗಾಗಿ ಶಾಶ್ವತ UAN ಕಾರ್ಡ್.",
                        "16–59 ವಯಸ್ಸಿನ EPFO/ESIC ಹೊರಗಿನ ಕಾರ್ಮಿಕರು ಆಧಾರ್ ಲಿಂಕ್ಡ್ ಮೊಬೈಲ್ ಮತ್ತು ಬ್ಯಾಂಕ್ ಖಾತೆಯೊಂದಿಗೆ ಅರ್ಹರು.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "ml",
                        "ഇ-ശ്രം (e-Shram) ദേശീയ അസംഘടിത തൊഴിലാളി രജിസ്ട്രേഷൻ",
                        "നിർമ്മാണ-അസംഘടിത തൊഴിലാളികൾക്ക് സൗജന്യ ദേശീയ UAN കാർഡും സാമൂഹിക സുരക്ഷാ പദ്ധതി ബന്ധിപ്പിക്കലും.",
                        "സംസ്ഥാനങ്ങൾക്കിടയിൽ ആനുകൂല്യ പോർട്ടബിലിറ്റിയും BOCW സേവനങ്ങളും ലഭിക്കാൻ സ്ഥിരമായ UAN കാർഡ്.",
                        "EPFO/ESIC ഇല്ലാത്ത 16–59 വയസ്സുള്ള തൊഴിലാളികൾക്ക് ആധാർ-ബന്ധിത മൊബൈലും ബാങ്ക് അക്കൗണ്ടും വഴി അപേക്ഷിക്കാം.",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "Tamil Nadu Construction Workers Welfare Board (TNCWWB) Membership & Direct Benefits",
                GovernmentLevel.STATE, "TN", "Tamil Nadu",
                "Department of Labour Welfare and Skill Development, Government of Tamil Nadu",
                SchemeCategory.CONSTRUCTION_WELFARE,
                "Core Tamil Nadu state board registration providing construction workers access to pension, maternity, marriage, tool-kit, accident relief, housing and scholarship DBT grants.",
                "Covers registered construction & manual workers across Tamil Nadu with Direct Benefit Transfer welfare claims under TNCWWB / TNUWWB.",
                "Statutory DBT welfare benefits as notified by Tamil Nadu Construction Workers Welfare Board (registration & 5-year renewal active).",
                "Workers engaged in building or construction work in Tamil Nadu aged 18–60 years with valid active TNCWWB membership card.",
                List.of("Smart Family / Ration Card", "TNCWWB Registration ID card", "Employer / Site trade work experience declaration", "Active Bank Passbook with MICR & IFSC", "Aadhaar verification at e-Sevai / online"),
                List.of("Register or renew membership online at tnuwwb.tn.gov.in or via Tamil Nadu e-Sevai centre.", "Keep 5-year renewal status live before submitting benefit claims.", "Upload supporting certificates on TNCWWB portal and track DBT approval status via SMS/app."),
                "https://tnuwwb.tn.gov.in/",
                "https://www.tnesevai.tn.gov.in/",
                "1800-425-3993 / TN Labour Dept Helpline",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "Tamil Nadu Unorganised Workers Welfare Board (https://tnuwwb.tn.gov.in/) & Dept. of Labour Welfare (https://www.tn.gov.in/department/19)",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "தமிழ்நாடு கட்டுமானத் தொழிலாளர்கள் நல வாரியம் (TNCWWB) பதிவு மற்றும் நலத்திட்டங்கள்",
                        "தமிழ்நாடு கட்டுமானத் தொழிலாளர்களுக்கு ஓய்வூதியம், கல்வி, திருமணம், வீட்டு வசதி மற்றும் விபத்து நிவாரண நேரடி வங்கி உதவித் திட்டம்.",
                        "பதிவு செய்த கட்டுமானத் தொழிலாளர்களுக்கு அரசு விதிகளின்படி நேரடி வங்கி பரிமாற்றம் (DBT) மூலம் நல உதவிகள் வழங்கப்படும்.",
                        "தமிழ்நாட்டில் கட்டுமானப் பணியில் ஈடுபட்டுள்ள 18–60 வயதுடைய, புதுப்பிக்கப்பட்ட TNCWWB அடையாள அட்டை பெற்ற தொழிலாளர்கள்.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "hi",
                        "तमिलनाडु निर्माण श्रमिक कल्याण बोर्ड (TNCWWB) पंजीकरण एवं प्रत्यक्ष लाभ",
                        "तमिलनाडु के पंजीकृत निर्माण श्रमिकों के लिए पेंशन, शिक्षा, विवाह, आवास और दुर्घटना राहत DBT सहायता।",
                        "सक्रिय पंजीकरण वाले श्रमिकों को निर्धारित बोर्ड दरों के अनुसार सीधे बैंक खाते में कल्याण अनुदान।",
                        "तमिलनाडु में 18–60 वर्ष के निर्माण कार्य में कार्यरत तथा सक्रिय/नवीनीकृत TNCWWB कार्डधारक श्रमिक।",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "TNCWWB Old-Age & Family Pension Scheme for Registered Construction Workers",
                GovernmentLevel.STATE, "TN", "Tamil Nadu",
                "Tamil Nadu Construction Workers Welfare Board (TNCWWB)",
                SchemeCategory.PENSION_SOCIAL_SECURITY,
                "Regular monthly retirement pension for Tamil Nadu registered construction workers aged 60+ along with eligible family pension provisions.",
                "Provides steady post-retirement monthly income directly into the bank account of senior construction workers and surviving spouses.",
                "Monthly statutory pension & family pension rates notified by Government of Tamil Nadu (DBT via TNCWWB).",
                "Registered TNCWWB worker with continuous live registration until reaching age 60 years; family pension available to eligible nominees on member demise.",
                List.of("TNCWWB Registration ID card", "Proof of Age (60+ completed)", "Bank passbook copy (active single/joint account)", "Annual life certificate / renewal proof"),
                List.of("Ensure TNCWWB membership is continuously active without lapsed renewal.", "Submit Pension Claim on tnuwwb.tn.gov.in or at nearest e-Sevai / Labour Welfare office.", "Collect sanction acknowledgment and verify DBT transfer."),
                "https://tnuwwb.tn.gov.in/",
                "https://tnuwwb.tn.gov.in/",
                "1800-425-3993",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "TNCWWB Welfare Scheme Schedule (https://tnuwwb.tn.gov.in/)",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "TNCWWB 60 வயதுக்கு மேற்பட்ட கட்டுமானத் தொழிலாளர் மாதாந்திர மற்றும் குடும்ப ஓய்வூதியம்",
                        "60 வயது நிறைவடைந்த பதிவு பெற்ற கட்டுமானத் தொழிலாளர்களுக்கு மாதாந்திர ஓய்வூதியம் மற்றும் குடும்ப ஓய்வூதிய உதவி.",
                        "மூத்த கட்டுமானத் தொழிலாளர்களின் வங்கிக் கணக்கிற்கு நேரடியாக மாதாந்திர ஓய்வூதியம் செலுத்தப்படும்.",
                        "60 வயது நிறைவடைந்த மற்றும் தொடர்ந்து புதுப்பிக்கப்பட்ட TNCWWB பதிவு வைத்திருக்கும் தொழிலாளர்கள்.",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "TNCWWB Children Educational Assistance & Girl Child Stipend",
                GovernmentLevel.STATE, "TN", "Tamil Nadu",
                "Tamil Nadu Construction Workers Welfare Board (TNCWWB)",
                SchemeCategory.EDUCATION_SCHOLARSHIP,
                "Annual education grants and stipends for children of registered Tamil Nadu construction workers studying from Class 6 through UG/PG, ITI, Diploma & Professional courses.",
                "Supports school students (special provisions for girl children in Classes 10–12), polytechnic, ITI, graduate, and postgraduate studies.",
                "Annual course-wise grant credited via DBT per TNCWWB notified educational table (check active academic circular).",
                "Parent must hold an active/live TNCWWB registration card; up to eligible dependent children studying in recognized schools/colleges.",
                List.of("Valid TNCWWB Membership Card", "Bonafide Student Certificate from School / College / ITI Principal", "Previous Academic Marksheet", "Worker / Student Bank Passbook", "Ration / Smart Family Card"),
                List.of("Obtain Bonafide certificate from school or college head.", "Log into tnuwwb.tn.gov.in or visit Tamil Nadu e-Sevai centre within academic claim window.", "Upload bonafide & bank details and track claim receipt."),
                "https://tnuwwb.tn.gov.in/",
                "https://www.tnesevai.tn.gov.in/",
                "1800-425-3993",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "TNCWWB Educational Assistance Guidelines (https://tnuwwb.tn.gov.in/)",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "TNCWWB தொழிலாளர் குழந்தைகள் கல்வி உதவித்தொகை (6-ஆம் வகுப்பு முதல் பட்டப்படிப்பு வரை)",
                        "கட்டுமானத் தொழிலாளர் குழந்தைகளின் பள்ளி, ஐடிஐ, டிப்ளமோ, இளங்கலை மற்றும் முதுகலை கல்விக்கான வருடாந்திர உதவித்தொகை.",
                        "பெண் குழந்தைகள் மற்றும் தொழில்நுட்பக் கல்வி பயிலும் மாணவர்களுக்கு நேரடி வங்கி கல்வி உதவி வழங்கப்படும்.",
                        "புதுப்பிக்கப்பட்ட TNCWWB உறுப்பினர் அட்டை பெற்ற தொழிலாளர்களின் அங்கீகரிக்கப்பட்ட கல்வி நிறுவன மாணவர்கள்.",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "TNCWWB Workplace Accident Relief, Disability & Housing Support",
                GovernmentLevel.STATE, "TN", "Tamil Nadu",
                "Tamil Nadu Construction Workers Welfare Board (TNCWWB)",
                SchemeCategory.ACCIDENT_DISABILITY,
                "Accidental death relief, disability pension/support, natural death & funeral aid, and Tamil Nadu construction worker housing assistance under TNCWWB.",
                "Provides rapid financial protection to construction workers in case of worksite accidental injury/disability and subsidized housing support for eligible live members.",
                "Notified statutory relief & housing subsidy per official TNCWWB schedule; emergency workplace injuries qualify immediately during active membership.",
                "Active TNCWWB registered worker (or nominee/legal heir in death claims) with medical board disability certificate or police FIR/hospital record where applicable.",
                List.of("TNCWWB Registration ID card", "Hospital discharge summary / Accident FIR / Medical Disability Certificate", "Bank account details & Ration card", "Housing land/patta document (only for housing grant claims)"),
                List.of("Report workplace accident immediately to site supervisor and Labour Welfare Officer.", "Submit claim through tnuwwb.tn.gov.in or District Labour Welfare Board Social Security Office.", "Verify beneficiary bank transfer."),
                "https://tnuwwb.tn.gov.in/",
                "https://www.tn.gov.in/department/19",
                "1800-425-3993 / 108 Emergency",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "TNCWWB Social Security Relief & Housing Schedule (https://tnuwwb.tn.gov.in/)",
                List.of()
            ),
            new SeedSpec(
                "Pradhan Mantri Shram Yogi Maan-Dhan (PM-SYM) Pension Yojana",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Ministry of Labour & Employment, Government of India",
                SchemeCategory.PENSION_SOCIAL_SECURITY,
                "Voluntary contributory national pension scheme assuring ₹3,000 minimum monthly pension after age 60 for unorganised and construction workers with matched Central Government contribution.",
                "50:50 matching government contribution every month alongside subscriber's age-based monthly contribution (starting ₹55/month at age 18).",
                "Assured ₹3,000/month minimum pension from age 60; 50% family pension to spouse after subscriber's demise.",
                "Unorganised workers (including construction workers) aged 18–40 years with monthly income ₹15,000 or less, not covered under NPS/ESIC/EPFO and not an income tax payer.",
                List.of("Aadhaar card", "Savings Bank Account or Jan Dhan account with IFSC", "e-Shram UAN (recommended for fast onboarding)", "Initial contribution auto-debit consent"),
                List.of("Visit nearest CSC / e-Sevai centre or open maandhan.in self-enrollment portal.", "Authenticate via Aadhaar + mobile OTP and enter e-Shram UAN if registered.", "Sign auto-debit mandate for monthly age-bracket contribution and download PM-SYM card."),
                "https://maandhan.in/",
                "https://maandhan.in/",
                "1800-267-6888",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "PM-SYM Portal (https://maandhan.in/) & Ministry of Labour (https://www.labour.gov.in/)",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "பிரதமர் ஸ்ரம் யோகி மான்-தன் (PM-SYM) ₹3,000 ஓய்வூதியத் திட்டம்",
                        "18–40 வயது அமைப்புசாரா தொழிலாளர்களுக்கு 60 வயதுக்குப் பிறகு மாதம் ₹3,000 உறுதி செய்யப்பட்ட ஓய்வூதியம்.",
                        "தொழிலாளி செலுத்தும் மாதாந்திர பங்கிற்கு சமமாக மத்திய அரசும் பங்களிக்கும்.",
                        "மாத வருமானம் ₹15,000 அல்லது குறைவாக உள்ள 18–40 வயது கட்டுமானத் தொழிலாளர்கள்.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "hi",
                        "प्रधानमंत्री श्रम योगी मान-धन (PM-SYM) पेंशन योजना",
                        "18–40 वर्ष के असंगठित एवं निर्माण श्रमिकों के लिए 60 वर्ष की आयु के बाद न्यूनतम ₹3,000 मासिक पेंशन।",
                        "श्रमिक के मासिक अंशदान के बराबर केंद्र सरकार का 50% योगदान और जीवनसाथी को 50% पारिवारिक पेंशन।",
                        "18–40 वर्ष आयु, मासिक आय ₹15,000 या कम, तथा EPFO/ESIC/NPS के बाहर कार्यरत श्रमिक।",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "te",
                        "ప్రధాన మంత్రి శ్రమ యోగి మాన్-ధన్ (PM-SYM) పింఛను పథకం",
                        "18–40 ఏళ్ల అసంఘటిత మరియు నిర్మాణ కార్మికులకు 60 ఏళ్ల తర్వాత కనీసం నెలకు ₹3,000 పింఛను.",
                        "కార్మికుడి నెలవారీ వాటాకు సమానంగా కేంద్ర ప్రభుత్వం 50% జమ చేస్తుంది.",
                        "18–40 ఏళ్ల వయసు, నెలవారీ ఆదాయం ₹15,000 లోపు, EPFO/ESIC/NPS పరిధిలో లేని కార్మికులు.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "kn",
                        "ಪ್ರಧಾನಮಂತ್ರಿ ಶ್ರಮ ಯೋಗಿ ಮಾನ್-ಧನ್ (PM-SYM) ಪಿಂಚಣಿ ಯೋಜನೆ",
                        "18–40 ವಯಸ್ಸಿನ ಅಸಂಘಟಿತ ಮತ್ತು ನಿರ್ಮಾಣ ಕಾರ್ಮಿಕರಿಗೆ 60 ವರ್ಷದ ನಂತರ ತಿಂಗಳಿಗೆ ಕನಿಷ್ಠ ₹3,000 ಪಿಂಚಣಿ.",
                        "ಕಾರ್ಮಿಕರ ಮಾಸಿಕ ಪಾಲಿಗೆ ಸಮಾನವಾಗಿ ಕೇಂದ್ರ ಸರ್ಕಾರ 50% ಕೊಡುಗೆ ನೀಡುತ್ತದೆ.",
                        "18–40 ವಯಸ್ಸು, ತಿಂಗಳ ಆದಾಯ ₹15,000 ಅಥವಾ ಕಡಿಮೆ, EPFO/ESIC/NPS ಹೊರಗಿನ ಕಾರ್ಮಿಕರು.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "ml",
                        "പ്രധാനമന്ത്രി ശ്രം യോഗി മാൻ-ധൻ (PM-SYM) പെൻഷൻ പദ്ധതി",
                        "18–40 വയസ്സുള്ള അസംഘടിത, നിർമ്മാണ തൊഴിലാളികൾക്ക് 60 വയസ്സിനു ശേഷം പ്രതിമാസം ₹3,000 ഉറപ്പുള്ള പെൻഷൻ.",
                        "തൊഴിലാളിയുടെ പ്രതിമാസ വിഹിതത്തിന് തുല്യമായി കേന്ദ്ര സർക്കാരും 50% വിഹിതം നൽകുന്നു.",
                        "18–40 വയസ്സ്, മാസവരുമാനം ₹15,000-ൽ താഴെ, EPFO/ESIC/NPS ഇല്ലാത്ത തൊഴിലാളികൾ.",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "Pradhan Mantri Awas Yojana — Urban (PMAY-U / Urban 2.0) Housing Assistance",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Ministry of Housing and Urban Affairs (MoHUA), Government of India",
                SchemeCategory.HOUSING,
                "Affordable urban housing subsidy and credit-linked/beneficiary-led construction support for Economically Weaker Section (EWS) and Low-Income urban families, including migrant construction workers.",
                "Supports Beneficiary-Led Construction (BLC), Affordable Housing in Partnership (AHP), and Affordable Rental Housing Complexes for urban migrant workers.",
                "Central & State financial assistance / interest subsidy subject to EWS/LIG income norms verified via Urban Local Body / MIS portal.",
                "Urban households without a pucca house anywhere in India belonging to EWS (annual income up to ₹3 lakh) or LIG norms; special focus includes migrant workers and sanitation workers.",
                List.of("Aadhaar details of family members", "Income proof / EWS self-declaration as per state rules", "Bank account details (active)", "Land ownership / allotment document (for BLC) or Urban Local Body survey ID"),
                List.of("Verify current Urban 2.0 application window on pmaymis.gov.in.", "Submit citizen demand survey online or via Urban Local Body / Municipal Office / CSC.", "Track assessment status via PMAY-U MIS portal using assessment ID."),
                "https://pmaymis.gov.in/",
                "https://pmaymis.gov.in/",
                "1800-11-6163 (PMAY-U Helpline)",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "Ministry of Housing & Urban Affairs PMAY-U Portal (https://pmaymis.gov.in/)",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "பிரதமர் ஆவாஸ் யோஜனா — நகர்ப்புறம் (PMAY-U) வீட்டு வசதித் திட்டம்",
                        "சொந்தமாக கான்கிரீட் வீடு இல்லாத நகர்ப்புற மற்றும் புலம்பெயர் கட்டுமானத் தொழிலாளர்களுக்கு வீட்டு மானியம்.",
                        "குறைந்த வருமானக் குடும்பங்களுக்கு (EWS/LIG) வீடு கட்ட அல்லது மலிவு வாடகை குடியிருப்பு சலுகைகள்.",
                        "இந்தியாவில் எங்கும் சொந்த கான்கிரீட் வீடு இல்லாத நகர்ப்புற EWS/LIG குடும்பங்கள்.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "hi",
                        "प्रधानमंत्री आवास योजना — शहरी (PMAY-U / Urban 2.0) आवास सहायता",
                        "बिना पक्के मकान वाले शहरी EWS/LIG परिवारों और प्रवासी निर्माण श्रमिकों के लिए आवास सब्सिडी एवं किराया आवास सहायता।",
                        "लाभार्थी-आधारित निर्माण (BLC), किफायती भागीदारी आवास और प्रवासी श्रमिक किराया परिसरों का लाभ।",
                        "भारत में कहीं भी पक्का घर न रखने वाले शहरी EWS (₹3 लाख तक आय) या LIG परिवार।",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "te",
                        "ప్రధాన మంత్రి ఆవాస్ యోజన — పట్టణ (PMAY-U) గృహ నిర్మాణ సహాయం",
                        "సొంత పక్కా ఇల్లు లేని పట్టణ పేద కుటుంబాలు మరియు వలస నిర్మాణ కార్మికులకు గృహ నిర్మాణ సబ్సిడీ.",
                        "లబ్ధిదారుల ఆధారిత గృహ నిర్మాణం (BLC) మరియు అద్దె గృహాల సదుపాయం.",
                        "భారతదేశంలో ఎక్కడా పక్కా ఇల్లు లేని పట్టణ EWS/LIG కుటుంబాలు.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "kn",
                        "ಪ್ರಧಾನಮಂತ್ರಿ ಆವಾಸ್ ಯೋಜನೆ — ನಗರ (PMAY-U) ವಸತಿ ಸಹಾಯಧನ",
                        "ಸ್ವಂತ ಪಕ್ಕಾ ಮನೆ ಇಲ್ಲದ ನಗರ ಪ್ರದೇಶದ EWS/LIG ಕುಟುಂಬಗಳು ಮತ್ತು ವಲಸೆ ನಿರ್ಮಾಣ ಕಾರ್ಮಿಕರಿಗೆ ವಸತಿ ಸಹಾಯ.",
                        "ಮನೆ ನಿರ್ಮಾಣಕ್ಕೆ (BLC) ಕೇಂದ್ರ/ರಾಜ್ಯ ಆರ್ಥಿಕ ಸಹಾಯ ಮತ್ತು ಬಾಡಿಗೆ ವಸತಿ ಸೌಲಭ್ಯಗಳು.",
                        "ಭಾರತದಲ್ಲಿ ಎಲ್ಲಿಯೂ ಸ್ವಂತ ಪಕ್ಕಾ ಮನೆ ಹೊಂದಿರದ ನಗರ EWS/LIG ಕುಟುಂಬಗಳು.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "ml",
                        "പ്രധാനമന്ത്രി ആവാസ് യോജന — നഗരം (PMAY-U) ഭവന സഹായം",
                        "സ്വന്തമായി കോൺക്രീറ്റ് വീടില്ലാത്ത നഗരപ്രദേശങ്ങളിലെ EWS/LIG കുടുംബങ്ങൾക്കും കുടിയേറ്റ തൊഴിലാളികൾക്കും ഭവന സബ്സിഡി.",
                        "വീട് നിർമ്മാണത്തിനുള്ള ധനസഹായവും (BLC) മിതമായ വാടക താമസസൗകര്യങ്ങളും.",
                        "ഇന്ത്യയിൽ എവിടെയും സ്വന്തമായി പക്കാ വീടില്ലാത്ത നഗര EWS/LIG കുടുംബങ്ങൾ.",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (AB PM-JAY)",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "National Health Authority (NHA), Ministry of Health & Family Welfare",
                SchemeCategory.HEALTHCARE_INSURANCE,
                "Cashless secondary and tertiary hospitalization coverage up to ₹5 lakh per family per year across empaneled public and private hospitals nationwide.",
                "Covers over 1,900+ medical, surgical, and trauma hospitalization procedures without cap on family size or pre-existing conditions; portable nationwide.",
                "Up to ₹5,00,000 cashless hospitalization cover per family per year.",
                "Families listed in SECC/eligible state ration categories or notified unorganised/BOCW groups enrolled under PM-JAY beneficiary database.",
                List.of("Aadhaar card", "PM-JAY Ayushman Card or Ration Card / State health family ID", "Mobile number for e-KYC OTP verification"),
                List.of("Check family eligibility on beneficiary.nha.gov.in using mobile number + OTP or ration card.", "Complete Ayushman Card e-KYC if eligible.", "Present Ayushman Card at PM-JAY / Govt hospital Arogya Mitra desk."),
                "https://beneficiary.nha.gov.in/",
                "https://beneficiary.nha.gov.in/",
                "14555 / 1800-111-565 (National PM-JAY Toll-Free)",
                SchemeApplicationMode.ONLINE_PORTAL,
                SchemeStatus.ACTIVE,
                "National Health Authority Beneficiary Portal (https://beneficiary.nha.gov.in/)",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "ஆயுஷ்மான் பாரத் — பிரதமர் மக்கள் ஆரோக்கியத் திட்டம் (AB PM-JAY)",
                        "குடும்பத்திற்கு ஆண்டுதோறும் ₹5 லட்சம் வரை கட்டணமில்லா மருத்துவமனை சிகிச்சை காப்பீடு.",
                        "நாடு முழுவதும் உள்ள அரசு மற்றும் இணைக்கப்பட்ட தனியார் மருத்துவமனைகளில் பணமில்லா சிகிச்சை.",
                        "PM-JAY தகுதிப் பட்டியலில் உள்ள குடும்பங்கள் ஆதார்/ரேஷன் அட்டை மூலம் இ-கேஒய்சி (e-KYC) செய்து அட்டை பெறலாம்.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "hi",
                        "आयुष्मान भारत — प्रधानमंत्री जन आरोग्य योजना (AB PM-JAY)",
                        "प्रति परिवार प्रति वर्ष ₹5 लाख तक का निःशुल्क (कैशलेस) अस्पताल उपचार बीमा कवर।",
                        "देश भर के सरकारी और सूचीबद्ध निजी अस्पतालों में 1,900+ चिकित्सा पैकेजों का कैशलेस लाभ।",
                        "NHA लाभार्थी सूची में शामिल पात्र परिवार आधार एवं राशन कार्ड e-KYC द्वारा आयुष्मान कार्ड बनवा सकते हैं।",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "te",
                        "ఆయుష్మాన్ భారత్ — ప్రధాన మంత్రి జన ఆరోగ్య యోజన (AB PM-JAY)",
                        "కుటుంబానికి సంవత్సరానికి ₹5 లక్షల వరకు నగదు రహిత ఆసుపత్రి వైద్య బీమా కవరేజ్.",
                        "దేశవ్యాప్తంగా ప్రభుత్వ మరియు ఎంప్యానెల్ చేసిన ఆసుపత్రులలో నగదు రహిత చికిత్స.",
                        "NHA జాబితాలోని కుటుంబాలు ఆధార్ మరియు రేషన్ కార్డు e-KYC ద్వారా ఆయుష్మాన్ కార్డు పొందవచ్చు.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "kn",
                        "ಆಯುಷ್ಮಾನ್ ಭಾರತ್ — ಪ್ರಧಾನಮಂತ್ರಿ ಜನ ಆರೋಗ್ಯ ಯೋಜನೆ (AB PM-JAY)",
                        "ಪ್ರತಿ ಕುಟುಂಬಕ್ಕೆ ವಾರ್ಷಿಕ ₹5 ಲಕ್ಷದವರೆಗೆ ನಗದು ರಹಿತ ಆಸ್ಪತ್ರೆ ಚಿಕಿತ್ಸಾ ವಿಮೆ.",
                        "ದೇಶದಾದ್ಯಂತ ಸರ್ಕಾರಿ ಮತ್ತು ನೋಂದಾಯಿತ ಆಸ್ಪತ್ರೆಗಳಲ್ಲಿ 1,900+ ಚಿಕಿತ್ಸೆಗಳಿಗೆ ನಗದು ರಹಿತ ಸೇವೆ.",
                        "NHA ಫಲಾನುಭವಿ ಪಟ್ಟಿಯಲ್ಲಿರುವ ಕುಟುಂಬಗಳು ಆಧಾರ್ ಮತ್ತು ರೇಷನ್ ಕಾರ್ಡ್ e-KYC ಮೂಲಕ ಕಾರ್ಡ್ ಪಡೆಯಬಹುದು.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "ml",
                        "ആയുഷ്മാൻ ഭാരത് — പ്രധാനമന്ത്രി ജൻ ആരോഗ്യ യോജന (AB PM-JAY)",
                        "ഒരു കുടുംബത്തിന് പ്രതിവർഷം ₹5 ലക്ഷം വരെ പണരഹിത ആശുപത്രി ചികിത്സാ ഇൻഷുറൻസ് പരിരക്ഷ.",
                        "രാജ്യത്തുടനീളമുള്ള സർക്കാർ, എംപാനൽ ചെയ്ത ആശുപത്രികളിൽ പണരഹിത ചികിത്സ ലഭ്യമാണ്.",
                        "NHA ഗുണഭോക്തൃ പട്ടികയിലുള്ള കുടുംബങ്ങൾക്ക് ആധാർ, റേഷൻ കാർഡ് e-KYC വഴി കാർഡ് നേടാം.",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "Chief Minister's Comprehensive Health Insurance Scheme (CMCHIS — Tamil Nadu)",
                GovernmentLevel.STATE, "TN", "Tamil Nadu",
                "Health and Family Welfare Department, Government of Tamil Nadu",
                SchemeCategory.HEALTHCARE_INSURANCE,
                "Cashless quality tertiary healthcare cover for low-income families domiciled in Tamil Nadu integrated with PM-JAY co-branded network hospitals.",
                "Covers specialized surgeries, cardiac care, orthopaedics, oncology, renal procedures and diagnostics across approved TN govt and private hospitals.",
                "Up to ₹5,00,000 per family per year cashless hospital cover across Tamil Nadu.",
                "Tamil Nadu resident families with annual family income below ₹1,20,000 (verified via VAO income certificate & Smart Family Ration Card).",
                List.of("Tamil Nadu Smart Family / Ration Card", "Income Certificate issued by Village Administrative Officer (VAO)", "Aadhaar cards of all family members"),
                List.of("Obtain VAO Income Certificate proving annual family income < ₹1.20 lakh.", "Verify family details and enroll at District Collectorate CMCHIS Kiosk or CSC.", "Receive CMCHIS health card and present at network hospital insurance desk."),
                "https://www.cmchistn.com/",
                "https://www.cmchistn.com/",
                "1800-425-3993 (TN CMCHIS 24x7 Helpline)",
                SchemeApplicationMode.CSC_ESEVAI,
                SchemeStatus.ACTIVE,
                "Tamil Nadu Health Systems Project / CMCHIS Portal (https://www.cmchistn.com/)",
                List.of()
            ),
            new SeedSpec(
                "Pradhan Mantri Suraksha Bima Yojana (PMSBY) & Jeevan Jyoti Bima (PMJJBY)",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Department of Financial Services, Ministry of Finance, Government of India",
                SchemeCategory.ACCIDENT_DISABILITY,
                "Low-cost annual accidental death/disability insurance (PMSBY @ ₹20/year) and natural/accidental life cover (PMJJBY @ ₹436/year) through worker bank accounts.",
                "PMSBY pays ₹2 lakh for accidental death / total permanent disability (₹1 lakh partial permanent disability); PMJJBY pays ₹2 lakh life cover.",
                "PMSBY: ₹2,00,000 accident cover (₹20/year premium). PMJJBY: ₹2,00,000 life cover (₹436/year premium).",
                "Indian bank account holders aged 18–70 years (PMSBY) and 18–50 years (PMJJBY) who enroll via bank branch, netbanking, or JanSuraksha.",
                List.of("Active Savings Bank / Post Office Account", "Aadhaar-linked KYC & Auto-Debit Consent", "Nominee Full Name & Relationship"),
                List.of("Visit your savings bank branch, Bank Mitra kiosk, or jansuraksha.in.", "Authorize annual auto-debit (₹20 for PMSBY / ₹436 for PMJJBY).", "Keep nominee details updated and store enrollment acknowledgement slip."),
                "https://www.jansuraksha.in/",
                "https://www.jansuraksha.in/",
                "1800-180-1111 / 1800-110-001",
                SchemeApplicationMode.ONLINE_PORTAL,
                SchemeStatus.ACTIVE,
                "JanSuraksha Portal — Dept. of Financial Services (https://www.jansuraksha.in/)",
                List.of()
            ),
            new SeedSpec(
                "National Scholarship Portal (NSP) — Pre-Matric & Post-Matric Student Scholarships",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Ministry of Electronics & IT / Respective Central & State Ministries",
                SchemeCategory.EDUCATION_SCHOLARSHIP,
                "Single national DBT scholarship gateway covering Central Sector, SC/ST/OBC/Minority, and Labour Welfare educational scholarships for workers' school and college children.",
                "Transparent One-Time Registration (OTR) and direct bank scholarship disbursement covering tuition fees and maintenance allowances.",
                "Varies by Ministry scheme (tuition reimbursement + annual maintenance stipend directly to Aadhaar-seeded student bank account).",
                "Children of eligible unorganised/low-income families meeting specific Central/State scholarship academic, attendance, and family-income ceilings.",
                List.of("Student One-Time Registration (OTR) Number on NSP", "Aadhaar of Student / Parent", "Bonafide Institute Certificate", "Previous Year Marksheet & Family Income Certificate", "Aadhaar-seeded Student Bank Passbook"),
                List.of("Complete NSP One-Time Registration (OTR) at scholarships.gov.in.", "Select eligible Central or State scholarship scheme during active academic window.", "Ensure institute nodal officer verifies application before deadline."),
                "https://scholarships.gov.in/",
                "https://scholarships.gov.in/",
                "0120-6619540 (NSP Helpdesk)",
                SchemeApplicationMode.ONLINE_PORTAL,
                SchemeStatus.ACTIVE,
                "National Scholarship Portal (https://scholarships.gov.in/)",
                List.of()
            ),
            new SeedSpec(
                "Pradhan Mantri Matru Vandana Yojana (PMMVY) — Maternity & Nutrition Support",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Ministry of Women and Child Development, Government of India",
                SchemeCategory.MATERNITY_FAMILY,
                "Direct cash maternity assistance for pregnant women and lactating mothers working in unorganised/construction sectors to compensate partial wage loss and support child nutrition.",
                "Transfers maternity cash incentive directly to mother's Aadhaar-seeded bank/post office account for first child (and second child if girl child under PMMVY 2.0).",
                "₹5,000 in instalments for 1st live child (additional provisions up to ₹6,000 for 2nd child if girl child per current PMMVY 2.0 norms).",
                "Pregnant & lactating women (aged 19+ typically per scheme rules, excluding regular salaried govt/PSU employees) from socially/economically disadvantaged or unorganised households.",
                List.of("MCP (Mother & Child Protection) Card registered at Anganwadi / Health Centre", "Mother's Aadhaar Card", "Aadhaar-seeded Single Bank/Post Office Passbook", "e-Shram / Ration Card / Income supporting category proof"),
                List.of("Register pregnancy early at nearest Anganwadi Centre (AWC) / PHC to obtain MCP card.", "Apply online via pmmvy.wcd.gov.in citizen portal or with Anganwadi worker.", "Complete immunization / institutional delivery milestone verification."),
                "https://pmmvy.wcd.gov.in/",
                "https://pmmvy.wcd.gov.in/",
                "14408 / Nearest Anganwadi / ICDS Office",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "PMMVY Official Citizen Portal (https://pmmvy.wcd.gov.in/)",
                List.of()
            ),
            new SeedSpec(
                "One Nation One Ration Card (ONORC) / National Food Security Ration Portability",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Department of Food & Public Distribution, Government of India",
                SchemeCategory.FOOD_RATION,
                "Enables migrant construction workers with Priority (PHH) or Antyodaya (AAY) ration cards from any Indian home state to draw subsidized foodgrains from any Fair Price Shop near their construction site.",
                "Portable biometric Aadhaar authentication at any e-PoS ration shop across states without cancelling the family's home-state ration card.",
                "Subsidized NFSA foodgrain entitlement per family member at Fair Price Shops anywhere in India.",
                "Active NFSA Priority Household (PHH) or AAY ration card holders with Aadhaar-seeded member records in the family ration card.",
                List.of("Home-State Ration Card Number (Aadhaar-seeded)", "Worker Aadhaar Card for biometric e-PoS verification at site Fair Price Shop"),
                List.of("Confirm Aadhaar seeding on your home-state PDS card at nfsa.gov.in.", "Visit any nearby e-PoS Fair Price Shop in your work-zone district.", "Provide ration card / Aadhaar number and authenticate biometric fingerprint to draw your share."),
                "https://nfsa.gov.in/",
                "https://nfsa.gov.in/",
                "14445 (National ONORC Toll-Free Helpline)",
                SchemeApplicationMode.CSC_ESEVAI,
                SchemeStatus.ACTIVE,
                "National Food Security Portal (https://nfsa.gov.in/)",
                List.of(
                    new TranslationSpec(
                        "ta",
                        "ஒரே நாடு ஒரே ரேஷன் அட்டை (ONORC) — வெளியூர் தொழிலாளர் உணவுப் பாதுகாப்பு",
                        "சொந்த மாநிலத்தில் ரேஷன் அட்டை உள்ள புலம்பெயர் கட்டுமானத் தொழிலாளர்கள் வேலை செய்யும் இடத்திலேயே ரேஷன் பொருட்கள் பெறலாம்.",
                        "குடும்ப அட்டையை ரத்து செய்யாமல் பணிபுரியும் மாவட்டத்தின் நியாயவிலைக் கடையில் கைரேகை சரிபார்ப்பு மூலம் உணவுப் பொருள் பெறலாம்.",
                        "ஆதார் இணைக்கப்பட்ட PHH அல்லது AAY ரேஷன் அட்டை வைத்திருக்கும் அனைத்து இந்தியத் தொழிலாளர்களும் தகுதியானவர்கள்.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "hi",
                        "एक राष्ट्र एक राशन कार्ड (ONORC) — प्रवासी श्रमिक राशन पोर्टेबिलिटी",
                        "गृह राज्य के राशन कार्ड धारक प्रवासी निर्माण श्रमिक कार्यस्थल के पास किसी भी उचित मूल्य की दुकान से राशन प्राप्त कर सकते हैं।",
                        "परिवार का मूल राशन कार्ड बदले बिना कार्य क्षेत्र के जिले में बायोमेट्रिक सत्यापन से खाद्यान्न वितरण।",
                        "आधार-लिंक्ड PHH या AAY राशन कार्ड धारक सभी अंतर-राज्यीय एवं अंतर-जिला प्रवासी श्रमिक।",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "te",
                        "వన్ నేషన్ వన్ రేషన్ కార్డ్ (ONORC) — వలస కార్మికుల రేషన్ పోర్టబిలిటీ",
                        "సొంత రాష్ట్ర రేషన్ కార్డు ఉన్న వలస నిర్మాణ కార్మికులు పని ప్రదేశం సమీపంలోని ఏ రేషన్ దుకాణం నుండైనా సరుకులు పొందవచ్చు.",
                        "కుటుంబ కార్డును రద్దు చేయకుండా పని చేసే జిల్లాలో బయోమెట్రిక్ ద్వారా రేషన్ సరుకులు.",
                        "ఆధార్ లింక్ అయిన PHH లేదా AAY రేషన్ కార్డు కలిగిన వలస కార్మికులు.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "kn",
                        "ಒಂದು ದೇಶ ಒಂದು ರೇಷನ್ ಕಾರ್ಡ್ (ONORC) — ವಲಸೆ ಕಾರ್ಮಿಕರ ಆಹಾರ ಭದ್ರತೆ",
                        "ಸ್ವಂತ ರಾಜ್ಯದ ರೇಷನ್ ಕಾರ್ಡ್ ಹೊಂದಿರುವ ವಲಸೆ ನಿರ್ಮಾಣ ಕಾರ್ಮಿಕರು ಕೆಲಸದ ಸ್ಥಳದ ಹತ್ತಿರದ ನ್ಯಾಯಬೆಲೆ ಅಂಗಡಿಯಿಂದ ಪಡಿತರ ಪಡೆಯಬಹುದು.",
                        "ಮೂಲ ರೇಷನ್ ಕಾರ್ಡ್ ರದ್ದುಗೊಳಿಸದೆ ಕೆಲಸದ ಜಿಲ್ಲೆಯಲ್ಲಿ ಬಯೋಮೆಟ್ರಿಕ್ ಮೂಲಕ ಆಹಾರ ಧಾನ್ಯ.",
                        "ಆಧಾರ್ ಲಿಂಕ್ ಆಗಿರುವ PHH ಅಥವಾ AAY ರೇಷನ್ ಕಾರ್ಡ್ ಹೊಂದಿರುವ ಎಲ್ಲಾ ಕಾರ್ಮಿಕರು.",
                        TranslationStatus.VERIFIED
                    ),
                    new TranslationSpec(
                        "ml",
                        "ഒരു രാജ്യം ഒരു റേഷൻ കാർഡ് (ONORC) — കുടിയേറ്റ തൊഴിലാളി റേഷൻ സേവനം",
                        "സ്വന്തം സംസ്ഥാനത്തെ റേഷൻ കാർഡുള്ള കുടിയേറ്റ നിർമ്മാണ തൊഴിലാളികൾക്ക് ജോലിസ്ഥലത്തിനടുത്തുള്ള റേഷൻ കടയിൽ നിന്നും സാധനങ്ങൾ വാങ്ങാം.",
                        "കുടുംബ റേഷൻ കാർഡ് റദ്ദാക്കാതെ ജോലി ചെയ്യുന്ന ജില്ലയിൽ ബയോമെട്രിക് വഴി ഭക്ഷ്യധാന്യം ലഭിക്കും.",
                        "ആധാർ ബന്ധിപ്പിച്ച PHH അല്ലെങ്കിൽ AAY റേഷൻ കാർഡുള്ള തൊഴിലാളികൾ.",
                        TranslationStatus.VERIFIED
                    )
                )
            ),
            new SeedSpec(
                "Tamil Nadu Smart Ration Card & PDS Citizen Services (TNPDS)",
                GovernmentLevel.STATE, "TN", "Tamil Nadu",
                "Civil Supplies and Consumer Protection Department, Government of Tamil Nadu",
                SchemeCategory.FOOD_RATION,
                "Apply for new Smart Family Card, update family members, change residential address, or inspect monthly Tamil Nadu PDS ration shop allocations.",
                "Transparent online citizen portal plus Fair Price Shop stock & entitlement verification across all Tamil Nadu districts.",
                "Subsidized essential commodities through Tamil Nadu PDS shops per card entitlement.",
                "Families residing in Tamil Nadu eligible for Smart Family Card updates, member addition, or duplicate smart card.",
                List.of("Aadhaar card & registered mobile number", "Address proof / Rental agreement / Employer site quarter letter", "Existing Smart Card number (for updates)"),
                List.of("Visit tnpds.gov.in or a Tamil Nadu e-Sevai centre.", "Select Smart Card application / member change service with OTP.", "Track Fair Price Shop card approval online."),
                "https://www.tnpds.gov.in/",
                "https://www.tnpds.gov.in/",
                "1967 / 1800-425-5901 (TN Civil Supplies Helpline)",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "Tamil Nadu Public Distribution System Portal (https://www.tnpds.gov.in/)",
                List.of()
            ),
            new SeedSpec(
                "Skill India Digital Hub & Construction RPL Certification (PMKVY / NSDC)",
                GovernmentLevel.CENTRAL, null, "All India (Central)",
                "Ministry of Skill Development & Entrepreneurship (MSDE), Government of India",
                SchemeCategory.SKILL_EMPLOYMENT,
                "Free government skill upskilling, Recognition of Prior Learning (RPL) formal masonry/bar-bending/electrical certificates, and verified job exchange for construction workers.",
                "Turns informal site trade experience into a nationally recognized NSQF skill certificate boosting wage tiers and safety compliance.",
                "Free training & assessment support on government-funded PMKVY / Skill India batches.",
                "Construction helpers, masons, scaffolders, plumbers, bar benders, and electricians aged 18–59 seeking skill certification or trade upskilling.",
                List.of("Aadhaar card", "Active Mobile Number", "Prior trade / construction experience summary (for RPL)"),
                List.of("Open skillindiadigital.gov.in or explore india.gov.in Skill links.", "Complete free e-KYC mobile profile and search Construction Sector Skill Council (CSDCI) courses.", "Enroll in an accredited Skill Centre / PMKVY batch nearby."),
                "https://www.skillindiadigital.gov.in/",
                "https://www.skillindiadigital.gov.in/",
                "8800055555 (Skill India Helpline)",
                SchemeApplicationMode.ONLINE_PORTAL,
                SchemeStatus.ACTIVE,
                "Skill India Digital Hub (https://www.skillindiadigital.gov.in/) & National Portal (https://www.india.gov.in/)",
                List.of()
            ),
            new SeedSpec(
                "Karnataka Building & Other Construction Workers Welfare Board (KBOCWWB)",
                GovernmentLevel.STATE, "KA", "Karnataka",
                "Department of Labour, Government of Karnataka",
                SchemeCategory.CONSTRUCTION_WELFARE,
                "State construction worker welfare benefits for Karnataka worksites including Shramik card registration, tool kits, medical aid, education & pension.",
                "Provides Karnataka registered construction workers direct access to educational scholarships, maternity, marriage, medical, and accident benefits via DBT.",
                "Notified KBOCWWB DBT scheme schedule for live registered construction workers in Karnataka.",
                "Construction workers engaged for 90+ days in Karnataka aged 18–60 years holding active KBOCWWB card.",
                List.of("Aadhaar Card", "Active Karnataka Bank Passbook", "90-day Construction Employment Certificate", "Ration Card / Family Details"),
                List.of("Register or renew membership via kbocwwb.karnataka.gov.in or GramaOne / KarnatakaOne CSC.", "Submit specific welfare benefit application online with supporting proof.", "Track DBT approval status directly via official Karnataka board portal."),
                "https://kbocwwb.karnataka.gov.in/",
                "https://kbocwwb.karnataka.gov.in/",
                "155214 (Karnataka Labour Helpline)",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "Karnataka Building & Other Construction Workers Welfare Board (https://kbocwwb.karnataka.gov.in/)",
                List.of()
            ),
            new SeedSpec(
                "Maharashtra Building & Other Construction Workers Welfare Board (MahaBOCW)",
                GovernmentLevel.STATE, "MH", "Maharashtra",
                "Industries, Energy and Labour Department, Government of Maharashtra",
                SchemeCategory.CONSTRUCTION_WELFARE,
                "Online worker registration, renewal, safety kit distribution, mid-day meals (where notified), educational scholarships, and medical/pension benefits across Maharashtra.",
                "Comprehensive state construction worker welfare lifecycle via official MahaBOCW portal with online claim tracking.",
                "Statutory MahaBOCW benefit assistance paid directly to worker's bank account upon verification.",
                "Construction workers in Maharashtra aged 18–60 with 90+ days construction work certificate during the preceding year.",
                List.of("Aadhaar Card", "90-day Employer / Gramsevak Construction Certificate", "Active Bank Account Passbook", "Passport Photos & Ration Card"),
                List.of("Complete online registration & biometric appointment booking at mahabocw.in.", "Submit renewal and welfare claim applications directly through verified MahaBOCW account.", "Collect acknowledgement slip and track DBT disbursal."),
                "https://mahabocw.in/",
                "https://mahabocw.in/",
                "1800-889-2816 (MahaBOCW Helpline)",
                SchemeApplicationMode.HYBRID,
                SchemeStatus.ACTIVE,
                "Maharashtra BOCW Board Official Portal (https://mahabocw.in/)",
                List.of()
            )
        );

        if (schemeRepository.count() > 0) {
            return backfillMissingTranslations(specs);
        }

        int count = 0;
        Instant verifiedNow = Instant.now();
        for (SeedSpec spec : specs) {
            long seq = schemeRepository.getNextSchemeSequence();
            GovernmentScheme scheme = new GovernmentScheme();
            scheme.setSchemeCode(String.format("SCH-%d-%05d", Year.now().getValue(), seq));
            scheme.setSchemeName(spec.schemeName());
            scheme.setGovernmentLevel(spec.governmentLevel());
            scheme.setStateCode(spec.stateCode());
            scheme.setStateName(spec.stateName());
            scheme.setDepartmentName(spec.departmentName());
            scheme.setCategory(spec.category());
            scheme.setShortSummary(spec.shortSummary());
            scheme.setBenefitsSummary(spec.benefitsSummary());
            scheme.setFinancialAssistanceSummary(spec.financialAssistanceSummary());
            scheme.setEligibilitySummary(spec.eligibilitySummary());
            scheme.setRequiredDocumentsJson(writeJson(spec.requiredDocuments()));
            scheme.setApplicationStepsJson(writeJson(spec.applicationSteps()));
            scheme.setOfficialWebsiteUrl(spec.officialWebsiteUrl());
            scheme.setOfficialApplicationUrl(spec.officialApplicationUrl());
            scheme.setHelplineNumber(spec.helplineNumber());
            scheme.setApplicationMode(spec.applicationMode());
            scheme.setSchemeStatus(spec.schemeStatus());
            scheme.setValidFrom(LocalDate.of(2025, 1, 1));
            scheme.setSourceReference(spec.sourceReference());
            scheme.setLastVerifiedAt(verifiedNow);
            scheme.setVerifiedBy(admin);
            scheme.setCurrentVersion(1);
            scheme = schemeRepository.save(scheme);

            GovernmentSchemeVersion v1 = new GovernmentSchemeVersion();
            v1.setScheme(scheme);
            v1.setVersionNumber(1);
            v1.setSnapshotJson(buildSnapshotJson(scheme));
            v1.setChangeSummary("Verified baseline catalogue ingestion from official portal.");
            v1.setVerifiedBy(admin);
            v1.setVerifiedAt(verifiedNow);
            versionRepository.save(v1);

            for (TranslationSpec tr : spec.translations()) {
                GovernmentSchemeTranslation entity = new GovernmentSchemeTranslation();
                entity.setScheme(scheme);
                entity.setLanguageCode(tr.languageCode());
                entity.setLocalizedName(tr.localizedName());
                entity.setLocalizedSummary(tr.localizedSummary());
                entity.setLocalizedBenefits(tr.localizedBenefits());
                entity.setLocalizedEligibility(tr.localizedEligibility());
                entity.setTranslationStatus(tr.translationStatus());
                translationRepository.save(entity);
            }
            count++;
        }

        log.info("Seeded {} verified Central & State Government Welfare Schemes across all categories.", count);
        return count;
    }

    private int backfillMissingTranslations(List<SeedSpec> specs) {
        Map<String, GovernmentScheme> byName = new LinkedHashMap<>();
        for (GovernmentScheme existing : schemeRepository.findAll()) {
            byName.put(existing.getSchemeName(), existing);
        }
        int added = 0;
        for (SeedSpec spec : specs) {
            GovernmentScheme existing = byName.get(spec.schemeName());
            if (existing == null) {
                continue;
            }
            for (TranslationSpec tr : spec.translations()) {
                if (translationRepository.findBySchemeIdAndLanguageCode(existing.getId(), tr.languageCode()).isEmpty()) {
                    GovernmentSchemeTranslation entity = new GovernmentSchemeTranslation();
                    entity.setScheme(existing);
                    entity.setLanguageCode(tr.languageCode());
                    entity.setLocalizedName(tr.localizedName());
                    entity.setLocalizedSummary(tr.localizedSummary());
                    entity.setLocalizedBenefits(tr.localizedBenefits());
                    entity.setLocalizedEligibility(tr.localizedEligibility());
                    entity.setTranslationStatus(tr.translationStatus());
                    translationRepository.save(entity);
                    added++;
                }
            }
        }
        if (added > 0) {
            log.info("Backfilled {} missing verified multilingual scheme translations.", added);
        }
        return added;
    }

    private String writeJson(List<String> values) {
        try {
            return objectMapper.writeValueAsString(values);
        } catch (Exception ex) {
            return "[]";
        }
    }

    private String buildSnapshotJson(GovernmentScheme scheme) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("schemeCode", scheme.getSchemeCode());
        map.put("schemeName", scheme.getSchemeName());
        map.put("governmentLevel", scheme.getGovernmentLevel().name());
        map.put("stateCode", scheme.getStateCode());
        map.put("category", scheme.getCategory().name());
        map.put("schemeStatus", scheme.getSchemeStatus().name());
        map.put("officialWebsiteUrl", scheme.getOfficialWebsiteUrl());
        map.put("sourceReference", scheme.getSourceReference());
        try {
            return objectMapper.writeValueAsString(map);
        } catch (Exception ex) {
            return "{}";
        }
    }

    private record SeedSpec(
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
        SchemeStatus schemeStatus,
        String sourceReference,
        List<TranslationSpec> translations
    ) {}

    private record TranslationSpec(
        String languageCode,
        String localizedName,
        String localizedSummary,
        String localizedBenefits,
        String localizedEligibility,
        TranslationStatus translationStatus
    ) {}
}
