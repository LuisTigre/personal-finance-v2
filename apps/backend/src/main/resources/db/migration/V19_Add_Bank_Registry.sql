-- Canonical bank registry. Accounts keep their existing columns.
-- account_number holds the account number or IBAN. bank_id is optional
-- so accounts that are not at a registered bank stay valid.
-- Savings are not a column on any table in this change.

CREATE TABLE IF NOT EXISTS banks (
    id               UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    external_id      VARCHAR(64)  NOT NULL UNIQUE,
    full_name        VARCHAR(255) NOT NULL,
    acronym          VARCHAR(32),
    swift_bic        VARCHAR(11)  UNIQUE,
    country          CHAR(2)      NOT NULL,
    primary_color    VARCHAR(7),
    secondary_color  VARCHAR(7),
    logo_url         VARCHAR(512)
);

ALTER TABLE accounts
    ADD COLUMN IF NOT EXISTS bank_id UUID REFERENCES banks (id);

ALTER TABLE accounts
    ADD COLUMN IF NOT EXISTS account_number VARCHAR(34);

CREATE INDEX IF NOT EXISTS idx_accounts_bank_id ON accounts (bank_id);
