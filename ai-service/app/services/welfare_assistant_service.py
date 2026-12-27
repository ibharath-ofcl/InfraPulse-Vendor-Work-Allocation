import re
from typing import Dict, List, Set, Tuple

from app.schemas.welfare_assistant import (
    AssistantSuggestedAction,
    GroundedFacilityContext,
    GroundedSchemeContext,
    WelfareAssistantRequest,
    WelfareAssistantResponse,
)

SUPPORTED_LANGUAGES = {"en", "ta", "hi", "te", "kn", "ml"}

INTENT_LABELS: Dict[str, Dict[str, str]] = {
    "en": {
        "facilities_header": "Verified Nearby Facilities",
        "schemes_header": "Relevant Government Schemes",
        "emergency_note": "If this is a medical emergency on site, call 108 (Ambulance) or 112 immediately and alert your site supervisor.",
        "no_facilities": "No matching facilities are saved within your current radius yet. Try syncing OpenStreetMap nearby places or widening the search radius to 10 km.",
        "no_schemes": "No matching active scheme was returned in this query context. Check the Government Schemes Catalogue directly.",
        "unverified_room": "Availability not live-confirmed — contact directly first",
        "disclaimer": "Grounded strictly in verified InfraPulse facilities and catalogued government schemes. Never share Aadhaar OTPs or bank PINs; confirm official terms directly on .gov.in/.in portals.",
    },
    "ta": {
        "facilities_header": "அருகிலுள்ள சரிபார்க்கப்பட்ட வசதிகள்",
        "schemes_header": "தொடர்புடைய அரசு நலத்திட்டங்கள்",
        "emergency_note": "அவசர மருத்துவ உதவிக்கு உடனே 108 (ஆம்புலன்ஸ்) அல்லது 112 எண்ணை அழைக்கவும்; தள மேற்பார்வையாளருக்குத் தெரிவிக்கவும்.",
        "no_facilities": "தற்போதைய சுற்றளவில் பொருத்தமான வசதிகள் இல்லை. 10 கி.மீ சுற்றளவில் தேடவும் அல்லது OSM தரவை புதுப்பிக்கவும்.",
        "no_schemes": "இந்தக் கேள்விக்கு நேரடித் திட்டம் பட்டியலில் காணப்படவில்லை. அரசுத் திட்டப் பட்டியலைப் பார்க்கவும்.",
        "unverified_room": "இருப்பு உறுதிப்படுத்தப்படவில்லை — நேரில்/தொலைபேசியில் உறுதிசெய்யவும்",
        "disclaimer": "InfraPulse சரிபார்க்கப்பட்ட வசதிகள் மற்றும் அரசு திட்டப் பட்டியலின் அடிப்படையில் மட்டுமே பதில் வழங்கப்பட்டது. அதிகாரப்பூர்வ .gov.in/.in தளத்தில் விவரங்களை உறுதிசெய்யவும்.",
    },
    "hi": {
        "facilities_header": "नज़दीकी सत्यापित सुविधाएं",
        "schemes_header": "संबंधित सरकारी कल्याण योजनाएं",
        "emergency_note": "यदि यह कार्यस्थल पर मेडिकल आपातकाल है, तो तुरंत 108 (एम्बुलेंस) या 112 पर कॉल करें और साइट सुपरवाइज़र को सूचित करें।",
        "no_facilities": "वर्तमान दूरी में कोई मेल खाती सुविधा नहीं मिली। कृपया 10 किमी दायरा चुनें या OSM डेटा सिंक करें।",
        "no_schemes": "इस प्रश्न के लिए कोई सक्रिय योजना संदर्भ नहीं मिला। कृपया सरकारी योजना सूची सीधे देखें।",
        "unverified_room": "उपलब्धता लाइव सत्यापित नहीं है — जाने से पहले फोन द्वारा जांच करें",
        "disclaimer": "यह उत्तर केवल InfraPulse में दर्ज सत्यापित सुविधाओं और सरकारी योजनाओं पर आधारित है। आधार OTP या बैंक PIN साझा न करें और .gov.in/.in पोर्टल पर पुष्टि करें।",
    },
    "te": {
        "facilities_header": "సమీపంలోని ధృవీకరించబడిన సౌకర్యాలు",
        "schemes_header": "సంబంధిత ప్రభుత్వ సంక్షేమ పథకాలు",
        "emergency_note": "పని ప్రదేశంలో వైద్య అత్యవసర పరిస్థితి ఉంటే వెంటనే 108 (అంబులెన్స్) లేదా 112 కు కాల్ చేసి సైట్ సూపర్‌వైజర్‌కు తెలియజేయండి.",
        "no_facilities": "ప్రస్తుత పరిధిలో సరిపోయే సౌకర్యాలు లేవు. దయచేసి 10 కి.మీ పరిధిని ఎంచుకోండి లేదా OpenStreetMap నుండి రిఫ్రెష్ చేయండి.",
        "no_schemes": "ఈ ప్రశ్నకు నేరుగా సరిపోయే పథకం కనుగొనబడలేదు. దయచేసి ప్రభుత్వ పథకాల జాబితాను చూడండి.",
        "unverified_room": "గది లభ్యత ప్రత్యక్షంగా నిర్ధారించబడలేదు — నేరుగా సంప్రదించండి",
        "disclaimer": "InfraPulse లో ధృవీకరించబడిన సౌకర్యాలు మరియు ప్రభుత్వ పథకాల జాబితా ఆధారంగా మాత్రమే ఈ సమాచారం ఇవ్వబడింది. .gov.in/.in పోర్టల్‌లో వివరాలు నిర్ధారించుకోండి.",
    },
    "kn": {
        "facilities_header": "ಹತ್ತಿರದ ಪರಿಶೀಲಿಸಿದ ಸೌಲಭ್ಯಗಳು",
        "schemes_header": "ಸಂಬಂಧಿತ ಸರ್ಕಾರಿ ಕಲ್ಯಾಣ ಯೋಜನೆಗಳು",
        "emergency_note": "ಕೆಲಸದ ಸ್ಥಳದಲ್ಲಿ ವೈದ್ಯಕೀಯ ತುರ್ತು ಪರಿಸ್ಥಿತಿ ಇದ್ದರೆ ತಕ್ಷಣ 108 (ಆಂಬ್ಯುಲೆನ್ಸ್) ಅಥವಾ 112 ಗೆ ಕರೆ ಮಾಡಿ ಮತ್ತು ಸೈಟ್ ಮೇಲ್ವಿಚಾರಕರಿಗೆ ತಿಳಿಸಿ.",
        "no_facilities": "ಪ್ರಸ್ತುತ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ಹೊಂದುವ ಸೌಲಭ್ಯಗಳು ಕಂಡುಬಂದಿಲ್ಲ. 10 ಕಿ.ಮೀ ವ್ಯಾಪ್ತಿ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ OpenStreetMap ಸಿಂಕ್ ಮಾಡಿ.",
        "no_schemes": "ಈ ಪ್ರಶ್ನೆಗೆ ಹೊಂದುವ ಸಕ್ರಿಯ ಯೋಜನೆ ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಪಟ್ಟಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
        "unverified_room": "ಲಭ್ಯತೆ ನೇರವಾಗಿ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿಲ್ಲ — ಭೇಟಿ ನೀಡುವ ಮೊದಲು ಕರೆ ಮಾಡಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ",
        "disclaimer": "InfraPulse ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿದ ಸೌಲಭ್ಯಗಳು ಮತ್ತು ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಆಧಾರದ ಮೇಲೆ ಮಾತ್ರ ಉತ್ತರ ನೀಡಲಾಗಿದೆ. ಆಧಾರ್ OTP ಹಂಚಿಕೊಳ್ಳಬೇಡಿ ಹಾಗೂ .gov.in/.in ತಾಣದಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.",
    },
    "ml": {
        "facilities_header": "അടുത്തുള്ള സ്ഥിരീകരിച്ച സൗകര്യങ്ങൾ",
        "schemes_header": "ബന്ധപ്പെട്ട സർക്കാർ ക്ഷേമ പദ്ധതികൾ",
        "emergency_note": "സൈറ്റിൽ അടിയന്തര വൈദ്യസഹായം ആവശ്യമാണെങ്കിൽ ഉടൻ 108 (ആംബുലൻസ്) അല്ലെങ്കിൽ 112 വിളിക്കുക; സൈറ്റ് സൂപ്പർവൈസറെ അറിയിക്കുക.",
        "no_facilities": "നിലവിലെ ദൂരപരിധിയിൽ അനുയോജ്യമായ സൗകര്യങ്ങൾ ലഭ്യമല്ല. 10 കി.മീ ദൂരം തിരഞ്ഞെടുക്കുകയോ OpenStreetMap പുതുക്കുകയോ ചെയ്യുക.",
        "no_schemes": "ഈ ചോദ്യത്തിന് അനുയോജ്യമായ പദ്ധതി വിവരങ്ങൾ കണ്ടെത്താനായില്ല. സർക്കാർ പദ്ധതി പട്ടിക നേരിട്ട് പരിശോധിക്കുക.",
        "unverified_room": "ലഭ്യത തത്സമയം സ്ഥിരീകരിച്ചിട്ടില്ല — പോകുന്നതിന് മുമ്പ് വിളിച്ചുറപ്പാക്കുക",
        "disclaimer": "InfraPulse സ്ഥിരീകരിച്ച സൗകര്യങ്ങളും സർക്കാർ പദ്ധതി പട്ടികയും അടിസ്ഥാനമാക്കി മാത്രമാണ് മറുപടി നൽകുന്നത്. .gov.in/.in പോർട്ടലിൽ നിബന്ധനകൾ ഉറപ്പാക്കുക.",
    },
}

