-- InfraPulse AI - Phase 3 Optimistic/Pessimistic Locking, Audit Sequence, Integrity Constraints & Async AI Job Tracking
-- V23__phase3_locking_and_audit_sequence.sql

-- 1. Ensure persistent audit sequence exists and synchronize past any pre-existing AUD-<num> rows
CREATE SEQUENCE IF NOT EXISTS audit_seq START WITH 1001 INCREMENT BY 1;

DO $$
DECLARE
    max_aud BIGINT;
BEGIN
    SELECT COALESCE(MAX(CAST(SUBSTRING(event_code FROM 5) AS BIGINT)), 1000)
    INTO max_aud
    FROM audit_events
    WHERE event_code ~ '^AUD-[0-9]+$';

    IF max_aud >= 1001 THEN
        PERFORM setval('audit_seq', max_aud);
    END IF;
END $$;

-- 2. Optimistic locking version columns on all high-contention mutable aggregates
ALTER TABLE projects ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE work_zones ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE work_assignments ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE tender_awards ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE project_milestones ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE vendor_payment_requests ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE payment_authorizations ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE citizen_reports ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

-- 3. Strict database uniqueness guarantees against concurrent race duplicates
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uk_tender_audit_seq'
    ) THEN
        ALTER TABLE tender_audit_events
            ADD CONSTRAINT uk_tender_audit_seq UNIQUE (tender_id, sequence_number);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uk_pa_payment_request'
    ) THEN
        ALTER TABLE payment_authorizations
            ADD CONSTRAINT uk_pa_payment_request UNIQUE (payment_request_id);
    END IF;
END $$;

-- 4. Asynchronous AI Processing Job Tracking Table & Sequence (Phase 3 WP4)
CREATE SEQUENCE IF NOT EXISTS ai_async_job_seq START WITH 1001 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS ai_async_jobs (
    id VARCHAR(36) PRIMARY KEY,
    job_code VARCHAR(64) NOT NULL UNIQUE,
    job_type VARCHAR(64) NOT NULL,
    target_entity_id VARCHAR(64) NOT NULL,
    project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    requested_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    result_entity_id VARCHAR(64),
    result_summary TEXT,
    error_message TEXT,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_ai_async_job_status CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'))
);

CREATE INDEX IF NOT EXISTS idx_ai_async_jobs_status ON ai_async_jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_async_jobs_target ON ai_async_jobs(job_type, target_entity_id);
CREATE INDEX IF NOT EXISTS idx_ai_async_jobs_project ON ai_async_jobs(project_id);
