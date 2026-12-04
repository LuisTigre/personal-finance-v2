-- V17 may have been skipped on the first production deploy (Flyway baselined past it).
-- This migration is fully idempotent and safe to run even if V17 already applied.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS client_ref UUID;

CREATE UNIQUE INDEX IF NOT EXISTS ux_transactions_env_client_ref
    ON transactions (environment_id, client_ref)
    WHERE client_ref IS NOT NULL;
