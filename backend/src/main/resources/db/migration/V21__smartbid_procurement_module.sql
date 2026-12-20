-- InfraPulse SmartBid - Intelligent Infrastructure Tendering, AI-Assisted Bid Evaluation & Contractor Selection
-- V21__smartbid_procurement_module.sql

CREATE SEQUENCE IF NOT EXISTS smartbid_tender_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS smartbid_bid_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS smartbid_award_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS smartbid_validation_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS smartbid_anomaly_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS smartbid_deviation_seq START WITH 1001 INCREMENT BY 1;

-- 1. Tenders
CREATE TABLE IF NOT EXISTS tenders (
    id VARCHAR(36) PRIMARY KEY,
    tender_number VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    project_name VARCHAR(255) NOT NULL,
    description TEXT,
    project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    authority_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    department_name VARCHAR(255) NOT NULL,
    category VARCHAR(64) NOT NULL,
    location VARCHAR(255) NOT NULL,
    state VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    pin_code VARCHAR(20) NOT NULL,
    work_zone_summary VARCHAR(255),
    latitude NUMERIC(10, 7),
    longitude NUMERIC(10, 7),
    project_geometry_reference TEXT,
    estimated_budget NUMERIC(18, 2) NOT NULL CHECK (estimated_budget >= 0),
    budget_public BOOLEAN NOT NULL DEFAULT TRUE,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    expected_duration_days INTEGER NOT NULL CHECK (expected_duration_days > 0),
    publication_date TIMESTAMP WITH TIME ZONE,
    bid_opening_date TIMESTAMP WITH TIME ZONE,
    submission_deadline TIMESTAMP WITH TIME ZONE NOT NULL,
    technical_opening_date TIMESTAMP WITH TIME ZONE,
    financial_opening_date TIMESTAMP WITH TIME ZONE,
    expected_award_date DATE,
    project_start_date DATE,
    scope_of_work TEXT,
    engineering_specifications TEXT,
    technical_requirements TEXT,
    quality_standards TEXT,
    material_specifications TEXT,
    work_zone_requirements TEXT,
    safety_requirements TEXT,
    environmental_requirements TEXT,
    inspection_requirements TEXT,
    completion_conditions TEXT,
    required_certifications TEXT,
    evaluation_policy_type VARCHAR(40) NOT NULL DEFAULT 'QCBS',
    min_technical_qualifying_score NUMERIC(6, 2) NOT NULL DEFAULT 60.00,
    status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
    published_version INTEGER NOT NULL DEFAULT 0,
    boq_locked BOOLEAN NOT NULL DEFAULT FALSE,
    financial_envelope_opened BOOLEAN NOT NULL DEFAULT FALSE,
    financial_opened_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    financial_opened_at TIMESTAMP WITH TIME ZONE,
    publication_snapshot_json TEXT,
    publication_snapshot_hash VARCHAR(64),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    status_reason TEXT,
    created_by VARCHAR(36) NOT NULL REFERENCES users(id),
    published_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tenders_status ON tenders(status);
CREATE INDEX IF NOT EXISTS idx_tenders_category ON tenders(category);
CREATE INDEX IF NOT EXISTS idx_tenders_pincode ON tenders(pin_code);
CREATE INDEX IF NOT EXISTS idx_tenders_project ON tenders(project_id);
CREATE INDEX IF NOT EXISTS idx_tenders_deadline ON tenders(submission_deadline);

-- 2. Tender Documents
CREATE TABLE IF NOT EXISTS tender_documents (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    document_type VARCHAR(80) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(128),
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    file_reference VARCHAR(500) NOT NULL,
    file_hash VARCHAR(64) NOT NULL,
    uploaded_by VARCHAR(36) NOT NULL REFERENCES users(id),
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tender_docs_tender ON tender_documents(tender_id);

-- 3. Tender BOQ Items
CREATE TABLE IF NOT EXISTS tender_boq_items (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    item_number VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    unit VARCHAR(64) NOT NULL,
    required_quantity NUMERIC(15, 3) NOT NULL CHECK (required_quantity > 0),
    specification_reference TEXT,
    estimated_unit_price NUMERIC(18, 2) CHECK (estimated_unit_price IS NULL OR estimated_unit_price >= 0),
    estimated_total_price NUMERIC(18, 2) CHECK (estimated_total_price IS NULL OR estimated_total_price >= 0),
    estimate_visible BOOLEAN NOT NULL DEFAULT TRUE,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_tender_boq_tender ON tender_boq_items(tender_id);

-- 4. Tender Eligibility Criteria
CREATE TABLE IF NOT EXISTS tender_eligibility_criteria (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    criterion_name VARCHAR(200) NOT NULL,
    description TEXT,
    criterion_type VARCHAR(60) NOT NULL,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    validation_rule VARCHAR(120) NOT NULL,
    minimum_requirement VARCHAR(255)
);

CREATE INDEX IF NOT EXISTS idx_tender_elig_tender ON tender_eligibility_criteria(tender_id);

-- 5. Tender Resource Requirements
CREATE TABLE IF NOT EXISTS tender_resource_requirements (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    resource_category VARCHAR(40) NOT NULL,
    resource_type VARCHAR(128) NOT NULL,
    minimum_quantity NUMERIC(15, 3) NOT NULL CHECK (minimum_quantity >= 0),
    unit VARCHAR(50) NOT NULL,
    required_deployment_start DATE,
    required_deployment_end DATE,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_tender_res_req_tender ON tender_resource_requirements(tender_id);

-- 6. Tender Evaluation Criteria
CREATE TABLE IF NOT EXISTS tender_evaluation_criteria (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    criterion_name VARCHAR(200) NOT NULL,
    criterion_category VARCHAR(60) NOT NULL,
    weight NUMERIC(6, 2) NOT NULL CHECK (weight >= 0 AND weight <= 100),
    scoring_method VARCHAR(60) NOT NULL,
    minimum_score NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    required_evidence TEXT,
    criteria_version INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_tender_eval_crit_tender ON tender_evaluation_criteria(tender_id);

-- 7. Vendor Equipment Assets (Owned/Leased verifiable equipment registry for Resource Reality Checker)
CREATE TABLE IF NOT EXISTS vendor_equipment_assets (
    id VARCHAR(36) PRIMARY KEY,
    vendor_id VARCHAR(36) NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    equipment_code VARCHAR(64) NOT NULL UNIQUE,
    equipment_name VARCHAR(255) NOT NULL,
    equipment_category VARCHAR(100) NOT NULL,
    registration_or_serial VARCHAR(128),
    ownership_type VARCHAR(30) NOT NULL DEFAULT 'OWNED',
    ownership_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_document_ref VARCHAR(500),
    availability_status VARCHAR(40) NOT NULL DEFAULT 'AVAILABLE',
    current_project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    committed_from DATE,
    committed_until DATE,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vendor_equip_vendor ON vendor_equipment_assets(vendor_id);
CREATE INDEX IF NOT EXISTS idx_vendor_equip_category ON vendor_equipment_assets(equipment_category);
CREATE INDEX IF NOT EXISTS idx_vendor_equip_status ON vendor_equipment_assets(availability_status);

-- 8. Contractor Bids
CREATE TABLE IF NOT EXISTS contractor_bids (
    id VARCHAR(36) PRIMARY KEY,
    bid_number VARCHAR(64) NOT NULL UNIQUE,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    contractor_id VARCHAR(36) NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    submitted_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(48) NOT NULL DEFAULT 'DRAFT',
    submission_version INTEGER NOT NULL DEFAULT 1,
    tender_version_acknowledged INTEGER,
    declaration_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    withdrawn_reason TEXT,
    withdrawn_at TIMESTAMP WITH TIME ZONE,
    submitted_at TIMESTAMP WITH TIME ZONE,
    snapshot_reference VARCHAR(128),
    snapshot_json TEXT,
    snapshot_hash VARCHAR(64),
    weighted_total_score NUMERIC(6, 2),
    technical_total_score NUMERIC(6, 2),
    financial_score NUMERIC(6, 2),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_bid_tender_contractor UNIQUE (tender_id, contractor_id)
);

CREATE INDEX IF NOT EXISTS idx_bids_tender ON contractor_bids(tender_id);
CREATE INDEX IF NOT EXISTS idx_bids_contractor ON contractor_bids(contractor_id);
CREATE INDEX IF NOT EXISTS idx_bids_status ON contractor_bids(status);

-- 9. Bid Technical Proposals (Envelope 1)
CREATE TABLE IF NOT EXISTS bid_technical_proposals (
    id VARCHAR(36) PRIMARY KEY,
    bid_id VARCHAR(36) NOT NULL UNIQUE REFERENCES contractor_bids(id) ON DELETE CASCADE,
    representative_name VARCHAR(255),
    representative_contact VARCHAR(100),
    methodology TEXT,
    work_breakdown TEXT,
    execution_plan TEXT,
    quality_plan TEXT,
    safety_plan TEXT,
    environmental_plan TEXT,
    relevant_experience_years INTEGER NOT NULL DEFAULT 0,
    similar_projects_count INTEGER NOT NULL DEFAULT 0,
    similar_projects_summary TEXT,
    certifications_summary TEXT,
    proposed_duration_days INTEGER NOT NULL CHECK (proposed_duration_days > 0),
    proposed_start_date DATE,
    proposed_end_date DATE,
    milestones_json TEXT,
    phases_json TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 10. Bid Financial Proposals (Envelope 2)
CREATE TABLE IF NOT EXISTS bid_financial_proposals (
    id VARCHAR(36) PRIMARY KEY,
    bid_id VARCHAR(36) NOT NULL UNIQUE REFERENCES contractor_bids(id) ON DELETE CASCADE,
    boq_subtotal NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    labour_cost NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    material_cost NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    equipment_cost NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    transportation_cost NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    other_permitted_costs NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    contingency_amount NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    tax_percentage NUMERIC(6, 2) NOT NULL DEFAULT 18.00,
    tax_amount NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    financial_declarations TEXT,
    financial_snapshot_hash VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 11. Bid BOQ Items (Envelope 2)
CREATE TABLE IF NOT EXISTS bid_boq_items (
    id VARCHAR(36) PRIMARY KEY,
    bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id) ON DELETE CASCADE,
    tender_boq_item_id VARCHAR(36) NOT NULL REFERENCES tender_boq_items(id) ON DELETE CASCADE,
    quoted_unit_price NUMERIC(18, 2) NOT NULL CHECK (quoted_unit_price >= 0),
    quoted_quantity NUMERIC(15, 3) NOT NULL CHECK (quoted_quantity > 0),
    quoted_total NUMERIC(18, 2) NOT NULL CHECK (quoted_total >= 0),
    notes TEXT,
    CONSTRAINT uk_bid_boq_item UNIQUE (bid_id, tender_boq_item_id)
);

CREATE INDEX IF NOT EXISTS idx_bid_boq_bid ON bid_boq_items(bid_id);

-- 12. Bid Resource Commitments
CREATE TABLE IF NOT EXISTS bid_resource_commitments (
    id VARCHAR(36) PRIMARY KEY,
    bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id) ON DELETE CASCADE,
    resource_category VARCHAR(40) NOT NULL,
    resource_type VARCHAR(128) NOT NULL,
    resource_reference VARCHAR(128),
    equipment_asset_id VARCHAR(36) REFERENCES vendor_equipment_assets(id) ON DELETE SET NULL,
    worker_id VARCHAR(36) REFERENCES workers(id) ON DELETE SET NULL,
    proposed_quantity NUMERIC(15, 3) NOT NULL CHECK (proposed_quantity >= 0),
    unit VARCHAR(50),
    deployment_start DATE,
    deployment_end DATE,
    verification_status VARCHAR(40) NOT NULL DEFAULT 'UNVERIFIED',
    ownership_or_availability_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_bid_res_bid ON bid_resource_commitments(bid_id);
CREATE INDEX IF NOT EXISTS idx_bid_res_equip ON bid_resource_commitments(equipment_asset_id);
CREATE INDEX IF NOT EXISTS idx_bid_res_worker ON bid_resource_commitments(worker_id);

-- 13. Bid Documents
CREATE TABLE IF NOT EXISTS bid_documents (
    id VARCHAR(36) PRIMARY KEY,
    bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id) ON DELETE CASCADE,
    envelope_type VARCHAR(20) NOT NULL,
    document_type VARCHAR(100) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(128),
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    file_reference VARCHAR(500) NOT NULL,
    file_hash VARCHAR(64) NOT NULL,
    uploaded_by VARCHAR(36) NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bid_docs_bid ON bid_documents(bid_id);

-- 14. Tender Clarifications
CREATE TABLE IF NOT EXISTS tender_clarifications (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    contractor_id VARCHAR(36) REFERENCES vendors(id) ON DELETE SET NULL,
    asked_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    boq_item_ref VARCHAR(64),
    category VARCHAR(64) NOT NULL,
    question TEXT NOT NULL,
    response TEXT,
    visibility VARCHAR(30) NOT NULL DEFAULT 'PRIVATE',
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    rejection_reason TEXT,
    responded_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_clarifications_tender ON tender_clarifications(tender_id);

-- 15. Tender Addenda
CREATE TABLE IF NOT EXISTS tender_addenda (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    updated_deadline TIMESTAMP WITH TIME ZONE,
    document_reference VARCHAR(500),
    requires_acknowledgement BOOLEAN NOT NULL DEFAULT TRUE,
    published_by VARCHAR(36) NOT NULL REFERENCES users(id),
    published_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_addenda_tender ON tender_addenda(tender_id);

-- 16. Bid Validation Results
CREATE TABLE IF NOT EXISTS bid_validation_results (
    id VARCHAR(36) PRIMARY KEY,
    validation_code VARCHAR(64) NOT NULL,
    bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id) ON DELETE CASCADE,
    category VARCHAR(40) NOT NULL,
    severity VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    rule_name VARCHAR(255) NOT NULL,
    explanation TEXT NOT NULL,
    evidence_reference TEXT,
    recommended_action TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bid_validations_bid ON bid_validation_results(bid_id);

-- 17. Bid Evaluations
CREATE TABLE IF NOT EXISTS bid_evaluations (
    id VARCHAR(36) PRIMARY KEY,
    bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id) ON DELETE CASCADE,
    evaluation_stage VARCHAR(30) NOT NULL,
    evaluator_id VARCHAR(36) NOT NULL REFERENCES users(id),
    total_score NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    decision VARCHAR(40) NOT NULL,
    remarks TEXT,
    override_applied BOOLEAN NOT NULL DEFAULT FALSE,
    override_reason TEXT,
    evaluated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bid_eval_bid ON bid_evaluations(bid_id);

-- 18. Bid Criterion Scores
CREATE TABLE IF NOT EXISTS bid_criterion_scores (
    id VARCHAR(36) PRIMARY KEY,
    evaluation_id VARCHAR(36) NOT NULL REFERENCES bid_evaluations(id) ON DELETE CASCADE,
    criterion_id VARCHAR(36) NOT NULL REFERENCES tender_evaluation_criteria(id) ON DELETE CASCADE,
    calculated_score NUMERIC(6, 2) NOT NULL,
    evaluator_score NUMERIC(6, 2) NOT NULL,
    weighted_score NUMERIC(6, 2) NOT NULL,
    explanation TEXT,
    evidence_reference TEXT,
    missing_evidence TEXT
);

CREATE INDEX IF NOT EXISTS idx_bid_crit_scores_eval ON bid_criterion_scores(evaluation_id);

-- 19. Bid Resource Conflicts
CREATE TABLE IF NOT EXISTS bid_resource_conflicts (
    id VARCHAR(36) PRIMARY KEY,
    bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id) ON DELETE CASCADE,
    resource_reference VARCHAR(128) NOT NULL,
    resource_category VARCHAR(40) NOT NULL,
    conflicting_project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    conflicting_bid_id VARCHAR(36) REFERENCES contractor_bids(id) ON DELETE SET NULL,
    conflicting_reference_label VARCHAR(255),
    conflict_start DATE,
    conflict_end DATE,
    severity VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    explanation TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bid_conflicts_bid ON bid_resource_conflicts(bid_id);

-- 20. Bid Anomalies
CREATE TABLE IF NOT EXISTS bid_anomalies (
    id VARCHAR(36) PRIMARY KEY,
    anomaly_code VARCHAR(64) NOT NULL,
    bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id) ON DELETE CASCADE,
    anomaly_type VARCHAR(60) NOT NULL,
    severity VARCHAR(30) NOT NULL,
    observed_value VARCHAR(128),
    baseline_value VARCHAR(128),
    deviation_percentage NUMERIC(8, 2),
    explanation TEXT NOT NULL,
    evidence_reference TEXT,
    review_status VARCHAR(30) NOT NULL DEFAULT 'DETECTED',
    officer_remarks TEXT,
    contractor_explanation TEXT,
    reviewed_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bid_anomalies_bid ON bid_anomalies(bid_id);

-- 21. Tender Awards
CREATE TABLE IF NOT EXISTS tender_awards (
    id VARCHAR(36) PRIMARY KEY,
    award_number VARCHAR(64) NOT NULL UNIQUE,
    tender_id VARCHAR(36) NOT NULL UNIQUE REFERENCES tenders(id) ON DELETE CASCADE,
    winning_bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id),
    recommended_bid_id VARCHAR(36) REFERENCES contractor_bids(id) ON DELETE SET NULL,
    contractor_id VARCHAR(36) NOT NULL REFERENCES vendors(id),
    approved_amount NUMERIC(18, 2) NOT NULL CHECK (approved_amount >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    approving_authority VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    differs_from_recommendation BOOLEAN NOT NULL DEFAULT FALSE,
    justification TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'RECOMMENDED',
    award_summary_ref VARCHAR(500),
    recommended_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    awarded_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_awards_tender ON tender_awards(tender_id);
CREATE INDEX IF NOT EXISTS idx_awards_contractor ON tender_awards(contractor_id);

-- 22. Bid Execution Baselines (Bid-to-Execution Promise Tracker Baseline)
CREATE TABLE IF NOT EXISTS bid_execution_baselines (
    id VARCHAR(36) PRIMARY KEY,
    award_id VARCHAR(36) NOT NULL UNIQUE REFERENCES tender_awards(id) ON DELETE CASCADE,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id),
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id),
    accepted_bid_id VARCHAR(36) NOT NULL REFERENCES contractor_bids(id),
    contractor_id VARCHAR(36) NOT NULL REFERENCES vendors(id),
    vendor_agreement_id VARCHAR(36) REFERENCES vendor_agreements(id) ON DELETE SET NULL,
    approved_amount NUMERIC(18, 2) NOT NULL,
    promised_duration_days INTEGER NOT NULL,
    promised_workers INTEGER NOT NULL DEFAULT 0,
    promised_engineers INTEGER NOT NULL DEFAULT 0,
    promised_supervisors INTEGER NOT NULL DEFAULT 0,
    promised_excavators INTEGER NOT NULL DEFAULT 0,
    promised_equipment_total INTEGER NOT NULL DEFAULT 0,
    promised_milestones INTEGER NOT NULL DEFAULT 0,
    baseline_version INTEGER NOT NULL DEFAULT 1,
    baseline_snapshot_json TEXT,
    approved_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_baseline_project ON bid_execution_baselines(project_id);
CREATE INDEX IF NOT EXISTS idx_baseline_contractor ON bid_execution_baselines(contractor_id);

-- 23. Execution Commitment Deviations
CREATE TABLE IF NOT EXISTS execution_commitment_deviations (
    id VARCHAR(36) PRIMARY KEY,
    deviation_code VARCHAR(64) NOT NULL UNIQUE,
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id),
    baseline_id VARCHAR(36) NOT NULL REFERENCES bid_execution_baselines(id) ON DELETE CASCADE,
    deviation_type VARCHAR(60) NOT NULL,
    promised_value VARCHAR(128) NOT NULL,
    actual_value VARCHAR(128) NOT NULL,
    variance_pct NUMERIC(8, 2),
    severity VARCHAR(30) NOT NULL,
    evidence_reference TEXT,
    explanation TEXT NOT NULL,
    review_status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    pm_investigation_notes TEXT,
    reviewed_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_deviations_project ON execution_commitment_deviations(project_id);
CREATE INDEX IF NOT EXISTS idx_deviations_baseline ON execution_commitment_deviations(baseline_id);

-- 24. Tender Evaluation Committee
CREATE TABLE IF NOT EXISTS tender_evaluation_committee (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id),
    committee_role VARCHAR(50) NOT NULL,
    permissions VARCHAR(255),
    conflict_of_interest_declared BOOLEAN NOT NULL DEFAULT FALSE,
    coi_declaration_notes TEXT,
    coi_declared_at TIMESTAMP WITH TIME ZONE,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_committee_tender_user UNIQUE (tender_id, user_id)
);

-- 25. Tender Audit Events (SHA-256 Tamper-Evident Chain)
CREATE TABLE IF NOT EXISTS tender_audit_events (
    id VARCHAR(36) PRIMARY KEY,
    tender_id VARCHAR(36) NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    bid_id VARCHAR(36),
    actor_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(255),
    actor_role VARCHAR(64),
    action VARCHAR(80) NOT NULL,
    event_data TEXT NOT NULL,
    previous_hash VARCHAR(64) NOT NULL,
    current_hash VARCHAR(64) NOT NULL,
    sequence_number BIGINT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tender_audit_tender ON tender_audit_events(tender_id, sequence_number);
