-- Expense category for bank-like counterparties, distinct from store merchants.
-- Reclassifies Bank Millennium / ErsteForceSim / MillenniumForceSim.
-- Does not delete transactions and does not create store rows.

INSERT INTO categories (
    id, name, type, emoji, color_class, internal_group,
    is_recurring, active, environment_id, created_at, updated_at
)
SELECT
    gen_random_uuid(),
    'Financial Institution',
    'EXPENSE',
    '🏦',
    '#1d4ed8',
    'FINANCIAL_INSTITUTION',
    FALSE,
    TRUE,
    e.id,
    now(),
    now()
FROM environments e
WHERE NOT EXISTS (
    SELECT 1
    FROM categories c
    WHERE c.environment_id = e.id
      AND c.parent_category_id IS NULL
      AND c.type = 'EXPENSE'
      AND (
          c.internal_group = 'FINANCIAL_INSTITUTION'
          OR lower(c.name) IN ('financial institution', 'instituição financeira')
      )
);

INSERT INTO budget_definitions (
    id, environment_id, name, category_id, currency, period_type, limit_amount, active, created_at, updated_at
)
SELECT
    gen_random_uuid(),
    c.environment_id,
    c.name,
    c.id,
    COALESCE(NULLIF(e.base_currency, ''), 'PLN'),
    'MONTHLY',
    0,
    TRUE,
    now(),
    now()
FROM categories c
JOIN environments e ON e.id = c.environment_id
WHERE c.internal_group = 'FINANCIAL_INSTITUTION'
  AND NOT EXISTS (
      SELECT 1 FROM budget_definitions b
      WHERE b.category_id = c.id AND b.active IS TRUE
  );

UPDATE transactions t
SET category_id = c.id,
    updated_at = now()
FROM categories c
WHERE t.environment_id = c.environment_id
  AND c.internal_group = 'FINANCIAL_INSTITUTION'
  AND c.parent_category_id IS NULL
  AND t.merchant IS NOT NULL
  AND lower(regexp_replace(t.merchant, '[^a-zA-Z0-9]+', '', 'g'))
      IN ('bankmillennium', 'ersteforcesim', 'millenniumforcesim');