FOLLOW_UP_PROMPTS: Dict[str, List[str]] = {
    "en": [
        "Show affordable food and Amma canteens near site",
        "Find nearest government hospital and emergency number",
        "Which government schemes likely match my profile?",
        "Check free drinking water kiosks and sanitation points",
    ],
    "ta": [
        "வேலை இடத்தின் அருகில் மலிவு உணவகங்களைக் காட்டு",
        "அருகிலுள்ள அரசு மருத்துவமனை மற்றும் 108 உதவி",
        "எனக்குப் பொருந்தும் அரசு நலத்திட்டங்கள் எவை?",
        "பாதுகாப்பான குடிநீர் மற்றும் கழிப்பறை வசதிகள்",
    ],
    "hi": [
        "साइट के पास सस्ता खाना और कैंटीन दिखाएं",
        "नज़दीकी सरकारी अस्पताल और आपातकालीन नंबर",
        "मेरी प्रोफ़ाइल से कौन सी सरकारी योजनाएं मेल खाती हैं?",
        "पीने के पानी और शौचालय की सुविधा खोजें",
    ],
    "te": [
        "సైట్ సమీపంలో తక్కువ ధర భోజనం మరియు క్యాంటీన్లు చూపించు",
        "దగ్గరలోని ప్రభుత్వ ఆసుపత్రి మరియు 108 అత్యవసర నంబర్",
        "నా ప్రొఫైల్‌కు సరిపోయే ప్రభుత్వ పథకాలు ఏవి?",
        "తాగునీరు మరియు మరుగుదొడ్డి సౌకర్యాలు చూపించు",
    ],
    "kn": [
        "ಸೈಟ್ ಹತ್ತಿರ ಕಡಿಮೆ ದರದ ಆಹಾರ ಮತ್ತು ಕ್ಯಾಂಟೀನ್ ತೋರಿಸಿ",
        "ಹತ್ತಿರದ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಮತ್ತು 108 ತುರ್ತು ಸಂಖ್ಯೆ",
        "ನನ್ನ ಪ್ರೊಫೈಲ್‌ಗೆ ಹೊಂದುವ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು ಯಾವುವು?",
        "ಕುಡಿಯುವ ನೀರು ಮತ್ತು ಶೌಚಾಲಯ ಸೌಲಭ್ಯಗಳನ್ನು ಪರಿಶೀಲಿಸಿ",
    ],
    "ml": [
        "സൈറ്റിന് സമീപം കുറഞ്ഞ നിരക്കിലുള്ള ഭക്ഷണവും കാന്റീനും കാണിക്കുക",
        "അടുത്തുള്ള സർക്കാർ ആശുപത്രിയും 108 അടിയന്തിര നമ്പറും",
        "എന്റെ പ്രൊഫൈലിന് അനുയോജ്യമായ സർക്കാർ പദ്ധതികൾ ഏതാണ്?",
        "കുടിവെള്ളവും ശുചിമുറി സൗകര്യങ്ങളും പരിശോധിക്കുക",
    ],
}


