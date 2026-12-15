-- Kinds of debt (Personal, Mortgage, ...) per environment, so debt accounts can be grouped.
-- Also ensured at startup by DbInitConfig, which seeds the defaults once.
CREATE TABLE IF NOT EXISTS debt_types (
    id UUID PRIMARY KEY,
    environment_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
    name VARCHAR(60) NOT NULL,
    emoji VARCHAR(16),
    sort_order INT NOT NULL DEFAULT 0,
    created_by_id UUID REFERENCES users(id),
    updated_by_id UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_debt_types_env_name ON debt_types (environment_id, lower(name));

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS debt_type_id UUID REFERENCES debt_types(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_accounts_debt_type ON accounts (debt_type_id);
