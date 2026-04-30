-- ============================================================================
-- V7 Add Goals
-- Savings goal tracking per environment.
-- ============================================================================

CREATE TABLE IF NOT EXISTS goals (
    id             UUID           NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    environment_id UUID           NOT NULL REFERENCES environments (id) ON DELETE CASCADE,
    name           VARCHAR(255)   NOT NULL,
    emoji          VARCHAR(10),
    description    VARCHAR(500),
    target_amount  NUMERIC(38, 2) NOT NULL DEFAULT 0,
    initial_amount NUMERIC(38, 2) NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ
);
