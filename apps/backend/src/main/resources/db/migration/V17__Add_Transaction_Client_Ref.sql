-- Key the mobile app gives each captured payment (its local row id). The same payment always
-- carries the same key, so a resend, a lost reply or two uploads at once map to one transaction.
-- Web and manual entries leave it NULL; the index skips them.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS client_ref UUID;

CREATE UNIQUE INDEX IF NOT EXISTS ux_transactions_env_client_ref
    ON transactions (environment_id, client_ref)
    WHERE client_ref IS NOT NULL;
