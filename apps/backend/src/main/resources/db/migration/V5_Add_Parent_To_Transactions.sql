-- Add self-reference for itemized transaction parent/child model
ALTER TABLE transactions
ADD COLUMN IF NOT EXISTS parent_id UUID;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM pg_constraint
		WHERE conname = 'fk_transactions_parent_id'
		  AND conrelid = 'transactions'::regclass
	) THEN
		ALTER TABLE transactions
		ADD CONSTRAINT fk_transactions_parent_id
		FOREIGN KEY (parent_id)
		REFERENCES transactions(id)
		ON DELETE CASCADE;
	END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_transactions_parent_id
ON transactions (parent_id);
