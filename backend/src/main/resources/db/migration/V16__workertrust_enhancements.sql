-- InfraPulse AI - WorkerTrust Module Enhancements
-- V16__workertrust_enhancements.sql: Worker profile fields, encrypted/consented verification, GPS disclosure, incident evidence, and Admin policies

ALTER TABLE workers ADD COLUMN IF NOT EXISTS address_summary VARCHAR(500);
ALTER TABLE workers ADD COLUMN IF NOT EXISTS experience_years INTEGER DEFAULT 0;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS qualifications TEXT;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS safety_training_details TEXT;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE worker_documents ADD COLUMN IF NOT EXISTS sha256_checksum VARCHAR(64);
ALTER TABLE worker_documents ADD COLUMN IF NOT EXISTS storage_key VARCHAR(500);

ALTER TABLE worker_identity_verifications ADD COLUMN IF NOT EXISTS consent_id VARCHAR(36) REFERENCES worker_consents(id);
ALTER TABLE worker_identity_verifications ADD COLUMN IF NOT EXISTS purpose_explanation TEXT;
ALTER TABLE worker_identity_verifications ADD COLUMN IF NOT EXISTS encrypted_reference TEXT;
ALTER TABLE worker_identity_verifications ADD COLUMN IF NOT EXISTS expiry_date DATE;

ALTER TABLE worker_site_access ADD COLUMN IF NOT EXISTS action_type VARCHAR(20) NOT NULL DEFAULT 'ENTRY';
ALTER TABLE worker_site_access ADD COLUMN IF NOT EXISTS gps_latitude DOUBLE PRECISION;
ALTER TABLE worker_site_access ADD COLUMN IF NOT EXISTS gps_longitude DOUBLE PRECISION;
ALTER TABLE worker_site_access ADD COLUMN IF NOT EXISTS location_source VARCHAR(50) NOT NULL DEFAULT 'NOT_PROVIDED';

ALTER TABLE worker_incidents ADD COLUMN IF NOT EXISTS evidence_reference VARCHAR(500);
ALTER TABLE worker_incidents ADD COLUMN IF NOT EXISTS involved_worker_ids TEXT;

CREATE TABLE IF NOT EXISTS worker_trust_policies (
    id VARCHAR(36) PRIMARY KEY,
    policy_key VARCHAR(100) UNIQUE NOT NULL,
    require_informed_consent BOOLEAN NOT NULL DEFAULT TRUE,
    require_identity_verification BOOLEAN NOT NULL DEFAULT TRUE,
    allow_aadhaar_offline BOOLEAN NOT NULL DEFAULT TRUE,
    allow_pan_tax_only BOOLEAN NOT NULL DEFAULT TRUE,
    require_valid_safety_training BOOLEAN NOT NULL DEFAULT TRUE,
    enforce_strict_qr_only BOOLEAN NOT NULL DEFAULT FALSE,
    qr_validity_days INTEGER NOT NULL DEFAULT 180,
    qr_rotation_days INTEGER NOT NULL DEFAULT 90,
    max_document_size_mb INTEGER NOT NULL DEFAULT 10,
    updated_by VARCHAR(36) REFERENCES users(id),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO worker_trust_policies (
    id, policy_key, require_informed_consent, require_identity_verification,
    allow_aadhaar_offline, allow_pan_tax_only, require_valid_safety_training,
    enforce_strict_qr_only, qr_validity_days, qr_rotation_days, max_document_size_mb
) VALUES (
    'wt-policy-default', 'DEFAULT', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, 180, 90, 10
) ON CONFLICT (policy_key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_workers_archived ON workers(archived);
CREATE INDEX IF NOT EXISTS idx_worker_site_action ON worker_site_access(action_type);
