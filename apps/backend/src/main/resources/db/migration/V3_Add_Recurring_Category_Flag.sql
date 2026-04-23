-- Add recurring flag for categories that represent automatic deductions
ALTER TABLE categories
ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN NOT NULL DEFAULT FALSE;
