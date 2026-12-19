# InfraPulse SmartBid — Database Schema & Migration Design

> **Flyway Migration:** [V21__smartbid_procurement_module.sql](file:///Users/bharathbodduvenkata/PROJECTS/InfraPulse%20%E2%80%94%20Vendor%20Work%20Allocation/backend/src/main/resources/db/migration/V21__smartbid_procurement_module.sql)  
> **Local/Test H2 Sequences:** Synchronized in `application-local.yml` and `application-test.yml`

SmartBid extends InfraPulse's normalized relational schema with **25 dedicated tables** and **6 PostgreSQL/H2 sequences**, integrated cleanly with existing `users`, `vendors`, `projects`, `work_zones`, `workers`, and `vendor_agreements` tables via foreign keys.

---

## 1. Sequence Generators

| Sequence Name | Start / Step | Format Example | Purpose |
| :--- | :--- | :--- | :--- |
| `smartbid_tender_seq` | `1001 / +1` | `TND-2026-001001` | Unique human-readable tender reference |
| `smartbid_bid_seq` | `1001 / +1` | `BID-2026-001001` | Unique proposal reference per tender/vendor |
| `smartbid_award_seq` | `1001 / +1` | `AWD-2026-001001` | Unique contract award number |
| `smartbid_validation_seq` | `1001 / +1` | `VAL-2026-001001` | Automated bid validation rule finding code |
| `smartbid_anomaly_seq` | `1001 / +1` | `ANM-2026-001001` | Price/schedule/resource anomaly code |
| `smartbid_deviation_seq` | `1001 / +1` | `DEV-2026-001001` | Execution commitment deviation code |

---

## 2. Relational Table Architecture (25 Tables)

### Tender Definition & Publication Layer
1. `tenders`: Core procurement header (`tender_number`, `status`, `evaluation_policy_type`, `estimated_budget`, `financial_envelope_opened`, `publication_snapshot_hash`, `boq_locked`, `demo`, optional FK `project_id`).
2. `tender_documents`: Attached specifications, drawings, BOQs with `file_hash` (SHA-256) and `version`.
3. `tender_boq_items`: Bill of Quantities line items (`item_number`, `unit`, `required_quantity`, `estimated_unit_price`, `estimate_visible`, `mandatory`). Immutable once `tenders.boq_locked = true`.
4. `tender_eligibility_criteria`: Pre-qualification rules (`criterion_type`, `validation_rule`, `minimum_requirement`, `mandatory`).
5. `tender_resource_requirements`: Required crew, engineer, and equipment minimums across project dates.
6. `tender_evaluation_criteria`: Configurable evaluation rubric (`criterion_category`, `weight`, `scoring_method`, `minimum_score`, `criteria_version`).
7. `tender_clarifications`: Contractor questions and authority public/private responses.
8. `tender_addenda`: Post-publication versioned clarifications/deadline adjustments.

### Contractor Machinery & Two-Envelope Bid Layer
9. `vendor_equipment_assets`: Grounded machinery asset inventory per `vendor_id` (`equipment_code`, `equipment_category`, `ownership_type`, `ownership_verified`, `availability_status`, optional active `current_project_id`).
10. `contractor_bids`: Proposal envelope header (`bid_number`, unique constraint `(tender_id, contractor_id)`, `status`, sealed `snapshot_reference` & `snapshot_hash`, weighted/technical/financial scores).
11. `bid_technical_proposals`: **Envelope 1** non-financial methodology, safety/quality plans, experience years, proposed timeline & JSON milestones/phases.
12. `bid_financial_proposals`: **Envelope 2** (`NUMERIC(18,2)` `BigDecimal` precision) BOQ subtotal, itemized labour/material/equipment/transport/contingency costs, tax %, grand `total_amount`, and `financial_snapshot_hash`. Sealed server-side until authorized Financial Opening.
13. `bid_boq_items`: Per-BOQ quoted unit prices, quantities, line totals, and variance percentages.
14. `bid_resource_commitments`: Worker counts, engineers, and linked equipment/worker allocations (`equipment_asset_id`, `worker_id` FK without storing worker PII).
15. `bid_documents`: Supporting attachments strictly segregated by `envelope_type` (`TECHNICAL` vs `FINANCIAL`).

### Automated Intelligence, Committee Governance & Award Layer
16. `bid_validation_results`: Deterministic pass/warning/fail checks across Document, BOQ, Resource, Experience, and Schedule categories.
17. `bid_resource_conflicts`: Persistent conflict flags where an asset or crew pool overlaps an active project or competing active bid.
18. `bid_anomalies`: Reviewable flags (`LARGE_PRICE_DEVIATION`, `EXTREMELY_LOW_BOQ_ITEM`, `IMPLAUSIBLY_SHORT_TIMELINE`, `MISSING_COST_COMPONENT`, `RESOURCE_PLAN_MISMATCH`, etc.) with officer & contractor remarks.
19. `tender_evaluation_committee`: Staff assignments (`committee_role`) plus signed `conflict_of_interest_declared` timestamped attestations.
20. `bid_evaluations`: Formal committee scoring records separated by `evaluation_stage` (`TECHNICAL` vs `FINANCIAL`), including explicit `override_applied` & `override_reason`.
21. `bid_criterion_scores`: Explainable criterion-by-criterion score breakdown (`calculated_score`, `evaluator_score`, `weighted_score`, `explanation`, `evidence_reference`).
22. `tender_awards`: Official recommendation and final authority decision (`award_number`, `winning_bid_id`, `approved_amount`, `differs_from_recommendation`, `justification`, linked `project_id` & `agreement_id`).

### Post-Award Commitment & Cryptographic Audit Layer
23. `bid_execution_baselines`: Frozen post-award execution promise snapshot (`promised_amount`, `promised_duration_days`, `promised_workers`, `promised_excavators`, `promised_equipment_total`, `promised_milestones`, linked `vendor_agreement_id`).
24. `execution_commitment_deviations`: Logged variances between promised baseline commitments and live site execution (`deviation_code`, `deviation_type`, `severity`, `promised_value`, `actual_value`, `review_status`, `pm_investigation_notes`).
25. `tender_audit_events`: Append-only cryptographic audit ledger storing `sequence_number`, canonical sorted JSON `event_data`, `previous_hash`, and SHA-256 `current_hash` chained per `tender_id` (plus mirrored to global `AuditService`).
