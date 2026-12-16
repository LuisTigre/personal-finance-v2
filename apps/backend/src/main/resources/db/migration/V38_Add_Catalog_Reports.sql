-- Users report a wrong logo or name on a bank or store; admins work through them.
-- Keeps the merchant text the bank sent, never the transaction, so admins see no payments.
CREATE TABLE IF NOT EXISTS catalog_reports (
    id UUID PRIMARY KEY,
    target_type VARCHAR(10) NOT NULL,
    target_id UUID NOT NULL,
    reason VARCHAR(20) NOT NULL,
    comment VARCHAR(500),
    suggested_logo_url VARCHAR(512),
    merchant_raw VARCHAR(255),
    reported_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(10) NOT NULL DEFAULT 'OPEN',
    resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_catalog_reports_status ON catalog_reports (status, created_at);
CREATE INDEX IF NOT EXISTS ix_catalog_reports_target ON catalog_reports (target_type, target_id, status);

-- When a store's or bank's name, badge, colours or logo last changed.
ALTER TABLE stores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;
ALTER TABLE banks ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP;
