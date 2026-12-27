import concurrent.futures
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _sample_payload(**overrides):
    base = {
        "query_text": "Where can I find affordable lunch near my construction site?",
        "language_code": "en",
        "worker_first_name": "Ramesh",
        "assigned_site_label": "Anna Nagar Sector A (600040)",
        "assigned_site_state": "Tamil Nadu",
        "facilities": [
            {
                "id": "fac-1",
                "facility_code": "FAC-2026-01001",
                "name": "Anna Nagar Amma Unavagam Canteen",
                "category": "FOOD",
                "ownership_type": "GOVERNMENT",
                "locality": "Anna Nagar",
                "district": "Chennai",
                "distance_km": 0.45,
                "price_range_label": "INR 5 - INR 25",
                "verification_status": "VERIFIED",
                "operating_hours": "07:00 - 21:00",
                "availability_confirmed_by_provider": True,
            },
            {
                "id": "fac-2",
                "facility_code": "FAC-2026-01004",
                "name": "Kilpauk Government Medical College Hospital",
                "category": "HEALTHCARE",
                "ownership_type": "GOVERNMENT",
                "locality": "Kilpauk",
                "district": "Chennai",
                "distance_km": 3.8,
                "price_range_label": "Government Free Care",
                "verification_status": "VERIFIED",
                "operating_hours": "24 Hours",
                "emergency_phone": "108",
                "availability_confirmed_by_provider": True,
            },
            {
                "id": "fac-unsafe",
                "facility_code": "FAC-2026-01005",
                "name": "Unsafe Out of Service Water Point",
                "category": "DRINKING_WATER",
                "ownership_type": "GOVERNMENT",
                "distance_km": 0.2,
                "verification_status": "FLAGGED_UNSAFE",
            },
        ],
        "schemes": [
            {
                "id": "sch-1",
                "scheme_code": "SCH-2026-01001",
                "scheme_name": "e-Shram National Unorganised Worker Registration",
                "government_level": "CENTRAL",
                "category": "UNORGANISED_WELFARE",
                "short_summary": "National UAN card for construction workers.",
                "financial_assistance_summary": "Zero fee portal registration.",
                "eligibility_summary": "Workers aged 16-59 outside EPFO/ESIC.",
                "required_documents": ["Aadhaar card", "Bank account"],
                "official_website_url": "https://eshram.gov.in/",
                "helpline_number": "14434",
                "scheme_status": "ACTIVE",
                "eligibility_tier": "LIKELY_ELIGIBLE",
                "rule_explanation": "Age and active bank readiness meet e-Shram norms.",
            }
        ],
    }
    base.update(overrides)
    return base


def test_assistant_grounds_food_answer_in_verified_facilities():
    res = client.post("/api/v1/worker-support/assistant/query", json=_sample_payload())
    assert res.status_code == 200
    body = res.json()
    assert body["detected_intent"] == "NEARBY_FOOD"
    assert body["grounding_mode"] == "AI_SERVICE_GROUNDED"
    assert "fac-1" in body["cited_facility_ids"]
    assert "fac-unsafe" not in body["cited_facility_ids"]
    assert "Anna Nagar Amma Unavagam Canteen" in body["answer_text"]


def test_assistant_emergency_includes_108_112_and_hospital():
    res = client.post(
        "/api/v1/worker-support/assistant/query",
        json=_sample_payload(query_text="Worker injured on site! Need urgent hospital and ambulance."),
    )
    assert res.status_code == 200
    body = res.json()
    assert body["detected_intent"] == "HEALTHCARE_EMERGENCY"
    assert "108" in body["answer_text"]
    assert "fac-2" in body["cited_facility_ids"]
    assert any(a["target"] == "tel:108" for a in body["suggested_actions"])


def test_assistant_tamil_scheme_query_cites_verified_scheme_without_fake_scores():
    res = client.post(
        "/api/v1/worker-support/assistant/query",
        json=_sample_payload(
            query_text="எனக்கு பொருந்தும் அரசு நலத்திட்டம் மற்றும் e-shram விவரம் காட்டு",
            language_code="ta",
        ),
    )
    assert res.status_code == 200
    body = res.json()
    assert body["language_code"] == "ta"
    assert body["detected_intent"] == "GOVT_SCHEME_ELIGIBILITY"
    assert "sch-1" in body["cited_scheme_ids"]
    assert "%" not in body["answer_text"]


