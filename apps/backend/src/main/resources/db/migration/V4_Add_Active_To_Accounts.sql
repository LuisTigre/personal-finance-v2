-- Add active flag required by Account entity for soft-delete behavior
ALTER TABLE accounts
ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
