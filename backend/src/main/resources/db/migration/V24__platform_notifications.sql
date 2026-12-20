-- Stage 7: Cross-Portal Persistent Platform Notifications & Real-Time SSE Stream Support
CREATE TABLE IF NOT EXISTS platform_notifications (
    id VARCHAR(36) PRIMARY KEY,
    recipient_user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(64) NOT NULL,
    severity VARCHAR(32) NOT NULL DEFAULT 'INFO',
    event_type VARCHAR(96) NOT NULL,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    reference_type VARCHAR(64),
    reference_id VARCHAR(64),
    deep_link VARCHAR(255),
    dedupe_key VARCHAR(160),
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_platform_notif_recipient_dedupe UNIQUE (recipient_user_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS idx_platform_notif_recipient_created
    ON platform_notifications (recipient_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_notif_recipient_unread
    ON platform_notifications (recipient_user_id, read_at);
