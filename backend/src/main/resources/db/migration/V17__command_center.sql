-- InfraPulse AI - Module 1: Command Center Schema Migration
-- V17__command_center.sql: Creates dashboard_preferences, operational_alerts, and alert_acknowledgements tables

-- 1. Operator Command Center Preferences
CREATE TABLE IF NOT EXISTS dashboard_preferences (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    default_project_id VARCHAR(36) REFERENCES projects(id) ON DELETE SET NULL,
    auto_refresh_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    refresh_interval_seconds INTEGER NOT NULL DEFAULT 60,
    compact_kpis BOOLEAN NOT NULL DEFAULT FALSE,
    preferred_map_layer VARCHAR(50) NOT NULL DEFAULT 'STATUS',
    saved_filters_json TEXT,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_dashboard_prefs_user ON dashboard_preferences(user_id);

-- 2. Centralized Real-Database Operational Alerts
CREATE TABLE IF NOT EXISTS operational_alerts (
    id VARCHAR(36) PRIMARY KEY,
    alert_code VARCHAR(100) NOT NULL UNIQUE,
    alert_category VARCHAR(60) NOT NULL,
    severity VARCHAR(30) NOT NULL,
    source_module VARCHAR(60) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    project_id VARCHAR(36) REFERENCES projects(id) ON DELETE CASCADE,
    work_zone_id VARCHAR(36) REFERENCES work_zones(id) ON DELETE SET NULL,
    vendor_id VARCHAR(36) REFERENCES vendors(id) ON DELETE SET NULL,
    assignment_id VARCHAR(36) REFERENCES work_assignments(id) ON DELETE SET NULL,
    reference_type VARCHAR(60),
    reference_id VARCHAR(36),
    responsible_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolved_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_op_alerts_status ON operational_alerts(status);
CREATE INDEX IF NOT EXISTS idx_op_alerts_severity ON operational_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_op_alerts_category ON operational_alerts(alert_category);
CREATE INDEX IF NOT EXISTS idx_op_alerts_project ON operational_alerts(project_id);
CREATE INDEX IF NOT EXISTS idx_op_alerts_vendor ON operational_alerts(vendor_id);
CREATE INDEX IF NOT EXISTS idx_op_alerts_created ON operational_alerts(created_at);

-- 3. Immutable Alert Acknowledgement & Resolution Audit Trail
CREATE TABLE IF NOT EXISTS alert_acknowledgements (
    id VARCHAR(36) PRIMARY KEY,
    alert_id VARCHAR(36) NOT NULL REFERENCES operational_alerts(id) ON DELETE CASCADE,
    actor_id VARCHAR(36) NOT NULL REFERENCES users(id),
    action_type VARCHAR(30) NOT NULL,
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alert_ack_alert ON alert_acknowledgements(alert_id);
CREATE INDEX IF NOT EXISTS idx_alert_ack_actor ON alert_acknowledgements(actor_id);
