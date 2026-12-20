-- InfraPulse AI - WorkerTrust Video KYC & Pre-Shift Identity Verification Gate Schema
-- V19__workertrust_video_kyc.sql: Shifts, KYC consents, challenges, sessions, results, authorizations, revocations, and policy controls

CREATE SEQUENCE IF NOT EXISTS worker_kyc_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS worker_shift_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS worker_auth_seq START WITH 1001 INCREMENT BY 1;

-- 1. Extend worker_trust_policies with configurable Video KYC thresholds & key metadata
ALTER TABLE worker_trust_policies
    ADD COLUMN IF NOT EXISTS kyc_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS kyc_face_match_threshold DOUBLE PRECISION NOT NULL DEFAULT 0.62,
    ADD COLUMN IF NOT EXISTS kyc_weak_match_threshold DOUBLE PRECISION NOT NULL DEFAULT 0.48,
    ADD COLUMN IF NOT EXISTS kyc_liveness_threshold DOUBLE PRECISION NOT NULL DEFAULT 0.55,
    ADD COLUMN IF NOT EXISTS kyc_max_gps_accuracy_meters DOUBLE PRECISION NOT NULL DEFAULT 50.0,
    ADD COLUMN IF NOT EXISTS kyc_challenge_ttl_seconds INTEGER NOT NULL DEFAULT 180,
    ADD COLUMN IF NOT EXISTS kyc_auth_expiry_minutes INTEGER NOT NULL DEFAULT 480,
    ADD COLUMN IF NOT EXISTS kyc_temp_retention_seconds INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS kyc_policy_version VARCHAR(50) NOT NULL DEFAULT 'WT-KYC-2026-V1',
    ADD COLUMN IF NOT EXISTS active_signing_key_version VARCHAR(64) NOT NULL DEFAULT 'WT-KEY-2026-V1';

