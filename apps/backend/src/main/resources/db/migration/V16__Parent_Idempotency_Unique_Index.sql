-- Enforce parent expense/income identity: type + merchant + amount + account + invoice time.
-- Case/trim of merchant matches ExpenseIdempotency lookups. Children (parent_id set) and
-- rows without a merchant or account are excluded so transfers and unsplit edge cases stay valid.
CREATE UNIQUE INDEX IF NOT EXISTS ux_transactions_parent_idempotency
    ON transactions (
        environment_id,
        account_id,
        type,
        amount,
        transaction_date,
        LOWER(TRIM(merchant))
    )
    WHERE parent_id IS NULL
      AND merchant IS NOT NULL
      AND TRIM(merchant) <> ''
      AND account_id IS NOT NULL;
