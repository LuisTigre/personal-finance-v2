-- Add is_reviewed column to transactions table
ALTER TABLE transactions ADD COLUMN is_reviewed BOOLEAN DEFAULT FALSE;

-- Update existing transactions to be marked as reviewed by default (or unreviewed, depending on preference)
-- Here we keep them as FALSE as per the entity default.
UPDATE transactions SET is_reviewed = FALSE WHERE is_reviewed IS NULL;
