-- InfraPulse AI - Phase 2 Production Readiness & Storage Persistence
-- V22__production_readiness_persistence.sql: Citizen Connect grievances and unified file storage registry

CREATE SEQUENCE IF NOT EXISTS citizen_report_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS file_object_seq START WITH 1001 INCREMENT BY 1;

-- 1. Persistent Citizen Connect Civic Grievances & Resolution Workflow
CREATE TABLE IF NOT EXISTS citizen_reports (
    id VARCHAR(36) PRIMARY KEY,
    report_code VARCHAR(64) NOT NULL UNIQUE,
    public_profile_id VARCHAR(36) REFERENCES public_project_profiles(id) ON DELETE SET NULL,
    project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    work_zone_id VARCHAR(36) REFERENCES work_zones(id) ON DELETE SET NULL,
    category VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    locality VARCHAR(160),
    pin_code VARCHAR(12),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    reporter_name VARCHAR(120),
    reporter_contact VARCHAR(160),
    status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
    priority VARCHAR(24) NOT NULL DEFAULT 'MEDIUM',
    resolution_notes TEXT,
    assigned_to_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_citizen_report_status CHECK (status IN ('SUBMITTED', 'ACKNOWLEDGED', 'IN_REVIEW', 'ACTION_ASSIGNED', 'RESOLVED', 'CLOSED', 'REJECTED')),
    CONSTRAINT chk_citizen_report_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'))
);

CREATE INDEX IF NOT EXISTS idx_citizen_reports_status ON citizen_reports(status, created_at);
CREATE INDEX IF NOT EXISTS idx_citizen_reports_category ON citizen_reports(category);
CREATE INDEX IF NOT EXISTS idx_citizen_reports_pincode ON citizen_reports(pin_code);
CREATE INDEX IF NOT EXISTS idx_citizen_reports_profile ON citizen_reports(public_profile_id);
CREATE INDEX IF NOT EXISTS idx_citizen_reports_project ON citizen_reports(project_id);

-- 2. Unified File Object Registry (Metadata Anchored in PostgreSQL across Storage Providers)
CREATE TABLE IF NOT EXISTS stored_file_objects (
    id VARCHAR(36) PRIMARY KEY,
    file_code VARCHAR(64) NOT NULL UNIQUE,
    original_filename VARCHAR(255) NOT NULL,
    storage_provider VARCHAR(32) NOT NULL DEFAULT 'LOCAL',
    storage_key VARCHAR(512) NOT NULL UNIQUE,
    mime_type VARCHAR(120) NOT NULL DEFAULT 'application/octet-stream',
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    sha256_checksum VARCHAR(64) NOT NULL,
    related_module VARCHAR(64) NOT NULL,
    related_entity_id VARCHAR(64),
    project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    uploaded_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    access_classification VARCHAR(32) NOT NULL DEFAULT 'INTERNAL_RESTRICTED',
    encrypted_at_rest BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_stored_file_provider CHECK (storage_provider IN ('LOCAL', 'S3', 'AZURE_BLOB')),
    CONSTRAINT chk_stored_file_classification CHECK (access_classification IN ('PUBLIC_APPROVED', 'INTERNAL_RESTRICTED', 'CONFIDENTIAL_PII'))
);

CREATE INDEX IF NOT EXISTS idx_stored_file_module_entity ON stored_file_objects(related_module, related_entity_id);
CREATE INDEX IF NOT EXISTS idx_stored_file_project ON stored_file_objects(project_id);
CREATE INDEX IF NOT EXISTS idx_stored_file_sha256 ON stored_file_objects(sha256_checksum);
