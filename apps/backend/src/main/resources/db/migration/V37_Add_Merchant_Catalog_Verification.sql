-- Platform admins and verified catalogue entries. A verified bank or store keeps its badge,
-- colours and logo for everyone; only an admin changes them. Transactions keep the merchant
-- exactly as the bank or receipt gave it, so a rename never loses the original.
ALTER TABLE users ADD COLUMN IF NOT EXISTS platform_role VARCHAR(16) NOT NULL DEFAULT 'USER';

ALTER TABLE stores ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP;

ALTER TABLE banks ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE banks ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE banks ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP;

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS merchant_raw VARCHAR(255);
