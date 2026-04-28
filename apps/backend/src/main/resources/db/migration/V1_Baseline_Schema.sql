-- ============================================================================
-- V1 Baseline Schema
-- Full initial schema derived from Hibernate entity model.
-- All subsequent migrations (V2+) layer on top of this.
-- ============================================================================

-- ── users ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id                  UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    keycloak_sub        VARCHAR(255) NOT NULL UNIQUE,
    status              VARCHAR(50)  NOT NULL DEFAULT 'ACTIVE',
    email               VARCHAR(255),
    display_name        VARCHAR(255),
    profile_picture_url VARCHAR(255),
    active              BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMP    NOT NULL DEFAULT now(),
    updated_at          TIMESTAMP,
    last_seen_at        TIMESTAMP
);

-- ── environments ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS environments (
    id            UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    type          VARCHAR(50)  NOT NULL,
    base_currency VARCHAR(3)   NOT NULL DEFAULT 'PLN',
    owner_id      UUID         NOT NULL REFERENCES users (id),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ
);

-- ── environment_members ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS environment_members (
    id             UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id        UUID        NOT NULL REFERENCES users (id),
    environment_id UUID        NOT NULL REFERENCES environments (id),
    role           VARCHAR(50) NOT NULL,
    joined_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS member_visible_categories (
    member_id   UUID NOT NULL REFERENCES environment_members (id) ON DELETE CASCADE,
    category_id UUID NOT NULL
);

-- ── environment_invitations ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS environment_invitations (
    id                  UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    environment_id      UUID         NOT NULL REFERENCES environments (id),
    invited_by_user_id  UUID         NOT NULL REFERENCES users (id),
    invited_email       VARCHAR(255) NOT NULL,
    token               VARCHAR(255) NOT NULL UNIQUE,
    status              VARCHAR(50)  NOT NULL DEFAULT 'PENDING',
    role                VARCHAR(50)  NOT NULL DEFAULT 'WRITE',
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at          TIMESTAMPTZ,
    UNIQUE (environment_id, invited_email)
);

-- ── accounts ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS accounts (
    id             UUID           NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name           VARCHAR(255)   NOT NULL,
    currency       VARCHAR(3)     NOT NULL DEFAULT 'PLN',
    balance        NUMERIC(38, 2) NOT NULL DEFAULT 0,
    provider       VARCHAR(255),
    account_type   VARCHAR(50)    NOT NULL DEFAULT 'CHECKING',
    category       VARCHAR(50)    NOT NULL DEFAULT 'DEPOSITORY',
    masked_number  VARCHAR(4),
    environment_id UUID           NOT NULL REFERENCES environments (id),
    active         BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ
);

-- ── categories ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
    id                 UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name               VARCHAR(255) NOT NULL,
    type               VARCHAR(50)  NOT NULL,
    emoji              VARCHAR(10),
    color_class        VARCHAR(255),
    internal_group     VARCHAR(255),
    is_recurring       BOOLEAN      NOT NULL DEFAULT FALSE,
    active             BOOLEAN      NOT NULL DEFAULT TRUE,
    archived_at        TIMESTAMPTZ,
    environment_id     UUID         NOT NULL REFERENCES environments (id),
    parent_category_id UUID         REFERENCES categories (id)
);

CREATE TABLE IF NOT EXISTS category_keywords (
    category_id UUID         NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
    keyword     VARCHAR(255) NOT NULL
);

-- ── budget_definitions ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS budget_definitions (
    id                UUID           NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    environment_id    UUID           NOT NULL REFERENCES environments (id),
    name              VARCHAR(255)   NOT NULL,
    category_id       UUID           NOT NULL REFERENCES categories (id),
    currency          VARCHAR(3)     NOT NULL DEFAULT 'PLN',
    period_type       VARCHAR(50)    NOT NULL,
    limit_amount      NUMERIC(38, 2) NOT NULL,
    custom_start_date DATE,
    custom_end_date   DATE,
    active            BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ
);

-- ── transactions ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
    id               UUID           NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    type             VARCHAR(50)    NOT NULL,
    status           VARCHAR(50)    NOT NULL DEFAULT 'POSTED',
    amount           NUMERIC(38, 2) NOT NULL,
    currency         VARCHAR(3)     NOT NULL,
    transaction_date TIMESTAMPTZ    NOT NULL,
    category_id      UUID           REFERENCES categories (id),
    description      TEXT,
    merchant         VARCHAR(120),
    is_itemized      BOOLEAN        NOT NULL DEFAULT FALSE,
    parent_id        UUID           REFERENCES transactions (id) ON DELETE CASCADE,
    account_id       UUID           REFERENCES accounts (id),
    from_account_id  UUID           REFERENCES accounts (id),
    to_account_id    UUID           REFERENCES accounts (id),
    environment_id   UUID           NOT NULL REFERENCES environments (id),
    created_by_id    UUID           NOT NULL REFERENCES users (id),
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS transaction_tags (
    transaction_id UUID         NOT NULL REFERENCES transactions (id) ON DELETE CASCADE,
    tag_id         VARCHAR(255) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_date         ON transactions (transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_account_id   ON transactions (account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_env_id       ON transactions (environment_id);
CREATE INDEX IF NOT EXISTS idx_transactions_parent_id    ON transactions (parent_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_by_id ON transactions (created_by_id);

-- ── exchange_rates ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS exchange_rates (
    id              UUID           NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    base_currency   VARCHAR(3)     NOT NULL,
    target_currency VARCHAR(3)     NOT NULL,
    rate            NUMERIC(18, 8) NOT NULL,
    rate_date       DATE           NOT NULL,
    CONSTRAINT uq_exchange_rates_pair_date UNIQUE (base_currency, target_currency, rate_date)
);
