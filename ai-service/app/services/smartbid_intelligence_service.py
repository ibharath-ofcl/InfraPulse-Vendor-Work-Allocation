import csv
import io
import re
from typing import List, Optional

from app.schemas.smartbid import (
    BidAnalyzeRequest,
    BidAnalyzeResponse,
    BidInsightItem,
    BoqExtractResponse,
    ExtractedBoqLine,
    ExtractedClause,
)
from app.services.pdf_text_extractor import extract_text_from_pdf_bytes


def extract_boq_and_clauses(
    text_content: Optional[str] = None,
    raw_bytes: Optional[bytes] = None,
    filename: Optional[str] = None,
) -> BoqExtractResponse:
    warnings: List[str] = []
    extraction_method = "PLAIN_TEXT"
    if raw_bytes is not None:
        is_pdf = (filename and filename.lower().endswith(".pdf")) or raw_bytes.lstrip().startswith(b"%PDF")
        if is_pdf:
            pdf_result = extract_text_from_pdf_bytes(raw_bytes)
            if not pdf_result.has_extractable_text:
                return BoqExtractResponse(
                    extraction_status="MANUAL_REVIEW_REQUIRED",
                    manual_review_required=True,
                    source_file_name=filename,
                    extraction_method=pdf_result.extraction_method,
                    extracted_boq_items=[],
                    extracted_clauses=[],
                    warnings=pdf_result.warnings
                    or [
                        "Binary PDF detected; automated offline parser avoids guessing unverified table cells inside compressed PDF streams."
                    ],
                    limitations="Upload a UTF-8 CSV BOQ export or searchable text-layer PDF for automated row extraction, or review scanned PDF manually.",
                )
            text_content = pdf_result.extracted_text
            extraction_method = pdf_result.extraction_method
            warnings.extend(pdf_result.warnings)
        else:
            try:
                text_content = raw_bytes.decode("utf-8")
                extraction_method = "CSV_OR_TEXT_UPLOAD"
            except UnicodeDecodeError:
                return BoqExtractResponse(
                    extraction_status="MANUAL_REVIEW_REQUIRED",
                    manual_review_required=True,
                    source_file_name=filename,
                    extraction_method="UNREADABLE_BINARY",
                    extracted_boq_items=[],
                    extracted_clauses=[],
                    warnings=["Uploaded file is not plain UTF-8 text or CSV."],
                    limitations="Use CSV/TXT format or manual BOQ entry.",
                )

    if not text_content or not text_content.strip():
        return BoqExtractResponse(
            extraction_status="MANUAL_REVIEW_REQUIRED",
            manual_review_required=True,
            source_file_name=filename,
            warnings=["Empty document payload provided."],
            limitations="No extractable text available.",
        )

    lines = [line.strip() for line in text_content.splitlines() if line.strip()]
    boq_items: List[ExtractedBoqLine] = []
    clauses: List[ExtractedClause] = []

    # Try CSV BOQ table extraction when comma-separated rows exist
    csv_candidate = any("," in l for l in lines)
    if csv_candidate:
        reader = csv.reader(io.StringIO("\n".join(lines)))
        for idx, row in enumerate(reader, start=1):
            if len(row) < 4:
                continue
            header_check = ",".join(row).lower()
            if idx == 1 and ("description" in header_check or "unit" in header_check):
                continue
            try:
                item_no = row[0].strip() or str(idx)
                desc = row[1].strip()
                cat = row[2].strip() if len(row) >= 5 else "CIVIL_INFRASTRUCTURE"
                unit = row[3].strip() if len(row) >= 5 else row[2].strip()
                qty_raw = row[4].strip() if len(row) >= 5 else row[3].strip()
                qty = float(re.sub(r"[^0-9.]", "", qty_raw))
                est_price = None
                if len(row) >= 6 and row[5].strip():
                    price_clean = re.sub(r"[^0-9.]", "", row[5].strip())
                    if price_clean:
                        est_price = float(price_clean)
                boq_items.append(
                    ExtractedBoqLine(
                        item_number=item_no,
                        description=desc,
                        category=cat,
                        unit=unit,
                        quantity=qty,
                        estimated_unit_price=est_price,
                        source_line=idx,
                        confidence=0.94,
                    )
                )
            except (ValueError, IndexError):
                warnings.append(f"Row {idx} did not match structured numeric BOQ columns and was flagged for manual review.")

    # Extract numbered specification clauses cleanly without hallucination
    clause_pattern = re.compile(r"^(?:Clause|Section|Spec|Item)\s*([A-Za-z0-9.\-]+)[:\-\s]+(.+)$", re.IGNORECASE)
    for idx, line in enumerate(lines, start=1):
        match = clause_pattern.match(line)
        if match:
            clauses.append(
                ExtractedClause(
                    clause_id=match.group(1),
                    title=f"Extracted Specification {match.group(1)}",
                    requirement_text=match.group(2).strip(),
                    source_reference=f"{filename or 'text_input'}:line {idx}",
                    confidence=0.86,
                )
            )

    status = "EXTRACTED" if (boq_items or clauses) and not warnings else (
        "PARTIAL_REQUIRES_MANUAL_REVIEW" if (boq_items or clauses) else "MANUAL_REVIEW_REQUIRED"
    )
    return BoqExtractResponse(
        extraction_status=status,
        manual_review_required=(status != "EXTRACTED"),
        source_file_name=filename,
        extraction_method=extraction_method,
        extracted_boq_items=boq_items,
        extracted_clauses=clauses,
        warnings=warnings,
        limitations="Deterministic parser cites exact line provenance and never fabricates missing BOQ quantities or unit rates.",
    )


