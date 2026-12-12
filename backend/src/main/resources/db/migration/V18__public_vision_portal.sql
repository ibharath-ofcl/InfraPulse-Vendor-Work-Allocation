-- InfraPulse AI - InfraPulse Public Vision Module 1 Schema Migration
-- V18__public_vision_portal.sql: Public project discovery, curated milestones, public timeline, and verified media provenance

CREATE SEQUENCE IF NOT EXISTS public_project_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public_media_seq START WITH 1001 INCREMENT BY 1;

-- 1. Public Project Profiles (Curated Public Transparency View of Internal Projects)
CREATE TABLE IF NOT EXISTS public_project_profiles (
    id VARCHAR(36) PRIMARY KEY,
    project_id VARCHAR(36) NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    public_code VARCHAR(64) NOT NULL UNIQUE,
    publication_status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    public_title VARCHAR(255) NOT NULL,
    public_summary TEXT,
    public_authority VARCHAR(255),
    city_locality VARCHAR(150),
    public_category VARCHAR(80) NOT NULL,
    public_status_override VARCHAR(32),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    featured_rank INTEGER,
    is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
    show_budget BOOLEAN NOT NULL DEFAULT FALSE,
    progress_disclosure_note VARCHAR(500),
    hero_media_code VARCHAR(64),
    submitted_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    approved_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    submitted_at TIMESTAMP WITH TIME ZONE,
    approved_at TIMESTAMP WITH TIME ZONE,
    published_at TIMESTAMP WITH TIME ZONE,
    last_verified_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pub_proj_status ON public_project_profiles(publication_status);
CREATE INDEX IF NOT EXISTS idx_pub_proj_category ON public_project_profiles(public_category);
CREATE INDEX IF NOT EXISTS idx_pub_proj_city ON public_project_profiles(city_locality);
CREATE INDEX IF NOT EXISTS idx_pub_proj_featured ON public_project_profiles(is_featured, featured_rank);
CREATE INDEX IF NOT EXISTS idx_pub_proj_published_at ON public_project_profiles(published_at);

-- 2. Curated Public Milestone Disclosures
CREATE TABLE IF NOT EXISTS public_milestone_disclosures (
    id VARCHAR(36) PRIMARY KEY,
    public_profile_id VARCHAR(36) NOT NULL REFERENCES public_project_profiles(id) ON DELETE CASCADE,
    milestone_id VARCHAR(36) NOT NULL UNIQUE REFERENCES project_milestones(id) ON DELETE CASCADE,
    public_title VARCHAR(255),
    public_description TEXT,
    public_status_override VARCHAR(32),
    display_order INTEGER NOT NULL DEFAULT 1,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMP WITH TIME ZONE,
    updated_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pub_milestone_profile ON public_milestone_disclosures(public_profile_id, is_published, display_order);

-- 3. Public Project Timeline Events
CREATE TABLE IF NOT EXISTS public_project_timeline_events (
    id VARCHAR(36) PRIMARY KEY,
    public_profile_id VARCHAR(36) NOT NULL REFERENCES public_project_profiles(id) ON DELETE CASCADE,
    event_type VARCHAR(40) NOT NULL,
    event_date TIMESTAMP WITH TIME ZONE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    source_label VARCHAR(150) NOT NULL DEFAULT 'Verified Public Update',
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pub_timeline_profile ON public_project_timeline_events(public_profile_id, is_published, event_date);

-- 4. Public & Curated Project Media Assets with Mandatory Provenance Labels
CREATE TABLE IF NOT EXISTS project_media_assets (
    id VARCHAR(36) PRIMARY KEY,
    public_media_code VARCHAR(64) NOT NULL UNIQUE,
    public_profile_id VARCHAR(36) NOT NULL REFERENCES public_project_profiles(id) ON DELETE CASCADE,
    work_evidence_id VARCHAR(36) REFERENCES work_evidence(id) ON DELETE SET NULL,
    storage_key VARCHAR(500) NOT NULL,
    media_type VARCHAR(48) NOT NULL,
    approval_status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    title VARCHAR(255) NOT NULL,
    caption TEXT,
    source_label VARCHAR(160) NOT NULL,
    disclosure_text VARCHAR(500) NOT NULL,
    is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
    captured_at TIMESTAMP WITH TIME ZONE,
    display_order INTEGER NOT NULL DEFAULT 1,
    mime_type VARCHAR(100) NOT NULL DEFAULT 'image/jpeg',
    file_size_bytes BIGINT,
    created_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    approved_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    published_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pub_media_profile_status ON project_media_assets(public_profile_id, approval_status, display_order);
CREATE INDEX IF NOT EXISTS idx_pub_media_type ON project_media_assets(media_type);
