-- Recurring bills, subscriptions and income, kept per environment on the server,
-- and the link from a transaction to the item it pays.
CREATE TABLE IF NOT EXISTS recurring_items (
    id UUID PRIMARY KEY,
    environment_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    emoji VARCHAR(16),
    type VARCHAR(10) NOT NULL DEFAULT 'EXPENSE',
    merchant_pattern VARCHAR(120),
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    amount NUMERIC(38, 2) NOT NULL,
    amount_mode VARCHAR(10) NOT NULL DEFAULT 'EXACT',
    amount_min NUMERIC(38, 2),
    amount_max NUMERIC(38, 2),
    currency VARCHAR(3) NOT NULL,
    frequency_unit VARCHAR(10) NOT NULL DEFAULT 'MONTH',
    frequency_interval INT NOT NULL DEFAULT 1,
    next_date DATE NOT NULL,
    auto_review VARCHAR(10) NOT NULL DEFAULT 'NEVER',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    source VARCHAR(10) NOT NULL DEFAULT 'MANUAL',
    created_by_id UUID REFERENCES users(id),
    updated_by_id UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_recurring_items_env_next ON recurring_items (environment_id, active, next_date);

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS recurring_item_id UUID REFERENCES recurring_items(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_transactions_recurring_item ON transactions (recurring_item_id);