def test_assistant_never_fabricates_when_empty_context():
    res = client.post(
        "/api/v1/worker-support/assistant/query",
        json=_sample_payload(
            query_text="Need free drinking water near zone",
            facilities=[],
            schemes=[],
        ),
    )
    assert res.status_code == 200
    body = res.json()
    assert body["cited_facility_ids"] == []
    assert body["cited_scheme_ids"] == []
    assert "No matching facilities" in body["answer_text"]


def test_assistant_rejects_blank_or_oversized_queries():
    res_blank = client.post(
        "/api/v1/worker-support/assistant/query",
        json=_sample_payload(query_text="     "),
    )
    assert res_blank.status_code == 422

    res_long = client.post(
        "/api/v1/worker-support/assistant/query",
        json=_sample_payload(query_text="a" * 1005),
    )
    assert res_long.status_code == 422


def test_assistant_blocks_unsafe_scheme_urls_and_closed_or_unsafe_items():
    res = client.post(
        "/api/v1/worker-support/assistant/query",
        json=_sample_payload(
            query_text="Show e-shram scheme and drinking water near site",
            schemes=[
                {
                    "id": "sch-unsafe-http",
                    "scheme_code": "SCH-BAD-1",
                    "scheme_name": "Malicious Localhost Scheme",
                    "government_level": "CENTRAL",
                    "category": "UNORGANISED_WELFARE",
                    "short_summary": "Should strip non-https/localhost target.",
                    "eligibility_summary": "Construction worker.",
                    "official_website_url": "https://localhost:8080/phish",
                    "scheme_status": "ACTIVE",
                },
                {
                    "id": "sch-closed",
                    "scheme_code": "SCH-CLOSED-1",
                    "scheme_name": "Closed Construction Scheme e-shram",
                    "government_level": "CENTRAL",
                    "category": "UNORGANISED_WELFARE",
                    "short_summary": "Closed scheme should not be recommended.",
                    "eligibility_summary": "All",
                    "official_website_url": "https://eshram.gov.in/",
                    "scheme_status": "CLOSED",
                },
            ],
        ),
    )
    assert res.status_code == 200
    body = res.json()
    assert "sch-closed" not in body["cited_scheme_ids"]
    assert "fac-unsafe" not in body["cited_facility_ids"]
    for action in body["suggested_actions"]:
        assert "localhost" not in action["target"].lower()


def test_assistant_supports_indic_languages_and_concurrent_queries():
    langs = [
        ("ta", "அருகிலுள்ள மலிவு உணவகம் எங்கே?", "அருகிலுள்ள சரிபார்க்கப்பட்ட வசதிகள்", "NEARBY_FOOD"),
        ("te", "సమీప ఆసుపత్రి మరియు ప్రభుత్వ పథకం చూపించు", "సమీపంలోని ధృవీకరించబడిన సౌకర్యాలు", "HEALTHCARE_EMERGENCY"),
        ("kn", "ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ ಮತ್ತು ಯೋಜನೆ ತೋರಿಸು", "ಹತ್ತಿರದ ಪರಿಶೀಲಿಸಿದ ಸೌಲಭ್ಯಗಳು", "HEALTHCARE_EMERGENCY"),
        ("ml", "അടുത്തുള്ള ആശുപത്രിയും സർക്കാർ പദ്ധതിയും കാണിക്കുക", "അടുത്തുള്ള സ്ഥിരീകരിച്ച സൗകര്യങ്ങൾ", "HEALTHCARE_EMERGENCY"),
        ("hi", "पास का सरकारी अस्पताल और ई-श्रम योजना दिखाएं", "नज़दीकी सत्यापित सुविधाएं", "HEALTHCARE_EMERGENCY"),
    ]

    def _call(item):
        code, q, _, _ = item
        return client.post(
            "/api/v1/worker-support/assistant/query",
            json=_sample_payload(query_text=q, language_code=code),
        )

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(_call, langs))

    for (code, _, expected_header, expected_intent), res in zip(langs, responses):
        assert res.status_code == 200
        body = res.json()
        assert body["language_code"] == code
        assert body["detected_intent"] == expected_intent
        assert expected_header in body["answer_text"]
        assert body["grounding_mode"] == "AI_SERVICE_GROUNDED"
        assert "%" not in body["answer_text"]
