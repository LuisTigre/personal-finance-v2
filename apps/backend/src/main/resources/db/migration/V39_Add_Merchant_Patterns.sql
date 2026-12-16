-- Admin rules that map merchant text to a store, e.g. "ZABKA" in PL is Żabka.
-- Plain words, not regular expressions. Country null means every country.
CREATE TABLE IF NOT EXISTS merchant_patterns (
    id UUID PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    pattern VARCHAR(120) NOT NULL,
    country VARCHAR(2),
    priority INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_merchant_patterns_store ON merchant_patterns (store_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_merchant_patterns_rule ON merchant_patterns (LOWER(pattern), COALESCE(country, ''));
