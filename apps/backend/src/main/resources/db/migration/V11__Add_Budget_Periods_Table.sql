-- ── budget_periods ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS budget_periods (
    id UUID PRIMARY KEY,
    budget_definition_id UUID NOT NULL REFERENCES budget_definitions (id) ON DELETE CASCADE,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    limit_amount NUMERIC(38, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uc_budget_period_def_dates UNIQUE (budget_definition_id, period_start, period_end)
);

CREATE INDEX IF NOT EXISTS idx_budget_periods_dates ON budget_periods (period_start, period_end);