def _tokenize(text: str) -> Set[str]:
    return {t for t in re.split(r"[^\w\u0900-\u0DFF]+", text.lower()) if len(t) >= 2}


def _detect_intent(query: str) -> str:
    q = query.lower()
    if any(k in q for k in (
        "emergency", "ambulance", "accident", "injury", "bleeding", "108", "112",
        "अस्पताल", "आपात", "அவசர", "விபத்து", "అత్యవసర", "ప్రమాదం", "ತುರ್ತು", "ಅಪಘಾತ", "അടിയന്തിര", "അപകടം"
    )):
        return "HEALTHCARE_EMERGENCY"
    if any(k in q for k in (
        "hospital", "clinic", "doctor", "medicine", "pharmacy", "health", "sick",
        "மருத்துவ", "दवा", "ఆసుపత్రి", "వైద్య", "ಆಸ್ಪತ್ರೆ", "ವೈದ್ಯ", "ആശുപത്രി", "മരുന്ന്"
    )):
        return "HEALTHCARE_EMERGENCY"
    if any(k in q for k in (
        "water", "toilet", "sanitation", "washroom", "rest area",
        "தண்ணீர்", "குடிநீர்", "கழிப்பறை", "पानी", "शौचालय",
        "నీరు", "తాగునీరు", "మరుగుదొడ్డి", "ನೀರು", "ಶೌಚಾಲಯ", "വെള്ളം", "ശുചിമുറി"
    )):
        return "DRINKING_WATER_SANITATION"
    if any(k in q for k in (
        "food", "eat", "meal", "canteen", "tiffin", "mess", "lunch", "dinner",
        "stay", "hostel", "room", "hotel", "shelter",
        "உணவ", "தங்கு", "खाना", "कैंटीन", "कमरा",
        "భోజనం", "వసతి", "క్యాంటీన్", "ಆಹಾರ", "ಊಟ", "ವಸತಿ", "ഭക്ഷണം", "താമസം", "കാന്റീൻ"
    )):
        if any(k in q for k in ("hostel", "room", "hotel", "stay", "lodge", "shelter", "dormitory", "தங்கு", "कमरा", "आवास", "వసతి", "ವಸತಿ", "താമസം")):
            return "NEARBY_ACCOMMODATION"
        return "NEARBY_FOOD"
    if any(k in q for k in (
        "school", "college", "scholarship", "education", "study", "child",
        "கல்வி", "பள்ளி", "छात्रवृत्ति", "स्कूल", "शिक्षा",
        "విద్య", "స్కాలర్", "పాఠశాల", "ಶಿಕ್ಷಣ", "ವಿದ್ಯಾರ್ಥಿ", "വിദ്യാഭ്യാസം", "സ്കൂൾ"
    )):
        return "EDUCATION_SCHOLARSHIP"
    if any(k in q for k in (
        "esevai", "e-sevai", "csc", "labour office", "welfare office", "ration", "onorc",
        "இ-சேவை", "ரேஷன்", "राशन", "सीएससी", "రేషన్", "ಪಡಿತರ", "റേഷൻ"
    )):
        return "CSC_ESEVAI_ASSISTANCE"
    if any(k in q for k in (
        "scheme", "benefit", "eligible", "eshram", "e-shram", "tnuwwb", "pension", "pmay", "housing", "insurance", "maternity",
        "திட்டம்", "ஓய்வூதியம்", "योजना", "पेंशन", "ई-श्रम",
        "పథకం", "పింఛను", "యోజన", "ಯೋಜನೆ", "ಪಿಂಚಣಿ", "പദ്ധതി", "പെൻഷൻ"
    )):
        return "GOVT_SCHEME_ELIGIBILITY"
    return "GENERAL_WELFARE_OVERVIEW"


