-- InfraPulse AI - WorkerTrust Video KYC Stage 5 Gate Enforcement Schema Extensions
-- V20__workertrust_gate_enforcement.sql: Configurable gate enforcement policies & traceability columns

ALTER TABLE worker_trust_policies
    ADD COLUMN IF NOT EXISTS require_pre_shift_kyc_for_site_entry BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS require_pre_shift_kyc_for_evidence BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS require_pre_shift_kyc_for_work_execution BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE worker_site_access
    ADD COLUMN IF NOT EXISTS shift_authorization_ref VARCHAR(64),
    ADD COLUMN IF NOT EXISTS shift_id VARCHAR(36) REFERENCES worker_shifts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_site_access_auth_ref ON worker_site_access(shift_authorization_ref);

ALTER TABLE work_evidence
    ADD COLUMN IF NOT EXISTS shift_authorization_ref VARCHAR(64),
    ADD COLUMN IF NOT EXISTS worker_id VARCHAR(36) REFERENCES workers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_work_evidence_auth_ref ON work_evidence(shift_authorization_ref);

ALTER TABLE work_assignments
    ADD COLUMN IF NOT EXISTS shift_authorization_ref VARCHAR(64);