-- 2. Worker Shifts (Shift-bound scheduling linked to project, work zone, vendor & worker assignment)
CREATE TABLE IF NOT EXISTS worker_shifts (
    id VARCHAR(36) PRIMARY KEY,
    shift_code VARCHAR(50) UNIQUE NOT NULL,
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    work_zone_id VARCHAR(36) NOT NULL REFERENCES work_zones(id) ON DELETE CASCADE,
    vendor_id VARCHAR(36) REFERENCES vendors(id) ON DELETE SET NULL,
    worker_assignment_id VARCHAR(36) REFERENCES worker_project_assignments(id) ON DELETE SET NULL,
    shift_name VARCHAR(120) NOT NULL,
    shift_date DATE NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    shift_status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_by VARCHAR(36) REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_worker_shifts_project ON worker_shifts(project_id);
CREATE INDEX IF NOT EXISTS idx_worker_shifts_zone ON worker_shifts(work_zone_id);
CREATE INDEX IF NOT EXISTS idx_worker_shifts_date ON worker_shifts(shift_date);
CREATE INDEX IF NOT EXISTS idx_worker_shifts_status ON worker_shifts(shift_status);

-- 3. Explicit Informed Biometric & KYC Verification Consents
CREATE TABLE IF NOT EXISTS worker_verification_consents (
    id VARCHAR(36) PRIMARY KEY,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    policy_version VARCHAR(50) NOT NULL,
    consent_status VARCHAR(32) NOT NULL DEFAULT 'GRANTED',
    purpose_notice TEXT NOT NULL,
    processing_service VARCHAR(120) NOT NULL DEFAULT 'InfraPulse Worker KYC Service',
    retention_disclosure VARCHAR(255) NOT NULL,
    alternative_method_notice TEXT NOT NULL,
    consented_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    withdrawal_at TIMESTAMP WITH TIME ZONE,
    recorded_by VARCHAR(36) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_kyc_consents_worker ON worker_verification_consents(worker_id);
CREATE INDEX IF NOT EXISTS idx_kyc_consents_status ON worker_verification_consents(consent_status);

-- 4. One-Time Server-Generated Liveness Challenges (Anti-Replay Protection)
CREATE TABLE IF NOT EXISTS worker_verification_challenges (
    id VARCHAR(36) PRIMARY KEY,
    challenge_code VARCHAR(64) UNIQUE NOT NULL,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    work_zone_id VARCHAR(36) NOT NULL REFERENCES work_zones(id) ON DELETE CASCADE,
    shift_id VARCHAR(36) NOT NULL REFERENCES worker_shifts(id) ON DELETE CASCADE,
    challenge_type VARCHAR(32) NOT NULL,
    nonce VARCHAR(128) NOT NULL,
    issued_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE,
    issued_by VARCHAR(36) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_kyc_challenges_worker ON worker_verification_challenges(worker_id);
CREATE INDEX IF NOT EXISTS idx_kyc_challenges_expires ON worker_verification_challenges(expires_at);

-- 5. Video KYC Verification Sessions
CREATE TABLE IF NOT EXISTS worker_kyc_sessions (
    id VARCHAR(36) PRIMARY KEY,
    session_reference VARCHAR(64) UNIQUE NOT NULL,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    work_zone_id VARCHAR(36) NOT NULL REFERENCES work_zones(id) ON DELETE CASCADE,
    shift_id VARCHAR(36) NOT NULL REFERENCES worker_shifts(id) ON DELETE CASCADE,
    consent_id VARCHAR(36) REFERENCES worker_verification_consents(id),
    challenge_id VARCHAR(36) REFERENCES worker_verification_challenges(id),
    initiated_by VARCHAR(36) REFERENCES users(id),
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    gps_lat DOUBLE PRECISION,
    gps_lng DOUBLE PRECISION,
    gps_accuracy DOUBLE PRECISION,
    geofence_status VARCHAR(40) NOT NULL DEFAULT 'UNVERIFIED_NO_GPS',
    distance_meters DOUBLE PRECISION,
    geofence_message VARCHAR(500),
    capture_metadata_json TEXT,
    manual_review_requested BOOLEAN NOT NULL DEFAULT FALSE,
    failure_summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_kyc_sessions_worker ON worker_kyc_sessions(worker_id);
CREATE INDEX IF NOT EXISTS idx_kyc_sessions_project ON worker_kyc_sessions(project_id);
CREATE INDEX IF NOT EXISTS idx_kyc_sessions_zone ON worker_kyc_sessions(work_zone_id);
CREATE INDEX IF NOT EXISTS idx_kyc_sessions_status ON worker_kyc_sessions(status);
CREATE INDEX IF NOT EXISTS idx_kyc_sessions_created ON worker_kyc_sessions(created_at);

-- 6. KYC Verification Attempts
CREATE TABLE IF NOT EXISTS worker_kyc_attempts (
    id VARCHAR(36) PRIMARY KEY,
    session_id VARCHAR(36) NOT NULL REFERENCES worker_kyc_sessions(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(40) NOT NULL,
    processing_duration_ms BIGINT,
    service_http_status INTEGER,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_kyc_attempts_session ON worker_kyc_attempts(session_id);

-- 7. Structured Verification Results (Privacy-Minimized: Masked References Only)
CREATE TABLE IF NOT EXISTS worker_kyc_results (
    id VARCHAR(36) PRIMARY KEY,
    session_id VARCHAR(36) NOT NULL REFERENCES worker_kyc_sessions(id) ON DELETE CASCADE,
    attempt_id VARCHAR(36) REFERENCES worker_kyc_attempts(id) ON DELETE SET NULL,
    document_type VARCHAR(48),
    masked_document_reference VARCHAR(100),
    ocr_status VARCHAR(40) NOT NULL,
    ocr_confidence DOUBLE PRECISION,
    face_match_status VARCHAR(40) NOT NULL,
    face_match_tier VARCHAR(40),
    face_match_score DOUBLE PRECISION,
    liveness_status VARCHAR(40) NOT NULL,
    liveness_score DOUBLE PRECISION,
    liveness_method VARCHAR(80),
    geofence_status VARCHAR(40) NOT NULL,
    enhancement_backend VARCHAR(80),
    model_version VARCHAR(80) NOT NULL,
    policy_version VARCHAR(50) NOT NULL,
    review_status VARCHAR(40) NOT NULL DEFAULT 'NOT_REQUIRED',
    reviewed_by VARCHAR(36) REFERENCES users(id),
    review_notes TEXT,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_kyc_results_session ON worker_kyc_results(session_id);
CREATE INDEX IF NOT EXISTS idx_kyc_results_review ON worker_kyc_results(review_status);

-- 8. Shift-Bound Signed Authorization Credentials
CREATE TABLE IF NOT EXISTS worker_shift_authorizations (
    id VARCHAR(36) PRIMARY KEY,
    public_reference VARCHAR(64) UNIQUE NOT NULL,
    worker_id VARCHAR(36) NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    work_zone_id VARCHAR(36) NOT NULL REFERENCES work_zones(id) ON DELETE CASCADE,
    shift_id VARCHAR(36) NOT NULL REFERENCES worker_shifts(id) ON DELETE CASCADE,
    session_id VARCHAR(36) NOT NULL REFERENCES worker_kyc_sessions(id) ON DELETE CASCADE,
    jwt_jti VARCHAR(64) UNIQUE NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    issued_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'AUTHORIZED',
    audit_event_hash VARCHAR(64),
    signing_key_version VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_shift_auth_worker ON worker_shift_authorizations(worker_id);
CREATE INDEX IF NOT EXISTS idx_shift_auth_scope ON worker_shift_authorizations(worker_id, project_id, work_zone_id, shift_id, status);
CREATE INDEX IF NOT EXISTS idx_shift_auth_expires ON worker_shift_authorizations(expires_at);

-- 9. Authorization Revocations
CREATE TABLE IF NOT EXISTS worker_authorization_revocations (
    id VARCHAR(36) PRIMARY KEY,
    authorization_id VARCHAR(36) NOT NULL REFERENCES worker_shift_authorizations(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    revoked_by VARCHAR(36) NOT NULL REFERENCES users(id),
    revoked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_revocations_auth ON worker_authorization_revocations(authorization_id);

-- 10. Deterministic Verification Audit Receipts Linked to SHA-256 Chain
CREATE TABLE IF NOT EXISTS worker_verification_audit_events (
    id VARCHAR(36) PRIMARY KEY,
    event_reference VARCHAR(64) UNIQUE NOT NULL,
    session_id VARCHAR(36) NOT NULL REFERENCES worker_kyc_sessions(id) ON DELETE CASCADE,
    authorization_id VARCHAR(36) REFERENCES worker_shift_authorizations(id) ON DELETE SET NULL,
    audit_event_id VARCHAR(36) REFERENCES audit_events(id) ON DELETE SET NULL,
    previous_hash VARCHAR(64) NOT NULL,
    event_hash VARCHAR(64) NOT NULL,
    canonical_payload_json TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_verif_audit_session ON worker_verification_audit_events(session_id);
CREATE INDEX IF NOT EXISTS idx_verif_audit_auth ON worker_verification_audit_events(authorization_id);