def _facility_score(fac: GroundedFacilityContext, tokens: Set[str], intent: str) -> float:
    score = 0.0
    cat = fac.category.upper()
    if intent == "NEARBY_FOOD" and cat == "FOOD":
        score += 10.0
    elif intent == "NEARBY_ACCOMMODATION" and cat == "ACCOMMODATION":
        score += 10.0
    elif intent == "HEALTHCARE_EMERGENCY" and cat == "HEALTHCARE":
        score += 10.0
    elif intent == "DRINKING_WATER_SANITATION" and cat in {"DRINKING_WATER", "SANITATION_REST"}:
        score += 10.0
    elif intent == "CSC_ESEVAI_ASSISTANCE" and cat == "GOVT_ASSISTANCE":
        score += 10.0
    elif intent == "EDUCATION_SCHOLARSHIP" and cat == "EDUCATION":
        score += 10.0

    if fac.verification_status == "VERIFIED":
        score += 3.0
    elif fac.verification_status in {"FLAGGED_UNSAFE", "OUT_OF_SERVICE"}:
        score -= 8.0

    if fac.ownership_type == "GOVERNMENT":
        score += 1.5

    haystack = " ".join(
        filter(None, [fac.name, fac.category, fac.locality, fac.district, fac.price_range_label])
    )
    overlap = len(tokens & _tokenize(haystack))
    score += overlap * 1.5

    if fac.distance_km is not None:
        score += max(0.0, 2.5 - (fac.distance_km * 0.2))
    return score


