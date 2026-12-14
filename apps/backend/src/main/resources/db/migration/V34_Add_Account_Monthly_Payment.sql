-- Debts to people or loans: the planned monthly payment. Nullable, no existing row changes.
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS monthly_payment NUMERIC(38, 2);
