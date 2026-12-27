-- InfraPulse AI - Worker Support & Welfare Module Schema Migration
-- V25__worker_support_and_welfare.sql: Essential facilities, issue reports, saved places, government schemes & versions, translations, worker welfare profiles, recommendations, interactions, assistant logs, worksite welfare checklists, and worker welfare notifications

-- 1. Concurrency-Safe Code Sequences
CREATE SEQUENCE IF NOT EXISTS facility_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS facility_issue_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS scheme_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS checklist_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS welfare_notif_seq START WITH 1001 INCREMENT BY 1;

-- 2. Nearby Essential Facilities Catalog & Cached Spatial Records
CREATE TABLE IF NOT EXISTS essential_facilities (
    id VARCHAR(36) PRIMARY KEY,
    facility_code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(48) NOT NULL,
    sub_category VARCHAR(80),
    ownership_type VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
    description TEXT,
    address_line VARCHAR(500),
    locality VARCHAR(150),
    district VARCHAR(120),
    state VARCHAR(120),
    pincode VARCHAR(20),
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    price_range_label VARCHAR(120),
    price_min_inr NUMERIC(10, 2),
    price_max_inr NUMERIC(10, 2),
    vegetarian_option BOOLEAN,
    non_vegetarian_option BOOLEAN,
    operating_hours VARCHAR(255),
    contact_phone VARCHAR(80),
    emergency_phone VARCHAR(80),
    provider_rating NUMERIC(3, 2),
    provider_review_count INTEGER,
    availability_status VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
    availability_confirmed_by_provider BOOLEAN NOT NULL DEFAULT FALSE,
    data_provider VARCHAR(48) NOT NULL DEFAULT 'ADMIN_CURATED',
    provider_place_id VARCHAR(160),
    source_url VARCHAR(500),
    verification_status VARCHAR(32) NOT NULL DEFAULT 'UNVERIFIED',
    verified_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    last_verified_at TIMESTAMP WITH TIME ZONE,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_facility_provider_place UNIQUE (data_provider, provider_place_id)
);