def _scheme_score(scheme: GroundedSchemeContext, tokens: Set[str], intent: str) -> float:
    score = 0.0
    cat = scheme.category.upper()
    if intent == "EDUCATION_SCHOLARSHIP" and cat == "EDUCATION_SCHOLARSHIP":
        score += 9.0
    elif intent == "HEALTHCARE_EMERGENCY" and cat in {"HEALTHCARE_INSURANCE", "ACCIDENT_DISABILITY"}:
        score += 8.0
    elif intent == "NEARBY_ACCOMMODATION" and cat == "HOUSING":
        score += 7.0
    elif intent == "CSC_ESEVAI_ASSISTANCE" and cat in {"CONSTRUCTION_WELFARE", "UNORGANISED_WELFARE", "FOOD_RATION"}:
        score += 7.0

    if scheme.scheme_status == "ACTIVE":
        score += 3.0
    elif scheme.scheme_status in {"PAUSED", "CLOSED"}:
        score -= 6.0

    tier = (scheme.eligibility_tier or "").upper()
    if tier == "LIKELY_ELIGIBLE":
        score += 5.0
    elif tier == "POTENTIALLY_ELIGIBLE":
        score += 3.0
    elif tier == "NOT_ELIGIBLE":
        score -= 3.0

    haystack = " ".join(
        filter(
            None,
            [
                scheme.scheme_name,
                scheme.category,
                scheme.state_name,
                scheme.short_summary,
                scheme.eligibility_summary,
            ],
        )
    )
    score += len(tokens & _tokenize(haystack)) * 1.8
    return score


def _is_safe_https(url: str) -> bool:
    if not isinstance(url, str):
        return False
    cleaned = url.strip().lower()
    if not cleaned.startswith("https://"):
        return False
    host = cleaned[8:].split("/", 1)[0].split(":", 1)[0]
    if not host or host in {"localhost", "127.0.0.1", "0.0.0.0", "::1"} or host.endswith(".local"):
        return False
    return True