def analyze_bids_grounded(req: BidAnalyzeRequest) -> BidAnalyzeResponse:
    findings: List[str] = []
    per_bid: List[BidInsightItem] = []

    if not req.bids:
        return BidAnalyzeResponse(
            source="infrapulse-smartbid-ai-v1",
            provider_note="Decision-support analysis grounded strictly on persisted database bid submissions.",
            manual_review_required=False,
            evidence_grounded_findings=["No submitted bids available for comparison on this tender yet."],
            per_bid_insights=[],
        )

    compliant_count = sum(1 for b in req.bids if not b.resource_shortages and not b.resource_conflicts)
    findings.append(
        f"Evaluated {len(req.bids)} submitted bid(s) on {req.tender_number} ({req.evaluation_policy}): "
        f"{compliant_count} satisfy mandatory resource minimums without active overlap conflicts."
    )

    if req.financial_opened:
        priced = [b for b in req.bids if b.quoted_total is not None and b.estimated_budget]
        if priced:
            lowest = min(priced, key=lambda x: x.quoted_total or 0.0)
            findings.append(
                f"Lowest quoted submission is {lowest.bid_number} ({lowest.contractor_name}) at "
                f"{lowest.quoted_total:,.2f} vs authority estimate {lowest.estimated_budget:,.2f}. "
                f"{'Note: Lowest price carries resource/anomaly warnings.' if (lowest.resource_shortages or lowest.anomaly_flags) else 'No resource shortfall flagged.'}"
            )
    else:
        findings.append("Financial Envelope remains sealed under two-envelope rules; price insights withheld pending Financial Opening.")

    for b in req.bids:
        strengths: List[str] = []
        gaps: List[str] = []
        refs: List[str] = [f"Bid:{b.bid_number}"]

        if b.relevant_experience_years >= 5:
            strengths.append(f"{b.relevant_experience_years} years of documented infrastructure execution experience.")
            refs.append(f"{b.bid_number}:Envelope1:Experience")
        if b.has_safety_plan and b.has_quality_plan:
            strengths.append("Both Quality Assurance and Site Safety plans submitted.")
            refs.append(f"{b.bid_number}:Envelope1:QA_Safety_Plans")
        if not b.resource_shortages and not b.resource_conflicts:
            strengths.append("Proposed manpower and machinery meet tender minimums with zero active overlap conflicts.")
            refs.append(f"{b.bid_number}:ResourceRealityChecker")

        for s in b.resource_shortages:
            gaps.append(f"Resource Shortfall: {s}")
            refs.append(f"{b.bid_number}:ResourceRequirements")
        for c in b.resource_conflicts:
            gaps.append(f"Allocation Conflict: {c}")
            refs.append(f"{b.bid_number}:OverlapEngine")
        for a in b.anomaly_flags:
            gaps.append(f"Anomaly Flag (requires human review): {a}")
            refs.append(f"{b.bid_number}:AnomalyEngine")
        for boq_out in b.boq_outlier_items:
            gaps.append(f"BOQ Rate Outlier: {boq_out}")
            refs.append(f"{b.bid_number}:Envelope2:BOQ")

        if req.financial_opened and b.quoted_total is not None and b.estimated_budget:
            pct_diff = ((b.quoted_total - b.estimated_budget) / b.estimated_budget) * 100.0
            price_phrase = f"quoted {b.quoted_total:,.2f} ({pct_diff:+.1f}% vs estimate)"
        else:
            price_phrase = "financial quote sealed pending opening"

        summary = (
            f"{b.contractor_name} ({b.bid_number}): {price_phrase}, proposed duration "
            f"{b.proposed_duration_days or 'N/A'}d vs {b.expected_duration_days or 'N/A'}d target. "
            f"{len(strengths)} strength indicator(s), {len(gaps)} review notice(s)."
        )

        per_bid.append(
            BidInsightItem(
                bid_id=b.bid_id,
                bid_number=b.bid_number,
                contractor_name=b.contractor_name,
                summary=summary,
                strengths_cited=strengths,
                gaps_or_warnings_cited=gaps,
                source_references=sorted(set(refs)),
            )
        )

    return BidAnalyzeResponse(
        source="infrapulse-smartbid-ai-v1",
        provider_note="Explainable procurement assistant; human procurement authority remains mandatory.",
        manual_review_required=any(bool(b.gaps_or_warnings_cited) for b in per_bid),
        evidence_grounded_findings=findings,
        per_bid_insights=per_bid,
    )