CREATE INDEX IF NOT EXISTS idx_facilities_category ON essential_facilities(category);
CREATE INDEX IF NOT EXISTS idx_facilities_verification ON essential_facilities(verification_status);
CREATE INDEX IF NOT EXISTS idx_facilities_pincode ON essential_facilities(pincode);
CREATE INDEX IF NOT EXISTS idx_facilities_coords ON essential_facilities(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_facilities_state ON essential_facilities(state, district);

-- 3. Facility Safety & Condition Issue Reports
CREATE TABLE IF NOT EXISTS facility_issue_reports (
    id VARCHAR(36) PRIMARY KEY,
    issue_code VARCHAR(64) NOT NULL UNIQUE,
    facility_id VARCHAR(36) NOT NULL REFERENCES essential_facilities(id) ON DELETE CASCADE,
    reported_by_worker_id VARCHAR(36) REFERENCES workers(id) ON DELETE SET NULL,
    reported_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    work_zone_id VARCHAR(36) REFERENCES work_zones(id) ON DELETE SET NULL,
    issue_type VARCHAR(48) NOT NULL,
    severity VARCHAR(24) NOT NULL DEFAULT 'MEDIUM',
    description TEXT NOT NULL,
    evidence_file_id VARCHAR(36) REFERENCES stored_file_objects(id) ON DELETE SET NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    resolution_notes TEXT,
    resolved_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_facility_issues_facility ON facility_issue_reports(facility_id, status);
CREATE INDEX IF NOT EXISTS idx_facility_issues_worker ON facility_issue_reports(reported_by_worker_id);
CREATE INDEX IF NOT EXISTS idx_facility_issues_project ON facility_issue_reports(project_id, status);

-- 4. Worker Bookmarked / Saved Essential Facilities
CREATE TABLE IF NOT EXISTS worker_saved_facilities (
    id VARCHAR(36) PRIMARY KEY,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    facility_id VARCHAR(36) NOT NULL REFERENCES essential_facilities(id) ON DELETE CASCADE,
    custom_label VARCHAR(120),
    saved_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_worker_saved_facility UNIQUE (worker_id, facility_id)
);

CREATE INDEX IF NOT EXISTS idx_worker_saved_facilities_worker ON worker_saved_facilities(worker_id, saved_at);

-- 5. Verified Central & State Government Welfare Scheme Catalogue
CREATE TABLE IF NOT EXISTS government_schemes (
    id VARCHAR(36) PRIMARY KEY,
    scheme_code VARCHAR(64) NOT NULL UNIQUE,
    scheme_name VARCHAR(255) NOT NULL,
    government_level VARCHAR(24) NOT NULL,
    state_code VARCHAR(24),
    state_name VARCHAR(120),
    department_name VARCHAR(255) NOT NULL,
    category VARCHAR(48) NOT NULL,
    short_summary TEXT NOT NULL,
    benefits_summary TEXT NOT NULL,
    financial_assistance_summary TEXT,
    eligibility_summary TEXT NOT NULL,
    required_documents_json TEXT,
    application_steps_json TEXT,
    official_website_url VARCHAR(500) NOT NULL,
    official_application_url VARCHAR(500),
    helpline_number VARCHAR(120),
    application_mode VARCHAR(32) NOT NULL DEFAULT 'ONLINE_PORTAL',
    scheme_status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    valid_from DATE,
    valid_until DATE,
    source_reference VARCHAR(500) NOT NULL,
    last_verified_at TIMESTAMP WITH TIME ZONE,
    verified_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    current_version INTEGER NOT NULL DEFAULT 1,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_schemes_level_state ON government_schemes(government_level, state_code);
CREATE INDEX IF NOT EXISTS idx_schemes_category_status ON government_schemes(category, scheme_status);

-- 6. Immutable Government Scheme Audit Snapshots
CREATE TABLE IF NOT EXISTS government_scheme_versions (
    id VARCHAR(36) PRIMARY KEY,
    scheme_id VARCHAR(36) NOT NULL REFERENCES government_schemes(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    snapshot_json TEXT NOT NULL,
    change_summary TEXT,
    verified_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT uk_scheme_version_num UNIQUE (scheme_id, version_number)
);

-- 7. Curated Multilingual Government Scheme Translations
CREATE TABLE IF NOT EXISTS government_scheme_translations (
    id VARCHAR(36) PRIMARY KEY,
    scheme_id VARCHAR(36) NOT NULL REFERENCES government_schemes(id) ON DELETE CASCADE,
    language_code VARCHAR(16) NOT NULL,
    localized_name VARCHAR(255) NOT NULL,
    localized_summary TEXT NOT NULL,
    localized_benefits TEXT NOT NULL,
    localized_eligibility TEXT NOT NULL,
    localized_documents_json TEXT,
    localized_steps_json TEXT,
    translation_status VARCHAR(24) NOT NULL DEFAULT 'VERIFIED',
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_scheme_translation_lang UNIQUE (scheme_id, language_code)
);

CREATE INDEX IF NOT EXISTS idx_scheme_translations_lang ON government_scheme_translations(language_code);

-- 8. Worker Self-Service Support & Eligibility Profile (No Raw Identity Numbers or Biometrics)
CREATE TABLE IF NOT EXISTS worker_support_profiles (
    id VARCHAR(36) PRIMARY KEY,
    worker_id VARCHAR(36) NOT NULL UNIQUE REFERENCES workers(id) ON DELETE CASCADE,
    preferred_language VARCHAR(16) NOT NULL DEFAULT 'en',
    preferred_project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    preferred_work_zone_id VARCHAR(36) REFERENCES work_zones(id) ON DELETE SET NULL,
    home_state VARCHAR(120),
    current_state VARCHAR(120),
    marital_status VARCHAR(32),
    dependents_count INTEGER,
    has_school_going_children BOOLEAN,
    housing_situation VARCHAR(40) NOT NULL DEFAULT 'UNDISCLOSED',
    ration_card_status VARCHAR(48),
    eshram_registered BOOLEAN,
    tnuwwb_registered BOOLEAN,
    bocw_registered BOOLEAN,
    bank_account_active BOOLEAN,
    aadhaar_seeded BOOLEAN,
    disability_support_needed BOOLEAN,
    annual_income_band VARCHAR(64),
    profile_consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
    consent_version VARCHAR(48),
    consented_at TIMESTAMP WITH TIME ZONE,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. Deterministic Explainable Worker Scheme Recommendations
CREATE TABLE IF NOT EXISTS worker_scheme_recommendations (
    id VARCHAR(36) PRIMARY KEY,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    scheme_id VARCHAR(36) NOT NULL REFERENCES government_schemes(id) ON DELETE CASCADE,
    scheme_version INTEGER NOT NULL,
    eligibility_tier VARCHAR(32) NOT NULL,
    matched_rules_json TEXT,
    missing_requirements_json TEXT,
    rule_explanation TEXT NOT NULL,
    evaluated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_worker_scheme_rec UNIQUE (worker_id, scheme_id)
);

CREATE INDEX IF NOT EXISTS idx_worker_scheme_rec_worker ON worker_scheme_recommendations(worker_id, eligibility_tier);

-- 10. Official Government Portal Redirect & Application Interactions Log
CREATE TABLE IF NOT EXISTS worker_scheme_interactions (
    id VARCHAR(36) PRIMARY KEY,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    scheme_id VARCHAR(36) NOT NULL REFERENCES government_schemes(id) ON DELETE CASCADE,
    interaction_type VARCHAR(40) NOT NULL,
    official_url_visited VARCHAR(500),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_worker_scheme_inter_worker ON worker_scheme_interactions(worker_id, created_at);

-- 11. Grounded Welfare Assistant Query Logs
CREATE TABLE IF NOT EXISTS worker_welfare_assistant_logs (
    id VARCHAR(36) PRIMARY KEY,
    worker_id VARCHAR(36) REFERENCES workers(id) ON DELETE SET NULL,
    operator_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    language_code VARCHAR(16) NOT NULL DEFAULT 'en',
    query_text TEXT NOT NULL,
    detected_intent VARCHAR(80) NOT NULL,
    grounding_mode VARCHAR(48) NOT NULL,
    referenced_facility_ids_json TEXT,
    referenced_scheme_ids_json TEXT,
    response_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_welfare_assistant_worker ON worker_welfare_assistant_logs(worker_id, created_at);

-- 12. Worksite Welfare & Essential Provision Checklists (Across 5 Operator Portals)
CREATE TABLE IF NOT EXISTS worksite_welfare_checklists (
    id VARCHAR(36) PRIMARY KEY,
    checklist_code VARCHAR(64) NOT NULL UNIQUE,
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    work_zone_id VARCHAR(36) NOT NULL REFERENCES work_zones(id) ON DELETE CASCADE,
    vendor_id VARCHAR(36) REFERENCES vendors(id) ON DELETE SET NULL,
    assessed_by_user_id VARCHAR(36) NOT NULL REFERENCES users(id),
    drinking_water_status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE_VERIFIED',
    sanitation_status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE_VERIFIED',
    shaded_rest_area_available BOOLEAN NOT NULL DEFAULT FALSE,
    first_aid_kit_available BOOLEAN NOT NULL DEFAULT FALSE,
    nearby_govt_hospital_posted BOOLEAN NOT NULL DEFAULT FALSE,
    csc_welfare_notice_posted BOOLEAN NOT NULL DEFAULT FALSE,
    overall_compliance_status VARCHAR(32) NOT NULL DEFAULT 'ACTION_REQUIRED',
    observations TEXT,
    assessed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_worksite_checklists_project ON worksite_welfare_checklists(project_id, assessed_at);
CREATE INDEX IF NOT EXISTS idx_worksite_checklists_zone ON worksite_welfare_checklists(work_zone_id, assessed_at);

-- 13. Deduplicated Worker-Targeted Welfare Notifications
CREATE TABLE IF NOT EXISTS worker_welfare_notifications (
    id VARCHAR(36) PRIMARY KEY,
    notification_code VARCHAR(64) NOT NULL UNIQUE,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    category VARCHAR(48) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    reference_type VARCHAR(64),
    reference_id VARCHAR(64),
    deep_link VARCHAR(255),
    dedupe_key VARCHAR(160),
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_worker_welfare_notif_dedupe UNIQUE (worker_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS idx_worker_welfare_notif_worker ON worker_welfare_notifications(worker_id, created_at);
CREATE INDEX IF NOT EXISTS idx_worker_welfare_notif_unread ON worker_welfare_notifications(worker_id, read_at);