def answer_welfare_query(request: WelfareAssistantRequest) -> WelfareAssistantResponse:
    lang = (request.language_code or "en").strip().lower()
    if lang not in SUPPORTED_LANGUAGES:
        lang = "en"
    copy = INTENT_LABELS.get(lang, INTENT_LABELS["en"])

    intent = _detect_intent(request.query_text)
    tokens = _tokenize(request.query_text)

    want_facilities = intent in {
        "NEARBY_FOOD",
        "NEARBY_ACCOMMODATION",
        "HEALTHCARE_EMERGENCY",
        "DRINKING_WATER_SANITATION",
        "CSC_ESEVAI_ASSISTANCE",
        "EDUCATION_SCHOLARSHIP",
        "GENERAL_WELFARE_OVERVIEW",
    }
    want_schemes = intent in {
        "GOVT_SCHEME_ELIGIBILITY",
        "EDUCATION_SCHOLARSHIP",
        "HEALTHCARE_EMERGENCY",
        "CSC_ESEVAI_ASSISTANCE",
        "NEARBY_ACCOMMODATION",
        "GENERAL_WELFARE_OVERVIEW",
    }

    ranked_facilities: List[GroundedFacilityContext] = []
    if want_facilities and request.facilities:
        ranked_facilities = [
            f
            for f in sorted(
                request.facilities,
                key=lambda item: _facility_score(item, tokens, intent),
                reverse=True,
            )
            if f.verification_status not in {"FLAGGED_UNSAFE", "OUT_OF_SERVICE"}
            and _facility_score(f, tokens, intent) > 1.0
        ][:3]

    ranked_schemes: List[GroundedSchemeContext] = []
    if want_schemes and request.schemes:
        ranked_schemes = [
            s
            for s in sorted(
                request.schemes,
                key=lambda item: _scheme_score(item, tokens, intent),
                reverse=True,
            )
            if s.scheme_status != "CLOSED" and _scheme_score(s, tokens, intent) > 1.0
        ][:3]

    lines: List[str] = []
    actions: List[AssistantSuggestedAction] = []
    seen_action_targets: Set[str] = set()

    def add_action(label: str, action_type: str, target: str) -> None:
        if target and target not in seen_action_targets:
            seen_action_targets.add(target)
            actions.append(AssistantSuggestedAction(label=label, action_type=action_type, target=target))

    site_note = f" ({request.assigned_site_label})" if request.assigned_site_label else ""
    greeting_name = request.worker_first_name or "Worker"

    if intent == "HEALTHCARE_EMERGENCY":
        lines.append(f"{greeting_name}{site_note}: {copy['emergency_note']}")
        add_action("Call Ambulance (108)", "PHONE_CALL", "tel:108")
        add_action("Call National Emergency (112)", "PHONE_CALL", "tel:112")

    if ranked_facilities:
        lines.append(f"{copy['facilities_header']}{site_note}:")
        for fac in ranked_facilities:
            dist_part = f" — {fac.distance_km:.2f} km away" if fac.distance_km is not None else ""
            price_part = f" | {fac.price_range_label}" if fac.price_range_label else ""
            hours_part = f" | Hours: {fac.operating_hours}" if fac.operating_hours else ""
            status_tag = f"[{fac.verification_status}]"
            avail_note = ""
            if fac.category == "ACCOMMODATION" and not fac.availability_confirmed_by_provider:
                avail_note = f" ({copy['unverified_room']})"
            lines.append(
                f"• {fac.name} ({fac.facility_code}, {fac.ownership_type}, {status_tag}){dist_part}{price_part}{hours_part}{avail_note}"
            )
            if fac.emergency_phone:
                add_action(f"Emergency Helpline ({fac.emergency_phone})", "PHONE_CALL", f"tel:{fac.emergency_phone}")
        if intent in {"NEARBY_FOOD", "NEARBY_ACCOMMODATION"}:
            add_action("Open Food & Accommodation Explorer", "INTERNAL_ROUTE", "/worker-support/food-stay")
        elif intent in {"HEALTHCARE_EMERGENCY", "DRINKING_WATER_SANITATION", "CSC_ESEVAI_ASSISTANCE", "EDUCATION_SCHOLARSHIP"}:
            add_action("Open Healthcare, Water & Civic Explorer", "INTERNAL_ROUTE", "/worker-support/healthcare")
        else:
            add_action("Open Nearby Places Map", "INTERNAL_ROUTE", "/worker-support/nearby")
    elif want_facilities and not ranked_schemes:
        lines.append(copy["no_facilities"])
        add_action("Browse Nearby Map", "INTERNAL_ROUTE", "/worker-support/nearby")

    if ranked_schemes:
        lines.append(f"{copy['schemes_header']}:")
        for sch in ranked_schemes:
            tier_text = f" | Status: {sch.eligibility_tier.replace('_', ' ')}" if sch.eligibility_tier else ""
            fin_text = f" | {sch.financial_assistance_summary}" if sch.financial_assistance_summary else ""
            reason_text = f" — {sch.rule_explanation}" if sch.rule_explanation else f" — {sch.short_summary}"
            lines.append(f"• {sch.scheme_name} ({sch.scheme_code}{tier_text}){fin_text}{reason_text}")
            if _is_safe_https(sch.official_website_url):
                add_action(f"Official Portal: {sch.scheme_code}", "OFFICIAL_HTTPS_URL", sch.official_website_url)
        add_action("Open Government Schemes Catalogue", "INTERNAL_ROUTE", "/worker-support/schemes")
        add_action("Open My Eligibility Wizard", "INTERNAL_ROUTE", "/worker-support/recommendations")
    elif want_schemes and not ranked_facilities:
        lines.append(copy["no_schemes"])
        add_action("Open Government Schemes Catalogue", "INTERNAL_ROUTE", "/worker-support/schemes")

    if not lines:
        lines.append(copy["no_schemes"])
        add_action("Open Worker Support Home", "INTERNAL_ROUTE", "/worker-support")

    return WelfareAssistantResponse(
        detected_intent=intent,
        grounding_mode="AI_SERVICE_GROUNDED",
        language_code=lang,
        answer_text="\n".join(lines),
        cited_facility_ids=[f.id for f in ranked_facilities],
        cited_scheme_ids=[s.id for s in ranked_schemes],
        suggested_actions=actions[:6],
        follow_up_prompts=FOLLOW_UP_PROMPTS.get(lang, FOLLOW_UP_PROMPTS["en"]),
        grounding_disclaimer=copy["disclaimer"],
    )
