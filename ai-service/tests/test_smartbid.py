from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_extract_tender_boq_csv_success():
    csv_payload = (
        "ItemNumber,Description,Category,Unit,Quantity,EstimatedUnitPrice\n"
        "1,Earth excavation,EARTHWORK,Cubic metre,500,320.00\n"
        "2,Bituminous surfacing,PAVEMENT,Square metre,2000,780.00\n"
    )
    res = client.post(
        "/api/v1/smartbid/extract-tender-boq",
        files={"file": ("boq.csv", csv_payload.encode("utf-8"), "text/csv")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["extraction_status"] == "EXTRACTED"
    assert len(body["extracted_boq_items"]) == 2
    assert body["extracted_boq_items"][0]["item_number"] == "1"
    assert body["extracted_boq_items"][0]["quantity"] == 500.0


def test_extract_tender_boq_binary_pdf_marks_manual_review():
    res = client.post(
        "/api/v1/smartbid/extract-tender-boq",
        files={"file": ("tender.pdf", b"%PDF-1.4 binary payload", "application/pdf")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["extraction_status"] == "MANUAL_REVIEW_REQUIRED"
    assert body["manual_review_required"] is True
    assert len(body["extracted_boq_items"]) == 0


def test_analyze_bids_withholds_unopened_financial_and_cites_sources():
    payload = {
        "tender_number": "TND-DEMO-2026-001001",
        "tender_title": "Smart Road Infrastructure Development - Zone A",
        "evaluation_policy": "QCBS",
        "financial_opened": False,
        "bids": [
            {
                "bid_id": "b1",
                "bid_number": "BID-2026-001001",
                "contractor_name": "Apex Infrastructure Solutions",
                "quoted_total": 4800000.0,
                "estimated_budget": 5000000.0,
                "proposed_duration_days": 90,
                "expected_duration_days": 90,
                "relevant_experience_years": 9,
                "has_safety_plan": True,
                "has_quality_plan": True,
                "resource_shortages": [],
                "resource_conflicts": [],
                "anomaly_flags": [],
            },
            {
                "bid_id": "b2",
                "bid_number": "BID-2026-001002",
                "contractor_name": "BuildCore Engineering",
                "quoted_total": 2100000.0,
                "estimated_budget": 5000000.0,
                "proposed_duration_days": 45,
                "expected_duration_days": 90,
                "relevant_experience_years": 3,
                "has_safety_plan": True,
                "has_quality_plan": False,
                "resource_shortages": ["Workforce: proposed 12 vs required 20"],
                "resource_conflicts": ["EX-BLR-02 overlapping"],
                "anomaly_flags": ["LARGE_PRICE_DEVIATION"],
            },
        ],
    }
    res = client.post("/api/v1/smartbid/analyze-bids", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["manual_review_required"] is True
    assert "sealed" in " ".join(body["evidence_grounded_findings"]).lower()
    assert len(body["per_bid_insights"]) == 2
    assert "BID-2026-001002:ResourceRequirements" in body["per_bid_insights"][1]["source_references"]
